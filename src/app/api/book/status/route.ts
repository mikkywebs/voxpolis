import { NextResponse } from 'next/server';
import { getBookSettings, naira, salesAllowed } from '@/lib/book';

export const revalidate = 300;

/** Public: is the book on sale, and at what price (for promo cards). */
export async function GET() {
  const s = await getBookSettings();
  return NextResponse.json({ open: salesAllowed(s) && !!s.file_path, price: naira(s.price_naira) });
}
