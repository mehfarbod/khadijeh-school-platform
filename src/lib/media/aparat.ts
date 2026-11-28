const APARAT_HOSTS = new Set(["aparat.com", "www.aparat.com"]);
const APARAT_ID_PATTERN = /^[a-zA-Z0-9]{4,32}$/;

export type AparatVideoReference = {
  videoId: string;
  canonicalUrl: string;
  embedUrl: string;
};

export function parseAparatVideoUrl(value: string): AparatVideoReference | null {
  let url: URL;

  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    !APARAT_HOSTS.has(url.hostname.toLowerCase()) ||
    url.username ||
    url.password
  ) {
    return null;
  }

  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length !== 2 || segments[0] !== "v") return null;

  const videoId = segments[1];
  if (!APARAT_ID_PATTERN.test(videoId)) return null;

  return {
    videoId,
    canonicalUrl: `https://www.aparat.com/v/${videoId}`,
    embedUrl: `https://www.aparat.com/video/video/embed/videohash/${videoId}/vt/frame`,
  };
}

export function getAparatEmbedUrl(value: string) {
  return parseAparatVideoUrl(value)?.embedUrl ?? null;
}
