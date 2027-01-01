import { NextRequest, NextResponse } from 'next/server';
import { HOUSE, pickAd } from '@/lib/ads/store';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

const PLACES = ['header', 'feed_banner', 'home_side', 'rail', 'grid_card', 'story_inline', 'story_end'] as const;
const SECTIONS = ['ALL', 'NG', 'AFRICA', 'WORLD'] as const;

/** GET /api/ads/serve?placement=story_inline&section=NG&seed=3 → { ad, house } or { ad: null } (then the space shows AdSense or nothing). */
export async function GET(req: NextRequest) {
  const placement = req.nextUrl.searchParams.get('placement') as (typeof PLACES)[number];
  const section = (req.nextUrl.searchParams.get('section') || 'ALL').toUpperCase() as (typeof SECTIONS)[number];
  if (!PLACES.includes(placement) || !SECTIONS.includes(section)) return NextResponse.json({ ad: null }, { status: 400 });
  try {
    const pos = req.nextUrl.searchParams.get('pos') === '2' ? 2 : 1; // second space on the same page
    // One of 10 rotation orders, chosen by the page; few enough for the short cache below to work.
    const seed = String(Math.abs(parseInt(req.nextUrl.searchParams.get('seed') || '0', 10) || 0) % 10);
    const picked = await pickAd(placement, section, pos, seed);
    const house = picked === HOUSE;
    const ad = house ? null : picked;
    // Short shared cache: rotation still varies, but a busy page doesn't query the database on every view.
    return NextResponse.json({ ad, house }, { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' } });
  } catch {
    return NextResponse.json({ ad: null });
  }
}
