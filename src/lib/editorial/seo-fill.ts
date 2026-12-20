import { callNewsroomLLM, parseJsonReply } from './llm';

/**
 * "Fill SEO for me": reads the editor's story and suggests the search fields.
 * It never rewrites the story itself. Every keyword it suggests must already appear in the story text,
 * because Google ranks what is written on the page, not hidden keyword lists.
 */

export interface SeoFillInput {
  title: string;
  dek?: string;
  body: string;
  section: string; // NG | AFRICA | WORLD
  hasPhoto?: boolean;
}

export interface SeoFill {
  focus_keyword: string;
  secondary_keywords: string[];
  tags: string[];
  seo_title: string;
  meta_description: string;
  dek: string;
  key_points: string[];
  image_alt: string;
  notes: string[]; // short advice for the editor, e.g. "put the focus keyword in the first paragraph"
}

const SYSTEM = `You are the SEO editor at Voxpolis, a political news site covering Nigeria, Africa and the world.
You receive a finished news story. Suggest the search fields for it. Do NOT rewrite the story.

Rules:
- focus_keyword: the 2-4 word phrase people in the story's audience would type into Google to find THIS story (e.g. "2027 budget", "Kano emirate tussle", "INEC voter registration"). It MUST appear in the story text exactly or almost exactly.
- secondary_keywords: 4-8 other search phrases (names, institutions, places, issues) that appear in the story. No duplicates of the focus keyword, no generic words like "news", "politics", "Nigeria news".
- tags: 4-8 short topic labels for grouping stories (people, parties, institutions, places, issues), Title Case, e.g. "Bola Tinubu", "APC", "INEC", "Kano". Only things the story is about.
- seo_title: 50-60 characters, starts with or contains the focus keyword, says who did what, no clickbait, no site name, no ALL CAPS.
- meta_description: 140-158 characters, one or two plain sentences with the focus keyword, what happened and why it matters. No quotes, no hype.
- dek: the summary line under the headline, 110-180 characters, one sentence: what happened and why it matters. Neutral.
- key_points: 2-4 "At a glance" bullets, one short sentence each, facts from the story only.
- image_alt: a short factual description of a likely photo for the story (e.g. "Bola Tinubu speaking at the State House in Abuja"), max 110 characters, or "" if unsure.
- notes: up to 3 very short tips for the editor about SEO problems you see (e.g. "Focus keyword is not in the first paragraph", "Headline is longer than 70 characters"). Empty list if none.
- Facts only from the story. Neutral wording: no loaded words, no opinions, nothing the story does not say.
Return ONE JSON object only.`;

const S = { type: 'STRING' };
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    focus_keyword: S,
    secondary_keywords: { type: 'ARRAY', items: S },
    tags: { type: 'ARRAY', items: S },
    seo_title: S,
    meta_description: S,
    dek: S,
    key_points: { type: 'ARRAY', items: S },
    image_alt: S,
    notes: { type: 'ARRAY', items: S },
  },
  required: ['focus_keyword', 'secondary_keywords', 'tags', 'seo_title', 'meta_description', 'dek', 'key_points', 'image_alt', 'notes'],
};

const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 15)).replace(/[,;:\-–—\s]+$/, '');
};
const uniq = (xs: string[], max: number) => {
  const seen = new Set<string>();
  return xs
    .map((x) => String(x || '').replace(/\s+/g, ' ').trim())
    .filter((x) => x && !seen.has(x.toLowerCase()) && (seen.add(x.toLowerCase()), true))
    .slice(0, max);
};

export async function fillSeo(input: SeoFillInput): Promise<SeoFill> {
  const body = input.body.replace(/\r/g, '').trim();
  if (body.split(/\s+/).length < 80) throw new Error('Paste or write the story first (at least 80 words).');
  const section = input.section === 'AFRICA' ? 'Africa' : input.section === 'WORLD' ? 'World' : 'Nigeria';
  const user = `SECTION: ${section}\nHEADLINE: ${input.title}\nSUMMARY LINE: ${input.dek || '(empty)'}\nHAS PHOTO: ${input.hasPhoto ? 'yes' : 'no'}\n\nSTORY:\n${body.slice(0, 14000)}`;

  let reply = await callNewsroomLLM(SYSTEM, user, SCHEMA);
  let raw: any;
  try {
    raw = parseJsonReply<any>(reply.text);
  } catch {
    reply = await callNewsroomLLM(SYSTEM, user, SCHEMA);
    raw = parseJsonReply<any>(reply.text);
  }

  // Keep only keywords that really appear in the story (Google ranks the text, not keyword lists).
  const text = `${input.title} ${input.dek || ''} ${body}`.toLowerCase();
  const inText = (k: string) => {
    const words = k.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    return words.length > 0 && words.every((w) => text.includes(w.replace(/s$/, '')));
  };
  const focus = String(raw.focus_keyword || '').trim();
  const secondary = uniq(Array.isArray(raw.secondary_keywords) ? raw.secondary_keywords : [], 10).filter(
    (k) => k.toLowerCase() !== focus.toLowerCase() && inText(k)
  );

  return {
    focus_keyword: inText(focus) ? focus : secondary[0] || focus,
    secondary_keywords: secondary.slice(0, 8),
    tags: uniq(Array.isArray(raw.tags) ? raw.tags : [], 8),
    seo_title: clip(String(raw.seo_title || input.title), 60),
    meta_description: clip(String(raw.meta_description || ''), 158),
    dek: clip(String(raw.dek || ''), 200),
    key_points: uniq(Array.isArray(raw.key_points) ? raw.key_points : [], 4).map((k) => clip(k, 200)),
    image_alt: clip(String(raw.image_alt || ''), 120),
    notes: uniq(Array.isArray(raw.notes) ? raw.notes : [], 3),
  };
}
