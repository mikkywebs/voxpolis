import { freshClient, RESULTS_TAG } from '@/lib/supabase/fresh';

export type RaceMode = 'votes' | 'seats';
export type RaceStatus = 'none' | 'counting' | 'final';

export interface Race {
  id: string;
  election_id: string;
  slug: string;
  name: string;
  mode: RaceMode;
  area_label: string;
  total_areas: number | null;
  total_seats: number | null;
  status: RaceStatus;
  published: boolean;
  show_quarter_rule: boolean;
  final_note: string | null;
  source_name: string | null;
  source_url: string | null;
  sort: number;
  updated_at: string;
}

export interface Contender {
  id: string;
  race_id: string;
  name: string;
  party: string | null;
  party_short: string | null;
  color: string | null;
  photo_url: string | null;
  seats: number;
  sort: number;
}

export interface Area {
  race_id: string;
  code: string;
  name: string;
  registered: number | null;
  accredited: number | null;
  rejected: number | null;
  declared: boolean;
  declared_at: string | null;
  note: string | null;
  updated_at: string;
}

export interface AreaVote {
  race_id: string;
  area_code: string;
  contender_id: string;
  votes: number;
}

export interface ContenderRow {
  id: string;
  name: string;
  party: string | null;
  short: string | null;
  color: string;
  photo: string | null;
  votes: number;
  pct: number; // share of valid votes in declared areas
  areasWon: number;
  quarterAreas: number; // areas where the contender got 25%+
  seats: number;
}

export interface AreaRow {
  code: string;
  name: string;
  declared: boolean;
  declaredAt: string | null;
  total: number;
  registered: number | null;
  accredited: number | null;
  rejected: number | null;
  winner: { id: string; name: string; short: string | null; color: string; pct: number } | null;
  margin: number | null; // percentage points between first and second
  votes: Record<string, number>;
  note: string | null;
}

export interface RaceSummary {
  slug: string;
  name: string;
  mode: RaceMode;
  status: RaceStatus;
  areaLabel: string;
  totalAreas: number;
  declaredAreas: number;
  totalSeats: number | null;
  declaredSeats: number;
  majority: number | null;
  totalVotes: number;
  registered: number;
  accredited: number;
  turnout: number | null;
  showQuarterRule: boolean;
  quarterNeeded: number; // areas needed under the two-thirds rule
  contenders: ContenderRow[];
  areas: AreaRow[];
  updatedAt: string;
  finalNote: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  electionId: string;
}

const PALETTE = ['#1d4ed8', '#16a34a', '#dc2626', '#9333ea', '#ea580c', '#0891b2', '#be185d', '#65a30d', '#ca8a04', '#4f46e5', '#0f766e', '#b91c1c', '#7c3aed', '#0369a1', '#a16207', '#15803d', '#c2410c', '#6d28d9'];
export const colorFor = (c: Pick<Contender, 'color'>, i: number) => (c.color && /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : PALETTE[i % PALETTE.length]);

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);

