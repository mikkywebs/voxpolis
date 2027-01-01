import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { BOOK, getBookSettingsFresh, hashToken } from '@/lib/book';

export const dynamic = 'force-dynamic';

const gone = (msg: string, status = 410) =>
  new NextResponse(
    `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Download link</title><body style="font-family:system-ui;max-width:520px;margin:60px auto;padding:0 20px;line-height:1.5"><h1 style="font-size:22px">${msg}</h1><p>If you paid for the book, get a fresh link at <a href="${BOOK.slug}/recover">voxpolis.app${BOOK.slug}/recover</a> with your email and Paystack payment reference, or write to contact@voxpolis.app.</p></body>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
  );

/** Streams the private PDF for a valid link. Each call uses one of the link's downloads. */
export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get('t') || '';
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(t)) return gone('This download link is not valid.', 404);
  const { data: orderId } = await supabaseAdmin.rpc('book_use_link', { p_hash: hashToken(t) });
  if (!orderId) return gone('This download link has expired or has been used up.');
  const s = await getBookSettingsFresh();
  if (!s.file_path) return gone('The file is being updated. Please try again shortly.', 503);
  const { data: file, error } = await supabaseAdmin.storage.from('book-files').download(s.file_path);
  if (error || !file) return gone('The download could not start. Please try again shortly.', 503);
  return new NextResponse(file.stream(), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${BOOK.fileName}"`,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
