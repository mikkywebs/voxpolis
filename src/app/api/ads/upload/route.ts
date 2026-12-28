import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

const MAX = 4 * 1024 * 1024;
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

// Checks the file really is an image (by its first bytes), not just named like one.
function looksLikeImage(b: Uint8Array) {
  const hex = Array.from(b.slice(0, 12), (x) => x.toString(16).padStart(2, '0')).join('');
  return hex.startsWith('ffd8ff') || hex.startsWith('89504e47') || hex.startsWith('47494638') || (hex.startsWith('52494646') && hex.slice(16, 24) === '57454250');
}

// Simple limit per visitor: at most 6 uploads in 10 minutes from one address.
const recent = new Map<string, number[]>();

/** Ad image upload from the public booking page. Stored apart from story photos, under ad-submissions/. */
export async function POST(req: NextRequest) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const times = (recent.get(ip) || []).filter((t) => now - t < 600_000);
  if (times.length >= 6) return NextResponse.json({ error: 'Too many uploads. Please wait a few minutes.' }, { status: 429 });
  recent.set(ip, [...times, now]);

  const form = await req.formData().catch(() => null);
  const file = form?.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'No image received.' }, { status: 400 });
  const ext = TYPES[(file.type || '').toLowerCase()];
  if (!ext) return NextResponse.json({ error: 'Please upload a JPG, PNG, WebP or GIF image.' }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: 'The image is too big. Please use one under 4 MB.' }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!looksLikeImage(bytes)) return NextResponse.json({ error: 'This file is not a valid image.' }, { status: 400 });

  const name = `ad-submissions/ad-${now}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabaseAdmin.storage.from('article-images').upload(name, bytes, { contentType: file.type, upsert: false });
  if (error) return NextResponse.json({ error: 'Could not save the image. Please try again.' }, { status: 500 });
  const { data } = supabaseAdmin.storage.from('article-images').getPublicUrl(name);
  return NextResponse.json({ imageUrl: data.publicUrl });
}
