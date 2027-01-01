import { supabaseAdmin } from '@/lib/supabase/admin';

export type ElectionSection = 'NG' | 'AFRICA' | 'WORLD';
export type ElectionStatus = 'upcoming' | 'held' | 'postponed';

export interface Election {
  id: string;
  country: string;
  section: ElectionSection;
  election_type: string;
  election_date: string | null; // YYYY-MM-DD
  date_note: string | null; // e.g. "Expected", "To be confirmed"
  status: ElectionStatus;
  stakes: string | null;
  result: string | null;
  keywords: string[];
  source_name: string | null;
  source_url: string | null;
  updated_at: string;
  published?: boolean;
  date_status?: DateStatus;
  region?: Region | null;
  priority?: number;
  country_slug?: string | null;
}

export type DateStatus = 'confirmed' | 'provisional' | 'awaiting';
export type Region = 'africa' | 'europe' | 'asia' | 'americas' | 'oceania';

export const REGIONS: { key: Region; name: string }[] = [
  { key: 'africa', name: 'Africa' },
  { key: 'europe', name: 'Europe' },
  { key: 'asia', name: 'Asia & Middle East' },
  { key: 'americas', name: 'Americas' },
  { key: 'oceania', name: 'Oceania' },
];

export const DATE_STATUS: Record<DateStatus, { name: string; hint: string; cls: string }> = {
  confirmed: {
    name: 'Confirmed',
    hint: 'Date set by the electoral commission or by law',
    cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
  provisional: {
    name: 'Provisional',
    hint: 'Expected date or month; not yet formally fixed',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  },
  awaiting: {
    name: 'Awaiting date',
    hint: 'Due, but no date has been announced',
    cls: 'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  },
};

export interface ElectionCountry {
  slug: string;
  name: string;
  region: Region;
  section: ElectionSection;
  full_page: boolean;
  intro: string | null;
  commission_name: string | null;
  commission_url: string | null;
  documents: { label: string; url: string }[];
  keywords: string[];
  updated_at: string;
}

export interface ElectionPoll {
  id: string;
  country_slug: string;
  election_id: string | null;
  pollster: string;
  fieldwork_end: string;
  sample: number | null;
  method: string | null;
  results: { name: string; pct: number }[];
  source_url: string | null;
}

/** Country pages that readers can open: switched on, and with at least one published election. */
export async function getPublicCountries(): Promise<ElectionCountry[]> {
  try {
    const [{ data: cs }, { data: es }] = await Promise.all([
      supabaseAdmin.from('election_countries').select('*').eq('full_page', true),
      supabaseAdmin.from('elections').select('country_slug').eq('published', true),
    ]);
    const live = new Set((es || []).map((e: any) => e.country_slug).filter(Boolean));
    return ((cs || []) as ElectionCountry[]).filter((c) => live.has(c.slug)).sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export async function getCountryPage(slug: string): Promise<{ country: ElectionCountry; elections: Election[]; polls: ElectionPoll[] } | null> {
  try {
    // Every country with a published election has a page; full_page marks the fuller, indexed ones.
    const { data: country } = await supabaseAdmin.from('election_countries').select('*').eq('slug', slug).maybeSingle();
    if (!country) return null;
    const [{ data: elections }, { data: polls }] = await Promise.all([
      supabaseAdmin.from('elections').select('*').eq('country_slug', slug).eq('published', true).order('election_date', { ascending: true, nullsFirst: false }),
      supabaseAdmin.from('election_polls').select('*').eq('country_slug', slug).eq('published', true).order('fieldwork_end', { ascending: false }).limit(12),
    ]);
    if (!elections?.length) return null;
    return { country: country as ElectionCountry, elections: elections as Election[], polls: (polls || []) as ElectionPoll[] };
  } catch {
    return null;
  }
}

/** Latest published stories whose headline mentions any of the words. */
export async function storiesForWords(words: string[], limit = 6): Promise<ElectionStory[]> {
  const w = words.map((k) => k.trim()).filter((k) => k.length > 2).slice(0, 8);
  if (!w.length) return [];
  try {
    const { data } = await supabaseAdmin
      .from('articles')
      .select('slug, title, country_code, created_at')
      .eq('review_status', 'approved')
      .or(w.map((x) => `title.ilike.%${x.replace(/[%,()]/g, ' ')}%`).join(','))
      .order('created_at', { ascending: false })
      .limit(limit);
    return (data || []) as ElectionStory[];
  } catch {
    return [];
  }
}

export interface ElectionStory {
  slug: string;
  title: string;
  country_code: string;
  created_at: string;
}

export async function getElections(): Promise<Election[]> {
  try {
    const { data } = await supabaseAdmin
      .from('elections')
      .select('*')
      .eq('published', true) // drafts stay hidden until the editor shows them
      .order('election_date', { ascending: true, nullsFirst: false });
    return (data || []) as Election[];
  } catch {
    return [];
  }
}

/** Up to 3 latest published stories whose headline mentions one of the election's keywords. */
export async function storiesFor(e: Election): Promise<ElectionStory[]> {
  const words = (e.keywords || []).map((k) => k.trim()).filter((k) => k.length > 2).slice(0, 6);
  if (!words.length) return [];
  try {
    const { data } = await supabaseAdmin
      .from('articles')
      .select('slug, title, country_code, created_at')
      .eq('review_status', 'approved')
      .or(words.map((w) => `title.ilike.%${w.replace(/[%,()]/g, ' ')}%`).join(','))
      .order('created_at', { ascending: false })
      .limit(3);
    return (data || []) as ElectionStory[];
  } catch {
    return [];
  }
}

export function daysUntil(date: string | null): number | null {
  if (!date) return null;
  const today = new Date();
  const t = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const [y, m, d] = date.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - t) / 86400000);
}

export function formatElectionDate(e: Pick<Election, 'election_date' | 'date_note'>): string {
  if (!e.election_date) return e.date_note || 'Date to be announced';
  const s = new Date(`${e.election_date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return e.date_note ? `${s} (${e.date_note.toLowerCase()})` : s;
}