export function summarize(race: Race, contenders: Contender[], areas: Area[], votes: AreaVote[]): RaceSummary {
  const cs = [...contenders].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const colorOf = new Map(cs.map((c, i) => [c.id, colorFor(c, i)]));
  const byArea = new Map<string, Record<string, number>>();
  votes.forEach((v) => {
    const m = byArea.get(v.area_code) || {};
    m[v.contender_id] = v.votes;
    byArea.set(v.area_code, m);
  });

  const totals = new Map(cs.map((c) => [c.id, { votes: 0, won: 0, quarter: 0 }]));
  let totalVotes = 0;
  let registered = 0;
  let accredited = 0;

  const areaRows: AreaRow[] = [...areas]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((a) => {
      const v = byArea.get(a.code) || {};
      const total = Object.values(v).reduce((s, n) => s + (n || 0), 0);
      let winner: AreaRow['winner'] = null;
      let margin: number | null = null;
      if (a.declared && total > 0) {
        totalVotes += total;
        registered += a.registered || 0;
        accredited += a.accredited || 0;
        const ranked = cs.map((c) => ({ c, n: v[c.id] || 0 })).sort((x, y) => y.n - x.n);
        ranked.forEach(({ c, n }) => {
          const t = totals.get(c.id)!;
          t.votes += n;
          if (n * 4 >= total) t.quarter += 1;
        });
        const top = ranked[0];
        if (top && top.n > 0 && top.n !== ranked[1]?.n) {
          totals.get(top.c.id)!.won += 1;
          winner = { id: top.c.id, name: top.c.name, short: top.c.party_short, color: colorOf.get(top.c.id)!, pct: pct(top.n, total) };
        }
        margin = ranked.length > 1 ? Math.round((pct(ranked[0].n, total) - pct(ranked[1].n, total)) * 10) / 10 : null;
      }
      return {
        code: a.code,
        name: a.name,
        declared: a.declared,
        declaredAt: a.declared_at,
        total,
        registered: a.registered,
        accredited: a.accredited,
        rejected: a.rejected,
        winner,
        margin,
        votes: a.declared ? v : {},
        note: a.note,
      };
    });

  const rows: ContenderRow[] = cs.map((c) => {
    const t = totals.get(c.id)!;
    return {
      id: c.id,
      name: c.name,
      party: c.party,
      short: c.party_short,
      color: colorOf.get(c.id)!,
      photo: c.photo_url,
      votes: t.votes,
      pct: pct(t.votes, totalVotes),
      areasWon: t.won,
      quarterAreas: t.quarter,
      seats: c.seats || 0,
    };
  });
  rows.sort((a, b) => (race.mode === 'seats' ? b.seats - a.seats : b.votes - a.votes) || a.name.localeCompare(b.name));

  const totalAreas = race.total_areas || areas.length;
  const declaredSeats = rows.reduce((s, r) => s + r.seats, 0);
  const lastArea = areas.reduce((m, a) => (a.updated_at > m ? a.updated_at : m), race.updated_at);
  return {
    slug: race.slug,
    name: race.name,
    mode: race.mode,
    status: race.status,
    areaLabel: race.area_label || 'States',
    totalAreas,
    declaredAreas: areas.filter((a) => a.declared).length,
    totalSeats: race.total_seats,
    declaredSeats,
    majority: race.total_seats ? Math.floor(race.total_seats / 2) + 1 : null,
    totalVotes,
    registered,
    accredited,
    turnout: registered > 0 && accredited > 0 ? pct(accredited, registered) : null,
    showQuarterRule: race.show_quarter_rule,
    quarterNeeded: Math.ceil((totalAreas * 2) / 3),
    contenders: rows,
    areas: areaRows,
    updatedAt: lastArea,
    finalNote: race.final_note,
    sourceName: race.source_name,
    sourceUrl: race.source_url,
    electionId: race.election_id,
  };
}

/** Loads one race. Public pages pass { cacheSeconds } and only see published races. */
export async function loadRace(
  by: { slug?: string; id?: string },
  opts: { includeUnpublished?: boolean; cacheSeconds?: number } = {}
): Promise<{ race: Race; contenders: Contender[]; areas: Area[]; votes: AreaVote[] } | null> {
  const db = freshClient(opts.cacheSeconds ? { revalidate: opts.cacheSeconds, tags: [RESULTS_TAG] } : {});
  let q = db.from('election_races').select('*');
  q = by.id ? q.eq('id', by.id) : q.eq('slug', by.slug || '');
  if (!opts.includeUnpublished) q = q.eq('published', true);
  const { data: race } = await q.maybeSingle();
  if (!race) return null;
  const [c, a, v] = await Promise.all([
    db.from('election_contenders').select('*').eq('race_id', race.id),
    db.from('election_areas').select('*').eq('race_id', race.id),
    db.from('election_area_votes').select('*').eq('race_id', race.id),
  ]);
  return { race: race as Race, contenders: (c.data || []) as Contender[], areas: (a.data || []) as Area[], votes: (v.data || []) as AreaVote[] };
}

export async function getRaceSummary(slug: string, cacheSeconds?: number): Promise<RaceSummary | null> {
  const r = await loadRace({ slug }, { cacheSeconds });
  return r ? summarize(r.race, r.contenders, r.areas, r.votes) : null;
}

/** Published races (for the calendar and homepage box), each with its summary. */
export async function publishedRaceSummaries(cacheSeconds = 60): Promise<RaceSummary[]> {
  const db = freshClient({ revalidate: cacheSeconds, tags: [RESULTS_TAG] });
  const { data } = await db.from('election_races').select('slug').eq('published', true).order('sort');
  const out = await Promise.all((data || []).map((r: any) => getRaceSummary(r.slug, cacheSeconds)));
  return out.filter(Boolean) as RaceSummary[];
}

export const fmt = (n: number) => n.toLocaleString('en-GB');

export function statusLabel(s: RaceSummary): { text: string; cls: string } {
  if (s.status === 'final') return { text: 'Final result', cls: 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' };
  if (s.status === 'counting') return { text: 'Live · Counting', cls: 'bg-red-600 text-white' };
  return { text: 'Results not started', cls: 'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300' };
}
