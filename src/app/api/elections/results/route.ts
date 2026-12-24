import { NextRequest, NextResponse } from 'next/server';
import { getRaceSummary } from '@/lib/election-results';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

/** GET /api/elections/results?race=nigeria-2027-presidential → live summary of a published race (for the scoreboard to refresh itself). */
export async function GET(req: NextRequest) {
  const slug = (req.nextUrl.searchParams.get('race') || '').slice(0, 80);
  const s = slug ? await getRaceSummary(slug) : null;
  if (!s) return NextResponse.json({ summary: null }, { status: 404 });
  // Shared cache for 15 seconds: on election night thousands of readers cost one database read every 15 seconds.
  return NextResponse.json({ summary: s }, { headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=30' } });
}
