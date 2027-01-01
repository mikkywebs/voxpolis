import crypto from 'crypto';
import { unstable_cache, revalidateTag } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { verifyTransaction } from '@/lib/paystack';

/**
 * The Voxpolis book store (one product for now). All of it runs on the server with the service key:
 * the price comes from book_settings, the PDF sits in the PRIVATE "book-files" bucket, and buyers get
 * short-lived download links (24 hours, 5 downloads) that only the server can turn into the file.
 */
export { BOOK } from './constants';
import { BOOK } from './constants';
export const LINK_HOURS = 24;
export const LINK_USES = 5;
/** How many fresh links the buyer can get by themselves (thank-you page + "Lost your link?"). After that, the editor resends. */
export const SELF_SERVE_LINKS = 6;
export const BOOK_TAG = 'book';

export interface BookSettings {
  product: string;
  price_naira: number;
  sales_open: boolean;
  usd_rate: number;
  file_path: string | null;
  file_uploaded_at: string | null;
}

async function readSettings(): Promise<BookSettings> {
  const { data } = await supabaseAdmin.from('book_settings').select('*').eq('product', BOOK.product).maybeSingle();
  return (data as BookSettings) || { product: BOOK.product, price_naira: 10000, sales_open: false, usd_rate: 0, file_path: null, file_uploaded_at: null };
}
/** Fresh read, for checkout and admin. */
export const getBookSettingsFresh = readSettings;
/** Cached read, for pages (cleared when the editor saves). */
export const getBookSettings = unstable_cache(readSettings, ['book-settings'], { tags: [BOOK_TAG], revalidate: 3600 });

export async function saveBookSettings(patch: Partial<BookSettings>) {
  await supabaseAdmin.from('book_settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('product', BOOK.product);
  revalidateTag(BOOK_TAG);
}

/** Preview deployments may take test payments even while sales are closed on the live site. */
export function salesAllowed(s: BookSettings) {
  return s.sales_open || process.env.VERCEL_ENV === 'preview' || process.env.NODE_ENV === 'development';
}

export function naira(n: number) {
  return `₦${Math.round(n).toLocaleString('en-NG')}`;
}

export const hashToken = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

/** Makes a new download link for a paid order. The token itself is never stored, only its hash. */
export async function issueLink(orderId: string, opts: { selfServe: boolean }) {
  const { data: o } = await supabaseAdmin.from('book_orders').select('id, status, links_issued').eq('id', orderId).maybeSingle();
  if (!o || o.status !== 'paid') return { ok: false as const, reason: 'not_paid' };
  if (opts.selfServe && o.links_issued >= SELF_SERVE_LINKS) return { ok: false as const, reason: 'limit' };
  const token = crypto.randomBytes(24).toString('base64url');
  const expires = new Date(Date.now() + LINK_HOURS * 3600_000).toISOString();
  const { error } = await supabaseAdmin.from('book_links').insert({ token_hash: hashToken(token), order_id: orderId, expires_at: expires, uses_left: LINK_USES });
  if (error) return { ok: false as const, reason: 'error' };
  await supabaseAdmin.from('book_orders').update({ links_issued: o.links_issued + 1, updated_at: new Date().toISOString() }).eq('id', orderId);
  return { ok: true as const, url: `/api/book/download?t=${token}`, expires };
}

export type ConfirmResult = { ok: true; orderId: string; email: string; firstTime: boolean } | { ok: false; reason: 'not_found' | 'not_paid' | 'amount' | 'currency' | 'error' };

/**
 * Confirms a payment with Paystack and marks the order paid. Safe to call many times
 * (return page, webhook, retries): an order is only ever paid once.
 */
export async function confirmBookPayment(reference: string): Promise<ConfirmResult> {
  const { data: o } = await supabaseAdmin.from('book_orders').select('*').eq('reference', reference).maybeSingle();
  if (!o) return { ok: false, reason: 'not_found' };
  if (o.status === 'paid') return { ok: true, orderId: o.id, email: o.email, firstTime: false };

  let t: Awaited<ReturnType<typeof verifyTransaction>>;
  try {
    t = await verifyTransaction(reference);
  } catch {
    return { ok: false, reason: 'error' };
  }
  if (t.status !== 'success') {
    if (t.status === 'failed' || t.status === 'abandoned') await supabaseAdmin.from('book_orders').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', o.id).eq('status', 'pending');
    return { ok: false, reason: 'not_paid' };
  }
  if (t.currency !== o.currency) {
    await supabaseAdmin.from('book_orders').update({ status: 'amount_mismatch', note: `currency ${t.currency}`, updated_at: new Date().toISOString() }).eq('id', o.id);
    return { ok: false, reason: 'currency' };
  }
  if (t.amountKobo < Number(o.amount_kobo)) {
    await supabaseAdmin.from('book_orders').update({ status: 'amount_mismatch', note: `paid ${t.amountKobo} kobo`, updated_at: new Date().toISOString() }).eq('id', o.id);
    return { ok: false, reason: 'amount' };
  }
  // Only the first caller flips pending → paid.
  const { data: flipped } = await supabaseAdmin
    .from('book_orders')
    .update({ status: 'paid', paid_at: new Date().toISOString(), paystack_id: t.id || null, updated_at: new Date().toISOString() })
    .eq('id', o.id)
    .in('status', ['pending', 'failed'])
    .select('id');
  return { ok: true, orderId: o.id, email: o.email, firstTime: !!flipped?.length };
}
