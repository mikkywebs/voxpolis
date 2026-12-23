import { NextRequest, NextResponse } from 'next/server';
import { countAd } from '@/lib/ads/store';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

/** POST { id, kind: 'view' | 'click' }: counts an ad view (when at least half of it was on screen) or a click. */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const id = String(b?.id || '');
  const kind = b?.kind === 'click' ? 'click' : 'view';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ ok: false }, { status: 400 });
  // Ignore obvious bots.
  if (/bot|crawl|spider|preview|fetch/i.test(req.headers.get('user-agent') || '')) return NextResponse.json({ ok: true });
  try {
    await countAd(id, kind);
  } catch {}
  return NextResponse.json({ ok: true });
}
