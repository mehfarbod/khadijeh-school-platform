import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { getAparatEmbedUrl, parseAparatVideoUrl } from "../src/lib/media/aparat";
import {
  isSafeImageFilename,
  normalizeExternalImageUrl,
  normalizeImageReference,
  parseLocalImagePath,
} from "../src/lib/media/image-reference";
import {
  MAX_IMAGE_REQUEST_SIZE,
  MAX_IMAGE_SIZE,
  MediaStorageError,
  promotePendingImage,
  readStoredImage,
  readFormDataWithinLimit,
  requestExceedsImageLimit,
  resolveUploadRoot,
  rollbackPromotedImage,
  storeImage,
  validateImageFile,
} from "../src/lib/media/image-storage";

test("Aparat URLs are canonicalized and embed destinations are server-generated", () => {
  const parsed = parseAparatVideoUrl("http://aparat.com/v/Ab12cd?utm_source=test");
  assert.deepEqual(parsed, {
    videoId: "Ab12cd",
    canonicalUrl: "https://www.aparat.com/v/Ab12cd",
    embedUrl: "https://www.aparat.com/video/video/embed/videohash/Ab12cd/vt/frame",
  });
  assert.equal(getAparatEmbedUrl("https://www.aparat.com/v/z9Y8x7"), "https://www.aparat.com/video/video/embed/videohash/z9Y8x7/vt/frame");
});

test("Aparat validation rejects foreign hosts, malformed URLs, embed input, and HTML", () => {
  assert.equal(parseAparatVideoUrl("https://example.com/v/Ab12cd"), null);
  assert.equal(parseAparatVideoUrl("not-a-url"), null);
  assert.equal(parseAparatVideoUrl("https://www.aparat.com/video/video/embed/videohash/Ab12cd/vt/frame"), null);
  assert.equal(parseAparatVideoUrl('<iframe src="https://www.aparat.com/v/Ab12cd"></iframe>'), null);
  assert.equal(parseAparatVideoUrl("https://evil.aparat.com/v/Ab12cd"), null);
});

test("external and local image references accept only safe forms", () => {
  assert.equal(normalizeExternalImageUrl("https://cdn.example.test/photo.jpg"), "https://cdn.example.test/photo.jpg");
  assert.equal(normalizeExternalImageUrl("javascript:alert(1)"), null);
  assert.equal(normalizeExternalImageUrl("data:image/png;base64,abc"), null);
  assert.equal(normalizeExternalImageUrl("file:///tmp/photo.jpg"), null);
  assert.equal(normalizeExternalImageUrl("https://user:pass@example.test/photo.jpg"), null);

  const local = "/uploads/news/1234567890abcdef1234567890abcdef.jpg";
  assert.deepEqual(parseLocalImagePath(local), { namespace: "news", filename: "1234567890abcdef1234567890abcdef.jpg" });
  assert.equal(normalizeImageReference(local, "news"), local);
  assert.equal(normalizeImageReference(local, "gallery"), null);
  assert.equal(parseLocalImagePath("/uploads/news/../../secret.jpg"), null);
  assert.equal(parseLocalImagePath("/uploads/arbitrary/file.jpg"), null);
});

test("persistent upload root fails closed in production", () => {
  const release = path.resolve("C:/app/releases/current");
  assert.throws(
    () => resolveUploadRoot({ configuredRoot: "", nodeEnv: "production", cwd: release }),
    (error: unknown) => error instanceof MediaStorageError && error.code === "UPLOAD_ROOT_NOT_CONFIGURED",
  );
  assert.throws(
    () => resolveUploadRoot({ configuredRoot: "relative/uploads", nodeEnv: "production", cwd: release }),
    (error: unknown) => error instanceof MediaStorageError && error.code === "UPLOAD_ROOT_MUST_BE_ABSOLUTE",
  );
  assert.throws(
    () => resolveUploadRoot({ configuredRoot: path.join(release, "uploads"), nodeEnv: "production", cwd: release }),
    (error: unknown) => error instanceof MediaStorageError && error.code === "UPLOAD_ROOT_INSIDE_RELEASE",
  );
  assert.equal(resolveUploadRoot({ configuredRoot: "", nodeEnv: "development", cwd: release }), path.join(release, ".local-uploads"));
});

test("image signatures, types, and limits are enforced", async () => {
  await validateImageFile(new File([Uint8Array.from([0xff, 0xd8, 0xff, 0x00])], "photo.png", { type: "image/jpeg" }));
  await validateImageFile(new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "photo.jpg", { type: "image/png" }));
  await validateImageFile(new File([new TextEncoder().encode("RIFF0000WEBP")], "photo.bin", { type: "image/webp" }));

  await assert.rejects(
    validateImageFile(new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47])], "fake.jpg", { type: "image/jpeg" })),
    (error: unknown) => error instanceof MediaStorageError && error.code === "INVALID_IMAGE_SIGNATURE",
  );
  await assert.rejects(
    validateImageFile(new File([new Uint8Array(MAX_IMAGE_SIZE + 1)], "large.png", { type: "image/png" })),
    (error: unknown) => error instanceof MediaStorageError && error.code === "IMAGE_TOO_LARGE",
  );
  assert.equal(requestExceedsImageLimit(new Request("http://local", { headers: { "content-length": String(MAX_IMAGE_REQUEST_SIZE + 1) } })), true);
});

