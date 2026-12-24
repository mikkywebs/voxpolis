/** Finds YouTube links in story text (watch, youtu.be, shorts, live, embed). */
const YT = /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})[^\s)\]]*/g;

export interface YouTubeLink {
  id: string;
  short: boolean; // vertical Shorts video
  url: string;
}

/** Splits a paragraph into its text (links removed) and the YouTube videos it links to. */
export function splitYouTube(text: string): { text: string; videos: YouTubeLink[] } {
  const videos: YouTubeLink[] = [];
  const rest = (text || '').replace(YT, (url, id: string) => {
    if (!videos.some((v) => v.id === id)) videos.push({ id, short: /\/shorts\//.test(url), url });
    return '';
  });
  if (!videos.length) return { text, videos };
  // "Watch the video - <link>" → "Watch the video"
  const cleaned = rest.replace(/\s*[-–—:|]+\s*$/g, '').replace(/\s{2,}/g, ' ').trim();
  return { text: cleaned, videos };
}
