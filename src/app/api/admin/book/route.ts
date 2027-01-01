import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin/auth';
import { BOOK, getBookSettingsFresh, issueLink, saveBookSettings, confirmBookPayment } from '@/lib/book';

export const dynamic = 'force-dynamic';

/** Book store admin: settings, orders, file upload and "make a new link". Admin only. */
export async function GET(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const [settings, { data: orders }] = await Promise.all([
    getBookSettingsFresh(),
    supabaseAdmin.from('book_orders').select('id, email, reference, amount_kobo, currency, status, paid_at, links_issued, downloads, note, created_at').order('created_at', { ascending: false }).limit(300),
  ]);
  const paid = (orders || []).filter((o: any) => o.status === 'paid');
  return NextResponse.json({
    settings,
    orders: orders || [],
    totals: { paid: paid.length, revenue: paid.reduce((a: number, o: any) => a + Number(o.amount_kobo) / 100, 0) },
    env: process.env.VERCEL_ENV || 'development',
  });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });

  // PDF upload (multipart): goes to the PRIVATE bucket.
  if ((req.headers.get('content-type') || '').includes('multipart/form-data')) {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File) || file.type !== 'application/pdf') return NextResponse.json({ error: 'Choose a PDF file.' }, { status: 400 });
    if (file.size > 4_000_000) return NextResponse.json({ error: 'The PDF must be under 4 MB.' }, { status: 400 });
    const path = `${BOOK.product}/book-${Date.now()}.pdf`;
    const { error } = await supabaseAdmin.storage.from('book-files').upload(path, Buffer.from(await file.arrayBuffer()), { contentType: 'application/pdf', upsert: false });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const old = (await getBookSettingsFresh()).file_path;
    await saveBookSettings({ file_path: path, file_uploaded_at: new Date().toISOString() });
    if (old && old !== path) await supabaseAdmin.storage.from('book-files').remove([old]);
    return NextResponse.json({ ok: true });
  }

  const b = await req.json().catch(() => ({}));
  if (b.action === 'save') {
    const price = Math.round(Number(b.price_naira));
    if (!(price >= 100 && price <= 1_000_000)) return NextResponse.json({ error: 'Price must be between ₦100 and ₦1,000,000.' }, { status: 400 });
    const s = await getBookSettingsFresh();
    if (b.sales_open && !s.file_path) return NextResponse.json({ error: 'Upload the book PDF before opening sales.' }, { status: 400 });
    await saveBookSettings({ price_naira: price, sales_open: !!b.sales_open, usd_rate: Math.max(0, Number(b.usd_rate) || 0) });
    revalidateTag('stories');
    revalidatePath(BOOK.slug);
    return NextResponse.json({ ok: true });
  }
  if (b.action === 'link') {
    const id = String(b.id || '');
    const { data: o } = await supabaseAdmin.from('book_orders').select('id, reference, status').eq('id', id).maybeSingle();
    if (!o) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    if (o.status !== 'paid') {
      const r = await confirmBookPayment(o.reference);
      if (!r.ok) return NextResponse.json({ error: `Paystack does not show this order as paid (${r.reason}).` }, { status: 400 });
    }
    const link = await issueLink(id, { selfServe: false });
    if (!link.ok) return NextResponse.json({ error: 'Could not make a link.' }, { status: 500 });
    return NextResponse.json({ ok: true, link: link.url, expires: link.expires });
  }
  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
