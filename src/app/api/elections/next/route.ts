import { NextRequest, NextResponse } from 'next/server';
import { daysUntil, formatElectionDate, getElections, getPublicCountries } from '@/lib/elections';
import { publishedRaceSummaries } from '@/lib/election-results';

export const revalidate = 60;

/**
 * GET /api/elections/next?section=NG → for the side column:
 * - live: a race being counted (or finished in the last 3 days), with the top 3
 * - election: the next upcoming election (this section first)
 */
export async function GET(req: NextRequest) {
  const section = (req.nextUrl.searchParams.get('section') || 'NG').toUpperCase();
  const [elections, races, countries] = await Promise.all([getElections(), publishedRaceSummaries(60).catch(() => []), getPublicCountries()]);
  const pages = new Set(countries.map((c) => c.slug));

  const recent = (iso: string) => Date.now() - new Date(iso).getTime() < 3 * 86400_000;
  const sectionOf = new Map(elections.map((e) => [e.id, e.section]));
  const liveList = races.filter((r) => r.status === 'counting' || (r.status === 'final' && recent(r.updatedAt)));
  const lr = liveList.find((r) => sectionOf.get(r.electionId) === section) || liveList[0];
  const live = lr
    ? {
        slug: lr.slug,
        name: lr.name,
        status: lr.status,
        mode: lr.mode,
        progress: lr.mode === 'seats' ? `${lr.declaredSeats} of ${lr.totalSeats} seats declared` : `${lr.declaredAreas} of ${lr.totalAreas} ${lr.areaLabel.toLowerCase()} declared`,
        top: lr.contenders.slice(0, 3).map((c) => ({ name: c.name, short: c.short, color: c.color, pct: c.pct, seats: c.seats })),
      }
    : null;

  const all = elections.filter((e) => e.status === 'upcoming' && (daysUntil(e.election_date) ?? 0) >= 0 && e.election_date);
  const pick = all.find((e) => e.section === section) || all[0];
  // Calendar for the side widget: next upcoming elections across all sections (the widget filters by tab).
  const slugOf = new Map<string, string>();
  races.forEach((r) => !slugOf.has(r.electionId) && slugOf.set(r.electionId, r.slug));
  const upcoming = all.concat(elections.filter((e) => e.status === 'upcoming' && !e.election_date)).slice(0, 24).map((e) => ({
    id: e.id,
    country: e.country,
    section: e.section,
    type: e.election_type,
    date: formatElectionDate(e),
    days: daysUntil(e.election_date),
    results: slugOf.get(e.id) || null,
    page: e.country_slug && pages.has(e.country_slug) ? `/elections/${e.country_slug}` : null,
    status: e.date_status || 'confirmed',
  }));

  return NextResponse.json({
    live,
    upcoming,
    election: pick ? { name: `${pick.country} ${pick.election_type}`, date: formatElectionDate(pick), days: daysUntil(pick.election_date) } : null,
  });
}
