import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { BOOK, confirmBookPayment, issueLink } from '@/lib/book';

export const dynamic = 'force-dynamic';

/** "Lost your link?": email + Paystack reference → a fresh link, if that order is paid. */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const email = String(b?.email || '').trim().toLowerCase();
  const reference = String(b?.reference || '').trim().toUpperCase();
  const fail = NextResponse.json({ error: 'We could not find a paid order with that email and reference. Check both, or write to contact@voxpolis.app.' }, { status: 404 });
  if (!email || !reference.startsWith(BOOK.refPrefix) || reference.length > 40) return fail;
  const { data: o } = await supabaseAdmin.from('book_orders').select('id, email, status').eq('reference', reference).maybeSingle();
  if (!o || o.email !== email) return fail;
  if (o.status !== 'paid') {
    // The return page may have been closed before we checked: ask Paystack now.
    const r = await confirmBookPayment(reference);
    if (!r.ok) return fail;
  }
  const link = await issueLink(o.id, { selfServe: true });
  if (!link.ok)
    return NextResponse.json({ error: link.reason === 'limit' ? 'This order has used all its self-service links. Write to contact@voxpolis.app with your reference and we will send a new one.' : 'Please try again shortly.' }, { status: 429 });
  return NextResponse.json({ ok: true, link: link.url, expires: link.expires });
}
