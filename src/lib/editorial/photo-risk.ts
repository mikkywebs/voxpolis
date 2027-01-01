/**
 * How risky a story's photo is, judged from its photo credit.
 *   high   – credit is a news outlet or agency (AFP, Reuters, Arise TV, Punch...): replace it.
 *   medium – credit is a politician's, party's or organisation's own page (often Facebook): usually tolerated, but not ours.
 *   none   – the story has a photo but no credit at all.
 *   safe   – Voxpolis's own, a Voxpolis illustration, Wikimedia Commons / public domain / Creative Commons, or stock sites.
 * Once you replace the photo and change the credit, the flag goes away by itself.
 */
export type PhotoRisk = 'high' | 'medium' | 'none' | 'safe';

const SAFE = /voxpolis|wikimedia|wikipedia|commons|public\s*domain|\bcc[\s-]?by|\bcc0\b|creative\s*commons|unsplash|pexels|pixabay|state\s*house|handout|\bus\s+(state\s+)?dep|white\s*house\.gov|flickr.*cc/i;
const MEDIUM =
  /facebook|\bfb\b|instagram|twitter|\bx\s*\(|tiktok|linkedin|official|fan\s*page|\bpage\b|campaign|\bparty\b|\bapc\b|\bpdp\b|\badc\b|\bndc\b|\blp\b|media\s*(aide|office)|press\s*office|jdpc|church|diocese|foundation|association|union|ministry|government|office\s+of/i;

export function photoRisk(credit: string | null | undefined, hasPhoto: boolean): PhotoRisk {
  if (!hasPhoto) return 'safe';
  const c = (credit || '').trim();
  if (!c) return 'none';
  if (SAFE.test(c)) return 'safe';
  if (MEDIUM.test(c)) return 'medium';
  return 'high';
}

export const RISK_LABEL: Record<PhotoRisk, string> = {
  high: 'High-risk photo',
  medium: 'Check photo',
  none: 'No photo credit',
  safe: '',
};
