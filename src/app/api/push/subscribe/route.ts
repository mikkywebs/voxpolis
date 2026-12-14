import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { TOPICS } from '@/lib/push';

export const dynamic = 'force-dynamic';

const okEndpoint = (u: unknown): u is string => typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u) && u.length < 1000;

/** Save or update a reader's alerts (POST), or turn them off (DELETE). Nothing personal is stored. */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  const sub = b?.subscription;
  const topics = (Array.isArray(b?.topics) ? b.topics : []).filter((t: unknown) => (TOPICS as readonly string[]).includes(String(t)));
  if (!okEndpoint(sub?.endpoint) || typeof sub?.keys?.p256dh !== 'string' || typeof sub?.keys?.auth !== 'string')
    return NextResponse.json({ error: 'Invalid subscription' }, { status: 400 });
  if (!topics.length) {
    await supabaseAdmin.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    return NextResponse.json({ ok: true, topics: [] });
  }
  const { error } = await supabaseAdmin.from('push_subscriptions').upsert(
    { endpoint: sub.endpoint, p256dh: sub.keys.p256dh.slice(0, 200), auth: sub.keys.auth.slice(0, 100), topics, updated_at: new Date().toISOString() },
    { onConflict: 'endpoint' }
  );
  if (error) return NextResponse.json({ error: 'Could not save your alert settings.' }, { status: 500 });
  return NextResponse.json({ ok: true, topics });
}

export async function DELETE(req: NextRequest) {
  const b = await req.json().catch(() => null);
  if (okEndpoint(b?.endpoint)) await supabaseAdmin.from('push_subscriptions').delete().eq('endpoint', b.endpoint);
  return NextResponse.json({ ok: true });
}
