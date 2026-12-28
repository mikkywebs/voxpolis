import { supabaseAdmin } from '@/lib/supabase/admin';
import { checkPayment } from '@/lib/paystack';

/**
 * Confirms a Paystack payment with Paystack itself and marks every space in that order paid.
 * Safe to call more than once (from the return page and from the webhook).
 */
export async function confirmAdPayment(reference: string) {
  const { data: rows } = await supabaseAdmin
    .from('ad_campaigns')
    .select('id, booking_ref, price_quoted, payment_status, notes')
    .eq('payment_ref', reference);
  if (!rows?.length) return { ok: false as const, reason: 'not_found' };
  const campaign = { booking_ref: rows[0].booking_ref as string };
  if (rows.every((r: any) => r.payment_status === 'paid')) return { ok: true as const, campaign };
  const r = await checkPayment(reference);
  if (!r.paid) return { ok: false as const, reason: 'not_paid', campaign };
  const total = rows.reduce((a: number, x: any) => a + Number(x.price_quoted || 0), 0);
  // The amount must match the price we quoted, so a changed amount can never mark a booking paid.
  if (Math.round(r.naira) < Math.round(total)) {
    const first: any = rows[0];
    await supabaseAdmin
      .from('ad_campaigns')
      .update({ notes: `${first.notes ? first.notes + '\n' : ''}Paystack amount ₦${r.naira} is below the quote ₦${total}. Check before approving.` })
      .eq('id', first.id);
    return { ok: false as const, reason: 'amount_mismatch', campaign };
  }
  const now = new Date().toISOString();
  for (const x of rows as any[]) {
    await supabaseAdmin.from('ad_campaigns').update({ payment_status: 'paid', amount_paid: Number(x.price_quoted || 0), paid_at: now, updated_at: now }).eq('id', x.id);
  }
  return { ok: true as const, campaign };
}
