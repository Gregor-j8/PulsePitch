const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^\d+$/;

const parseVideoUrl = (videoUrl: string): { youtubeId: string | null; vimeoId: string | null } => {
  let url: URL;
  try {
    url = new URL(videoUrl);
  } catch {
    return { youtubeId: null, vimeoId: null };
  }

  const host = url.hostname.replace(/^www\.|^m\./, "");
  const pathParts = url.pathname.split("/").filter(Boolean);
  const firstPart = pathParts[0] ?? "";
  let youtubeId: string | null = null;

  if (host === "youtu.be") youtubeId = firstPart;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") youtubeId = url.searchParams.get("v");
    else if (["embed", "shorts", "live"].includes(firstPart)) youtubeId = pathParts[1] ?? null;
  }

  return {
    youtubeId: youtubeId && YOUTUBE_ID.test(youtubeId) ? youtubeId : null,
    vimeoId: host === "vimeo.com" && VIMEO_ID.test(firstPart) ? firstPart : null,
  };
};

export const getEmbedUrl = (videoUrl: string): string | null => {
  const { youtubeId, vimeoId } = parseVideoUrl(videoUrl);
  if (youtubeId) return `https://www.youtube-nocookie.com/embed/${youtubeId}`;
  if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}`;
  return null;
};

export const getThumbnailUrl = (videoUrl: string): string | null => {
  const { youtubeId } = parseVideoUrl(videoUrl);
  return youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : null;
};
