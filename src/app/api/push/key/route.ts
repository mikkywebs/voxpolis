import { NextResponse } from 'next/server';
import { vapidKeys } from '@/lib/push';

export const dynamic = 'force-dynamic';

/** Public key browsers need to subscribe. */
export async function GET() {
  try {
    const { publicKey } = await vapidKeys();
    return NextResponse.json({ publicKey }, { headers: { 'Cache-Control': 'public, max-age=3600' } });
  } catch {
    return NextResponse.json({ error: 'Alerts are unavailable right now.' }, { status: 503 });
  }
}
