import { NextRequest, NextResponse } from 'next/server';
import { BOOK, confirmBookPayment, issueLink } from '@/lib/book';

export const dynamic = 'force-dynamic';

/**
 * Return page check: /api/book/verify?reference=VXB-...
 * Verifies the payment with Paystack (status, amount, currency) and, only if paid, hands back a fresh download link.
 */
export async function GET(req: NextRequest) {
  const reference = (req.nextUrl.searchParams.get('reference') || req.nextUrl.searchParams.get('trxref') || '').trim();
  if (!reference.startsWith(BOOK.refPrefix) || reference.length > 40) return NextResponse.json({ ok: false, reason: 'not_found' }, { status: 400 });
  const r = await confirmBookPayment(reference);
  if (!r.ok) return NextResponse.json({ ok: false, reason: r.reason }, { headers: { 'Cache-Control': 'no-store' } });
  const link = await issueLink(r.orderId, { selfServe: true });
  if (!link.ok) return NextResponse.json({ ok: true, paid: true, link: null, reason: link.reason }, { headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json({ ok: true, paid: true, link: link.url, expires: link.expires }, { headers: { 'Cache-Control': 'no-store' } });
}
