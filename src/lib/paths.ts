import { getCountryByCode, getCountrySlug } from '@/config/countries';

/** Public address of a story: /<country>/<short-title>, e.g. /nigeria/peter-obi-tinubu-campaign-2027 */
export function articlePath(a: { slug: string; country_code?: string | null }): string {
  if (!a.country_code) return `/news/${a.slug}`; // old route; redirects to the canonical address
  return `/${getCountrySlug(getCountryByCode(a.country_code))}/${a.slug}`;
}

/** Slugs that would clash with fixed pages under /<country>/ */
export const RESERVED_SLUGS = new Set(['archive', 'page', 'feed', 'rss', 'amp', 'news', 'latest']);

/** Turn words into a clean web address part: lowercase, hyphens, max ~70 characters, no trailing hyphen. */
export function toSlug(text: string, maxLen = 70): string {
  const s = (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  if (s.length <= maxLen) return s.replace(/^-|-$/g, '');
  const cut = s.slice(0, maxLen);
  return cut.slice(0, cut.lastIndexOf('-') > 20 ? cut.lastIndexOf('-') : maxLen).replace(/^-|-$/g, '');
}

const SLUG_STOP = new Set(
  'a an the of to in on for at by with from as is are was were be been has have had and or but its it that this these those over after before into about says said say will would could should who what when where why how than then so very just also against amid despite ahead towards toward while via upon within'.split(' ')
);
// Words that read badly at the end of an address ("…-more-any", "…-past")
const WEAK_END = new Set('more most any all some many much past new set next last first top big'.split(' '));

/**
 * Short, readable web address from the focus keyword and headline:
 * keyword words first, then headline words; no repeated words, no filler words, at most 8 words,
 * never cut in the middle of a word or phrase ending in "of", "the"…
 * e.g. "Tinubu Was President of Chicago State University…" → tinubu-chicago-state-university-president
 */
export function storySlug(title: string, keyword = '', maxWords = 6): string {
  const words = (s: string) =>
    (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/['’]s\b/g, '')
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w && !SLUG_STOP.has(w));
  const out: string[] = [];
  for (const w of [...words(keyword), ...words(title)]) {
    if (out.length >= maxWords) break;
    if (!out.includes(w)) out.push(w);
  }
  while (out.length > 3 && (out.join('-').length > 70 || WEAK_END.has(out[out.length - 1]))) out.pop();
  return out.join('-');
}

/**
 * Safety net for any web address that reaches the server (even from an old editor tab):
 * removes repeated words, drops filler words at the end ("…-of", "…-by") and keeps at most 8 words.
 */
export function tidySlug(slug: string): string {
  const out: string[] = [];
  for (const w of (slug || '').toLowerCase().split('-').filter(Boolean)) {
    if (!out.includes(w) || /^\d+$/.test(w)) out.push(w);
  }
  while (out.length > 8) out.pop();
  while (out.length > 3 && (SLUG_STOP.has(out[out.length - 1]) || WEAK_END.has(out[out.length - 1]))) out.pop();
  return out.join('-');
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 8 && slug.length <= 80 && !RESERVED_SLUGS.has(slug);
}
