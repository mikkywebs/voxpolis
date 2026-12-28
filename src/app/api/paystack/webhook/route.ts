import { NextRequest, NextResponse } from 'next/server';
import { webhookIsGenuine } from '@/lib/paystack';
import { confirmAdPayment } from '@/lib/ads/payments';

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
      await confirmAdPayment(String(event.data.reference));
    } catch (e: any) {
      console.error('paystack webhook confirm failed', e?.message);
    }
  }
  return NextResponse.json({ ok: true });
}
