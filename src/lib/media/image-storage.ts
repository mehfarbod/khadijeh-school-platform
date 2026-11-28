import { constants } from "node:fs";
import { access, mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

import { hasValidImageSignature } from "@/lib/security/image-signature";
import {
  isSafeImageFilename,
  parseLocalImagePath,
  type ImageNamespace,
} from "@/lib/media/image-reference";

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
export const MAX_IMAGE_REQUEST_SIZE = 6 * 1024 * 1024;

const IMAGE_TYPES = {
  "image/jpeg": { extension: "jpg", contentType: "image/jpeg" },
  "image/png": { extension: "png", contentType: "image/png" },
  "image/webp": { extension: "webp", contentType: "image/webp" },
} as const;

type SupportedImageType = keyof typeof IMAGE_TYPES;

export class MediaStorageError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    public readonly publicMessage: string,
  ) {
    super(code);
  }
}

export function resolveUploadRoot({
  configuredRoot = process.env.UPLOAD_ROOT,
  nodeEnv = process.env.NODE_ENV,
  cwd = process.cwd(),
}: {
  configuredRoot?: string;
  nodeEnv?: string;
  cwd?: string;
} = {}) {
  if (!configuredRoot?.trim()) {
    if (nodeEnv === "production") {
      throw new MediaStorageError(
        "UPLOAD_ROOT_NOT_CONFIGURED",
        503,
        "فضای ذخیره‌سازی تصاویر پیکربندی نشده است.",
      );
    }
    return path.join(cwd, ".local-uploads");
  }

  const root = path.resolve(configuredRoot.trim());
  if (nodeEnv === "production") {
    if (!path.isAbsolute(configuredRoot.trim())) {
      throw new MediaStorageError(
        "UPLOAD_ROOT_MUST_BE_ABSOLUTE",
        503,
        "فضای ذخیره‌سازی تصاویر پیکربندی نشده است.",
      );
    }

    const relativeToRelease = path.relative(path.resolve(cwd), root);
    const insideRelease =
      relativeToRelease === "" ||
      (!relativeToRelease.startsWith("..") && !path.isAbsolute(relativeToRelease));
    if (insideRelease) {
      throw new MediaStorageError(
        "UPLOAD_ROOT_INSIDE_RELEASE",
        503,
        "فضای ذخیره‌سازی تصاویر پیکربندی نشده است.",
      );
    }
  }

  return root;
}

export function requestExceedsImageLimit(request: Request) {
  const raw = request.headers.get("content-length");
  if (raw === null) return false;
  if (!/^\\d+$/.test(raw.trim())) return true;
  const contentLength = Number(raw);
  return !Number.isSafeInteger(contentLength) || contentLength > MAX_IMAGE_REQUEST_SIZE;
}

/**
 * Parse multipart uploads with a hard streaming cap. Content-Length is only an
 * early rejection hint; the byte counter is authoritative for chunked requests.
 */
export async function readFormDataWithinLimit(request: Request): Promise<FormData> {
  if (requestExceedsImageLimit(request)) {
    throw new MediaStorageError(
      "IMAGE_REQUEST_TOO_LARGE",
      413,
      "حجم درخواست بیش از حد مجاز است.",
    );
  }

  const reader = request.body?.getReader();
  if (!reader) {
    throw new MediaStorageError(
      "EMPTY_IMAGE_REQUEST",
      400,
      "درخواست بارگذاری تصویر خالی است.",
    );
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      totalBytes += value.byteLength;
      if (totalBytes > MAX_IMAGE_REQUEST_SIZE) {
        await reader.cancel().catch(() => undefined);
        throw new MediaStorageError(
          "IMAGE_REQUEST_TOO_LARGE",
          413,
          "حجم درخواست بیش از حد مجاز است.",
        );
      }

      chunks.push(Buffer.from(value));
    }
  } catch (error) {
    if (error instanceof MediaStorageError) throw error;
    throw new MediaStorageError(
      "IMAGE_REQUEST_READ_FAILED",
      400,
      "خواندن درخواست بارگذاری تصویر انجام نشد.",
    );
  } finally {
    reader.releaseLock();
  }

  try {
    const boundedBody = Buffer.concat(chunks);
    return await new Request(request.url, {
      method: "POST",
      headers: request.headers,
      body: boundedBody,
    }).formData();
  } catch {
    throw new MediaStorageError(
      "INVALID_MULTIPART_REQUEST",
      400,
      "ساختار درخواست بارگذاری تصویر معتبر نیست.",
    );
  }
}

