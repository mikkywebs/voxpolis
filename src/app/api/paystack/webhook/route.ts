import { NextRequest, NextResponse } from 'next/server';
import { webhookIsGenuine } from '@/lib/paystack';
import { confirmAdPayment } from '@/lib/ads/payments';
import { BOOK, confirmBookPayment } from '@/lib/book';

export const dynamic = 'force-dynamic';

/** Paystack calls this when a payment succeeds. Only signed calls are accepted, and the payment is re-checked with Paystack. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!webhookIsGenuine(raw, req.headers.get('x-paystack-signature'))) return NextResponse.json({ ok: false }, { status: 401 });
  let event: any = {};
  try {
    event = JSON.parse(raw);
  } catch {}
  if (event?.event === 'charge.success' && event?.data?.reference) {
    try {
      const ref = String(event.data.reference);
      // Book orders and ad bookings share one Paystack account; the reference says which is which.
      // Both confirmations re-check with Paystack and only ever mark an order paid once, so repeated events are harmless.
      if (ref.startsWith(BOOK.refPrefix)) await confirmBookPayment(ref);
      else await confirmAdPayment(ref);
    } catch (e: any) {
      console.error('paystack webhook confirm failed', e?.message);
    }
  }
  return NextResponse.json({ ok: true });
}
