import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdSettings } from '@/lib/ads/store';
import { quote, Placement, Section, Share, PLACEMENTS, SECTIONS } from '@/lib/ads/pricing';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

const str = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Booking request from the Advertise page. Nothing goes live here: it is saved as "requested" and
 * the editor reviews it, agrees payment and approves it in the ads manager.
 */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  if (b?.website) return NextResponse.json({ ok: true }); // hidden field: only bots fill it in

  const s = await getAdSettings();
  if (!s.booking_open) return NextResponse.json({ error: 'Bookings are closed for now. Please contact us.' }, { status: 400 });

  const placement = (PLACEMENTS.some((p) => p.key === b?.placement) ? b.placement : 'any') as Placement;
  const section = (SECTIONS.some((x) => x.key === b?.section) ? b.section : 'ALL') as Section;
  const share = (b?.share === 'exclusive' ? 'exclusive' : 'shared') as Share;
  const days = Math.max(1, Math.min(365, Math.round(Number(b?.days) || 0)));
  const start = /^\d{4}-\d{2}-\d{2}$/.test(String(b?.start_date)) ? String(b.start_date) : new Date().toISOString().slice(0, 10);
  const end = new Date(new Date(`${start}T00:00:00Z`).getTime() + (days - 1) * 86400_000).toISOString().slice(0, 10);

  const advertiser = str(b?.advertiser_name, 120);
  const email = str(b?.contact_email, 160);
  const phone = str(b?.contact_phone, 40);
  const url = str(b?.target_url, 500);
  const headline = str(b?.headline, 90);
  if (!advertiser) return NextResponse.json({ error: 'Please enter the business or organisation name.' }, { status: 400 });
  const online = b?.pay_online === true;
  if (online && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return NextResponse.json({ error: 'Please enter a valid email address. Paystack sends your receipt there.' }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && phone.replace(/\D/g, '').length < 10)
    return NextResponse.json({ error: 'Please enter an email address or a phone number so we can reach you.' }, { status: 400 });
  if (url && !/^https?:\/\/[^\s]+\.[^\s]+/.test(url)) return NextResponse.json({ error: 'The website link must start with https://' }, { status: 400 });
  if (days < s.min_days) return NextResponse.json({ error: `The minimum booking is ${s.min_days} days.` }, { status: 400 });

  // "Design it for me": a brief, up to 3 sample/logo files from our own storage, and one extra day before the start.
  const needsDesign = b?.needs_design === true;
  const ownFile = (u: unknown) => typeof u === 'string' && u.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/article-images/ad-submissions/`);
  const designFiles: string[] = needsDesign && Array.isArray(b?.design_files) ? b.design_files.filter(ownFile).slice(0, 3) : [];
  const designBrief = needsDesign ? str(b?.design_brief, 2000) : '';
  if (needsDesign && designBrief.length < 20) return NextResponse.json({ error: 'Please describe the ad you want us to design (a few sentences).' }, { status: 400 });
  const imageUrl = str(b?.image_url, 500);
  if (!needsDesign && !ownFile(imageUrl) && !/^https:\/\//.test(imageUrl)) return NextResponse.json({ error: 'Please upload your ad image.' }, { status: 400 });
  const earliest = new Date(Date.now() + (needsDesign ? 2 : 1) * 86400_000).toISOString().slice(0, 10);
  if (start < earliest) return NextResponse.json({ error: needsDesign ? 'With design, the earliest start is in 2 days.' : 'The earliest start is tomorrow.' }, { status: 400 });

  // Basic flood protection: at most 5 requests a day from the same email or phone.
  const since = new Date(Date.now() - 86400_000).toISOString();
  const who = email || phone;
  const { count } = await supabaseAdmin
    .from('ad_campaigns')
    .select('id', { count: 'exact', head: true })
    .or(`contact_email.eq.${who},contact_phone.eq.${who}`)
    .gte('created_at', since);
  if ((count || 0) >= 5) return NextResponse.json({ error: 'We have received several requests from you today. We will be in touch.' }, { status: 429 });

  const q = quote(s, placement, section, share, days);
  const designFee = needsDesign ? Math.max(0, Math.round(Number(s.design_fee) || 0)) : 0;
  const total = q.total + designFee;
  // Short reference the advertiser can quote, e.g. VXA-7K2Q9P.
  const booking_ref = `VXA-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const { data: row, error } = await supabaseAdmin.from('ad_campaigns').insert({
    booking_ref,
    advertiser_name: advertiser,
    contact_name: str(b?.contact_name, 120) || null,
    contact_email: email || null,
    contact_phone: phone || null,
    headline,
    body_text: str(b?.body_text, 160),
    cta_label: str(b?.cta_label, 24) || 'Learn more',
    target_url: url,
    image_url: !needsDesign && /^https:\/\//.test(imageUrl) ? imageUrl : null,
    needs_design: needsDesign,
    design_brief: needsDesign ? designBrief : null,
    design_files: designFiles,
    placement,
    section,
    share,
    start_date: start,
    end_date: end,
    price_quoted: total,
    is_political: !!b?.is_political,
    political_sponsor: b?.is_political ? str(b?.political_sponsor, 160) || advertiser : null,
    notes: str(b?.notes, 1000) || null,
    status: 'requested',
  }).select('id, booking_ref').single();
  if (error || !row) return NextResponse.json({ error: 'Could not send your request. Please try again or contact us.' }, { status: 500 });
  return NextResponse.json({ ok: true, quote: { ...q, designFee, total }, id: row.id, booking_ref: row.booking_ref });
}
