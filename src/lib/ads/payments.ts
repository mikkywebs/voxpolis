import { supabaseAdmin } from '@/lib/supabase/admin';
import { checkPayment } from '@/lib/paystack';

/**
 * Confirms a Paystack payment with Paystack itself and marks the booking paid.
 * Safe to call more than once (from the return page and from the webhook).
 */
export async function confirmAdPayment(reference: string) {
  const { data: c } = await supabaseAdmin
    .from('ad_campaigns')
    .select('id, booking_ref, price_quoted, payment_status, notes, advertiser_name, start_date, end_date, placement')
    .eq('payment_ref', reference)
    .maybeSingle();
  if (!c) return { ok: false as const, reason: 'not_found' };
  if (c.payment_status === 'paid') return { ok: true as const, campaign: c };
  const r = await checkPayment(reference);
  if (!r.paid) return { ok: false as const, reason: 'not_paid', campaign: c };
  // The amount must match the price we quoted, so a changed amount can never mark a booking paid.
  if (Math.round(r.naira) < Math.round(Number(c.price_quoted))) {
    await supabaseAdmin.from('ad_campaigns').update({ notes: `${c.notes ? c.notes + '\n' : ''}Paystack amount ₦${r.naira} is below the quote ₦${c.price_quoted}. Check before approving.` }).eq('id', c.id);
    return { ok: false as const, reason: 'amount_mismatch', campaign: c };
  }
  await supabaseAdmin
    .from('ad_campaigns')
    .update({ payment_status: 'paid', amount_paid: r.naira, paid_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', c.id);
  return { ok: true as const, campaign: { ...c, payment_status: 'paid' } };
}
