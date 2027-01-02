import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { paystackReady, startPayment } from '@/lib/paystack';
import { BOOK, getBookSettingsFresh, salesAllowed } from '@/lib/book';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;

/** Starts checkout for the book. The price is read from the server settings, never from the browser. */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const email = String(b?.email || '').trim().toLowerCase();
  if (!EMAIL.test(email)) return NextResponse.json({ error: 'Please enter a valid email address. Paystack sends your receipt there.' }, { status: 400 });

  const s = await getBookSettingsFresh();
  if (!salesAllowed(s)) return NextResponse.json({ error: 'The book is not on sale yet. Please check back soon.' }, { status: 403 });
  if (!s.file_path) return NextResponse.json({ error: 'The book is being prepared. Please check back soon.' }, { status: 503 });
  if (!paystackReady()) return NextResponse.json({ error: 'Online payment is not available right now. Please try again later.' }, { status: 503 });
  if (!(s.price_naira >= 100)) return NextResponse.json({ error: 'The price is not set yet.' }, { status: 503 });

  // Basic flood protection: at most 8 checkouts an hour for one email.
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await supabaseAdmin.from('book_orders').select('id', { count: 'exact', head: true }).eq('email', email).gte('created_at', since);
  if ((count || 0) >= 8) return NextResponse.json({ error: 'Too many attempts. Please wait a little and try again.' }, { status: 429 });

  const reference = `${BOOK.refPrefix}${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const amountKobo = Math.round(s.price_naira * 100);
  const { error } = await supabaseAdmin.from('book_orders').insert({ product: BOOK.product, email, reference, amount_kobo: amountKobo, currency: 'NGN' });
  if (error) return NextResponse.json({ error: 'Could not start your order. Please try again.' }, { status: 500 });

  try {
    const url = await startPayment({
      email,
      naira: s.price_naira,
      reference,
      callbackUrl: `${SITE_URL}${BOOK.slug}/thank-you`,
      metadata: { product: BOOK.product, title: BOOK.shortTitle },
    });
    return NextResponse.json({ ok: true, url });
  } catch (e: any) {
    console.error('book checkout failed', e?.message);
    // Keep Paystack's own reason on the order so the editor can see it in /admin/book.
    await supabaseAdmin.from('book_orders').update({ status: 'failed', note: `checkout did not open: ${String(e?.message || 'unknown').slice(0, 200)}` }).eq('reference', reference);
    return NextResponse.json({ error: 'Could not open the payment page. Please try again in a moment.' }, { status: 502 });
  }
}