export async function validateImageFile(file: File) {
  if (file.size === 0) {
    throw new MediaStorageError("EMPTY_IMAGE", 400, "فایل تصویر خالی است.");
  }
  if (file.size > MAX_IMAGE_SIZE) {
    throw new MediaStorageError(
      "IMAGE_TOO_LARGE",
      413,
      "حجم تصویر نباید بیشتر از ۵ مگابایت باشد.",
    );
  }

  const imageType = file.type as SupportedImageType;
  if (!(imageType in IMAGE_TYPES)) {
    throw new MediaStorageError(
      "UNSUPPORTED_IMAGE_TYPE",
      400,
      "فرمت تصویر باید JPEG، PNG یا WebP باشد.",
    );
  }

  if (!(await hasValidImageSignature(file, imageType))) {
    throw new MediaStorageError(
      "INVALID_IMAGE_SIGNATURE",
      400,
      "محتوای فایل با فرمت تصویر اعلام‌شده مطابقت ندارد.",
    );
  }

  return IMAGE_TYPES[imageType];
}

async function ensureDirectory(...segments: string[]) {
  const root = resolveUploadRoot();
  try {
    await mkdir(root, { recursive: true });
    await access(root, constants.R_OK | constants.W_OK);
    const directory = path.join(root, ...segments);
    await mkdir(directory, { recursive: true });
    return directory;
  } catch (error) {
    if (error instanceof MediaStorageError) throw error;
    throw new MediaStorageError(
      "UPLOAD_ROOT_INACCESSIBLE",
      503,
      "فضای ذخیره‌سازی تصاویر در دسترس نیست.",
    );
  }
}

export async function storeImage(file: File, namespace: ImageNamespace) {
  const imageType = await validateImageFile(file);
  const directory = await ensureDirectory(".pending", namespace);
  const identifier = randomUUID().replaceAll("-", "");
  const filename = `${identifier}.${imageType.extension}`;
  const finalPath = path.join(directory, filename);
  const temporaryPath = path.join(directory, `.${identifier}.tmp`);

  try {
    await writeFile(temporaryPath, Buffer.from(await file.arrayBuffer()), {
      flag: "wx",
      mode: 0o640,
    });
    await rename(temporaryPath, finalPath);
  } catch {
    await unlink(temporaryPath).catch(() => undefined);
    throw new MediaStorageError(
      "IMAGE_WRITE_FAILED",
      503,
      "ذخیره تصویر انجام نشد. لطفاً دوباره تلاش کنید.",
    );
  }

  return {
    filename,
    publicPath: `/uploads/${namespace}/${filename}`,
  };
}

export async function promotePendingImage(
  publicPath: string,
  namespace: ImageNamespace,
) {
  const parsed = parseLocalImagePath(publicPath);
  if (!parsed || parsed.namespace !== namespace) return false;

  const root = resolveUploadRoot();
  const destinationDirectory = await ensureDirectory(namespace);
  const pendingPath = path.join(root, ".pending", namespace, parsed.filename);
  const finalPath = path.join(destinationDirectory, parsed.filename);

  try {
    await rename(pendingPath, finalPath);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw new MediaStorageError(
      "IMAGE_PROMOTION_FAILED",
      503,
      "نهایی‌سازی تصویر انجام نشد. لطفاً دوباره تلاش کنید.",
    );
  }
}

export async function rollbackPromotedImage(
  publicPath: string,
  namespace: ImageNamespace,
) {
  const parsed = parseLocalImagePath(publicPath);
  if (!parsed || parsed.namespace !== namespace) return;

  const root = resolveUploadRoot();
  const pendingDirectory = await ensureDirectory(".pending", namespace);
  const finalPath = path.join(root, namespace, parsed.filename);
  const pendingPath = path.join(pendingDirectory, parsed.filename);
  await rename(finalPath, pendingPath).catch(() => undefined);
}

export async function readStoredImage(
  namespace: ImageNamespace,
  filename: string,
) {
  if (!isSafeImageFilename(filename)) return null;

  const root = resolveUploadRoot();
  const filePath = path.join(root, namespace, filename);
  const relative = path.relative(path.join(root, namespace), filePath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;

  try {
    const data = await readFile(filePath);
    if (data.length > MAX_IMAGE_SIZE) return null;
    const contentType = contentTypeForFilename(filename);
    if (!hasValidStoredImageSignature(data, contentType)) return null;
    return {
      data,
      contentType,
    };
  } catch {
    return null;
  }
}

function hasValidStoredImageSignature(data: Buffer, contentType: string) {
  if (contentType === "image/jpeg") {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (contentType === "image/png") {
    return data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (contentType === "image/webp") {
    return data.length >= 12 && data.subarray(0, 4).toString("ascii") === "RIFF" && data.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return false;
}

function contentTypeForFilename(filename: string) {
  const extension = path.extname(filename).toLowerCase();
  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg";
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  return "application/octet-stream";
}

export function mediaErrorResponse(error: unknown) {
  if (error instanceof MediaStorageError) {
    return { status: error.status, message: error.publicMessage, code: error.code };
  }
  return {
    status: 500,
    message: "ذخیره تصویر انجام نشد.",
    code: "UNEXPECTED_MEDIA_ERROR",
  };
}
