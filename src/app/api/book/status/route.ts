import { NextRequest, NextResponse } from 'next/server';
import { getBookSettings, naira, salesAllowed } from '@/lib/book';

export const dynamic = 'force-dynamic';

/**
 * Public: is the book on sale, its price, and where the visitor is (so prices show in $ outside Nigeria).
 * Paystack always charges in naira; the dollar figure is a guide worked out from the admin's rate.
 */
export async function GET(req: NextRequest) {
  const s = await getBookSettings();
  const country = (req.headers.get('x-vercel-ip-country') || '').toUpperCase() || null;
  const usd = s.usd_rate > 0 ? `$${Math.max(1, Math.round(s.price_naira / s.usd_rate))}` : null;
  return NextResponse.json(
    { open: salesAllowed(s) && !!s.file_path, ngn: naira(s.price_naira), usd, country, local: country !== 'NG' && usd ? 'usd' : 'ngn' },
    { headers: { 'Cache-Control': 'private, max-age=300' } },
  );
}
