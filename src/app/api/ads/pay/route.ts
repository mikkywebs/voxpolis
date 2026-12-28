import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { paystackReady, startPayment } from '@/lib/paystack';
import { confirmAdPayment } from '@/lib/ads/payments';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-dynamic';

/** Starts Paystack checkout for a booking. The amount comes from the saved booking, never from the browser. */
export async function POST(req: NextRequest) {
  if (!paystackReady()) return NextResponse.json({ error: 'Online payment is not switched on yet. We will contact you with payment details.' }, { status: 503 });
  const b = await req.json().catch(() => ({}));
  const id = String(b?.id || '');
  const ref = String(b?.booking_ref || '');
  if (!/^[0-9a-f-]{36}$/i.test(id) || !ref) return NextResponse.json({ error: 'Booking not found.' }, { status: 400 });

  // The whole order: every space booked under this reference.
  const { data: rows } = await supabaseAdmin
    .from('ad_campaigns')
    .select('id, booking_ref, price_quoted, contact_email, payment_status, advertiser_name, placement')
    .eq('booking_ref', ref);
  if (!rows?.length || !rows.some((r: any) => r.id === id)) return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
  if (rows.every((r: any) => r.payment_status === 'paid')) return NextResponse.json({ error: 'This booking is already paid.' }, { status: 400 });
  const c: any = rows.find((r: any) => r.id === id);
  if (!c.contact_email) return NextResponse.json({ error: 'An email address is needed for online payment.' }, { status: 400 });
  const total = rows.reduce((a: number, r: any) => a + Number(r.price_quoted || 0), 0);
  if (!(total > 0)) return NextResponse.json({ error: 'This booking has no price yet.' }, { status: 400 });

  // A fresh reference for each try, so an abandoned checkout can be started again.
  const reference = `${ref}-${Date.now().toString(36).toUpperCase()}`;
  try {
    const url = await startPayment({
      email: c.contact_email,
      naira: total,
      reference,
      callbackUrl: `${SITE_URL}/advertise/paid`,
      metadata: { booking_ref: ref, advertiser: c.advertiser_name, spaces: rows.map((r: any) => r.placement).join(', ') },
    });
    await supabaseAdmin.from('ad_campaigns').update({ payment_ref: reference, payment_status: 'pending', updated_at: new Date().toISOString() }).eq('booking_ref', ref);
    return NextResponse.json({ ok: true, url });
  } catch (e: any) {
    console.error('paystack init failed', e?.message);
    return NextResponse.json({ error: 'Could not open the payment page. Please try again in a moment.' }, { status: 502 });
  }
}

/** Return page check: /api/ads/pay?reference=... */
export async function GET(req: NextRequest) {
  const reference = req.nextUrl.searchParams.get('reference') || '';
  if (!reference || !paystackReady()) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const r = await confirmAdPayment(reference);
    return NextResponse.json({ ok: r.ok, reason: r.ok ? undefined : r.reason, booking_ref: r.campaign?.booking_ref });
  } catch {
    return NextResponse.json({ ok: false, reason: 'error' }, { status: 502 });
  }
}
