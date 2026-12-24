import { NextRequest, NextResponse } from 'next/server';
import { daysUntil, formatElectionDate, getElections } from '@/lib/elections';
import { publishedRaceSummaries } from '@/lib/election-results';

export const revalidate = 60;

/**
 * GET /api/elections/next?section=NG → for the side column:
 * - live: a race being counted (or finished in the last 3 days), with the top 3
 * - election: the next upcoming election (this section first)
 */
export async function GET(req: NextRequest) {
  const section = (req.nextUrl.searchParams.get('section') || 'NG').toUpperCase();
  const [elections, races] = await Promise.all([getElections(), publishedRaceSummaries(60).catch(() => [])]);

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
  return NextResponse.json({
    live,
    election: pick ? { name: `${pick.country} ${pick.election_type}`, date: formatElectionDate(pick), days: daysUntil(pick.election_date) } : null,
  });
}
