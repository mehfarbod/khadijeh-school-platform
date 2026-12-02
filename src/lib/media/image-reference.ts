export const IMAGE_NAMESPACES = ["news", "gallery", "programs", "scientific-groups"] as const;
export type ImageNamespace = (typeof IMAGE_NAMESPACES)[number];

const SAFE_FILENAME = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,160}\.(?:jpg|jpeg|png|webp)$/i;

export function isSafeImageFilename(filename: string) {
  return SAFE_FILENAME.test(filename);
}

export function parseLocalImagePath(value: string) {
  const match = /^\/uploads\/([^/]+)\/([^/]+)$/.exec(value.trim());
  if (!match) return null;

  const namespace = match[1];
  const filename = match[2];
  if (
    !IMAGE_NAMESPACES.includes(namespace as ImageNamespace) ||
    !isSafeImageFilename(filename)
  ) {
    return null;
  }

  return { namespace: namespace as ImageNamespace, filename };
}

export function normalizeExternalImageUrl(value: string) {
  let url: URL;

  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    !url.hostname ||
    url.username ||
    url.password
  ) {
    return null;
  }

  return url.toString();
}

export function normalizeImageReference(
  value: string,
  allowedLocalNamespace: ImageNamespace,
) {
  const trimmed = value.trim();
  const local = parseLocalImagePath(trimmed);
  if (local) {
    return local.namespace === allowedLocalNamespace ? trimmed : null;
  }

  return normalizeExternalImageUrl(trimmed);
}