test("an inaccessible configured upload root fails without falling back", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "khadijeh-media-root-"));
  const invalidRoot = path.join(directory, "not-a-directory");
  const previousRoot = process.env.UPLOAD_ROOT;
  await writeFile(invalidRoot, "file");
  process.env.UPLOAD_ROOT = invalidRoot;
  try {
    const file = new File([Uint8Array.from([0xff, 0xd8, 0xff])], "photo.jpg", { type: "image/jpeg" });
    await assert.rejects(
      storeImage(file, "news"),
      (error: unknown) => error instanceof MediaStorageError && error.code === "UPLOAD_ROOT_INACCESSIBLE",
    );
  } finally {
    if (previousRoot === undefined) delete process.env.UPLOAD_ROOT; else process.env.UPLOAD_ROOT = previousRoot;
    await rm(directory, { recursive: true, force: true });
  }
});

test("stored images use a fixed namespace, random normalized name, atomic persistence, and safe reads", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "khadijeh-media-"));
  const previousRoot = process.env.UPLOAD_ROOT;
  process.env.UPLOAD_ROOT = root;
  try {
    const file = new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "../../unsafe.exe", { type: "image/png" });
    const stored = await storeImage(file, "gallery");
    assert.match(stored.publicPath, /^\/uploads\/gallery\/[a-f0-9]{32}\.png$/);
    assert.equal(isSafeImageFilename(stored.filename), true);
    assert.equal(await readStoredImage("gallery", stored.filename), null);
    assert.equal(await promotePendingImage(stored.publicPath, "gallery"), true);
    assert.deepEqual((await readStoredImage("gallery", stored.filename))?.data, Buffer.from(await file.arrayBuffer()));
    assert.equal(await readStoredImage("gallery", "../../secret.png"), null);

    await rollbackPromotedImage(stored.publicPath, "gallery");
    assert.equal(await readStoredImage("gallery", stored.filename), null);
    assert.equal(await promotePendingImage(stored.publicPath, "gallery"), true);

    await writeFile(path.join(root, "gallery", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg"), "not-an-image");
    assert.equal(await readStoredImage("gallery", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg"), null);
  } finally {
    if (previousRoot === undefined) delete process.env.UPLOAD_ROOT; else process.env.UPLOAD_ROOT = previousRoot;
    await rm(root, { recursive: true, force: true });
  }
});

test("media routes retain authorization boundaries and do not delete image files", async () => {
  const [newsUpload, galleryUpload, programsUpload, galleryItem, videoRoute] = await Promise.all([
    readFile("src/app/api/uploads/news/route.ts", "utf8"),
    readFile("src/app/api/uploads/media/route.ts", "utf8"),
    readFile("src/app/api/uploads/route.ts", "utf8"),
    readFile("src/app/api/gallery/[id]/route.ts", "utf8"),
    readFile("src/app/api/videos/route.ts", "utf8"),
  ]);
  assert.match(newsUpload, /news\.create/);
  assert.match(newsUpload, /news\.edit/);
  assert.match(galleryUpload, /gallery\.manage/);
  assert.match(programsUpload, /programs\.manage/);
  assert.doesNotMatch(galleryUpload, /formData\.get\(["']folder/);
  assert.doesNotMatch(galleryItem, /unlink|rm\(/);
  assert.doesNotMatch(videoRoute, /formData|writeFile|arrayBuffer|500 \* 1024/);
  assert.match(videoRoute, /parseAparatVideoUrl/);
});


test("multipart uploads enforce the request cap even when Content-Length is absent", async () => {
  const oversizedRequest = new Request("http://local/upload", {
    method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=test-boundary" },
    body: new Blob([new Uint8Array(MAX_IMAGE_REQUEST_SIZE + 1)]),
  });

  assert.equal(oversizedRequest.headers.get("content-length"), null);
  await assert.rejects(
    readFormDataWithinLimit(oversizedRequest),
    (error: unknown) => error instanceof MediaStorageError && error.code === "IMAGE_REQUEST_TOO_LARGE",
  );

  const form = new FormData();
  form.set("file", new File([Uint8Array.from([0xff, 0xd8, 0xff])], "photo.jpg", { type: "image/jpeg" }));
  const validRequest = new Request("http://local/upload", { method: "POST", body: form });
  const parsed = await readFormDataWithinLimit(validRequest);
  assert.equal((parsed.get("file") as File).name, "photo.jpg");
});
