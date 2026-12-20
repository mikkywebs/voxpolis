import { NextRequest, NextResponse } from 'next/server';
import { daysUntil, formatElectionDate, getElections } from '@/lib/elections';

export const revalidate = 3600;

/** GET /api/elections/next?section=NG → the next upcoming election (this section first), for the side column. */
export async function GET(req: NextRequest) {
  const section = (req.nextUrl.searchParams.get('section') || 'NG').toUpperCase();
  const all = (await getElections()).filter((e) => e.status === 'upcoming' && (daysUntil(e.election_date) ?? 0) >= 0 && e.election_date);
  const pick = all.find((e) => e.section === section) || all[0];
  if (!pick) return NextResponse.json({ election: null });
  return NextResponse.json({
    election: { name: `${pick.country} ${pick.election_type}`, date: formatElectionDate(pick), days: daysUntil(pick.election_date) },
  });
}
