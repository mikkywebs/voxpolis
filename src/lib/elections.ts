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
