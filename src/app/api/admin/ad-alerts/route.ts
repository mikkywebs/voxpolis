import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin/auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

/**
 * Bookings waiting for the editor (status "requested"), grouped by order.
 * Used for the red badge on the Ads link and the pop-up alerts in admin.
 */
export async function GET(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { data } = await supabaseAdmin
    .from('ad_campaigns')
    .select('id, booking_ref, advertiser_name, price_quoted, payment_status, paid_at, created_at')
    .eq('status', 'requested')
    .order('created_at', { ascending: false })
    .limit(500);
  const orders = new Map<string, { ref: string; advertiser: string; total: number; spaces: number; paid: boolean; created_at: string; paid_at: string | null }>();
  for (const r of data || []) {
    const ref = r.booking_ref || r.id;
    const o = orders.get(ref) || { ref, advertiser: r.advertiser_name, total: 0, spaces: 0, paid: true, created_at: r.created_at, paid_at: r.paid_at };
    o.total += Number(r.price_quoted || 0);
    o.spaces += 1;
    o.paid = o.paid && r.payment_status === 'paid';
    if (r.paid_at && (!o.paid_at || r.paid_at > o.paid_at)) o.paid_at = r.paid_at;
    orders.set(ref, o);
  }
  const list = Array.from(orders.values());
  return NextResponse.json(
    { waiting: list.length, paidWaiting: list.filter((o) => o.paid).length, orders: list.slice(0, 20) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
