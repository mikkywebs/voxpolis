import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdSettings } from '@/lib/ads/store';
import { ImageGroup, Placement, Section, Share, PLACEMENTS, SECTIONS, imageGroupFor, imageGroupsNeeded, isBanner, quoteOrder } from '@/lib/ads/pricing';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

const str = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const text = (v: unknown, max: number) => String(v ?? '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Booking from the booking page, for one or more ad spaces. Nothing goes live here: each space is saved
 * as "requested" (one row per space, sharing one booking reference) and the editor reviews and approves it.
 * Prices are always worked out here, never taken from the browser.
 */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  if (b?.website) return NextResponse.json({ ok: true }); // hidden field: only bots fill it in

  const s = await getAdSettings();
  if (!s.booking_open) return NextResponse.json({ error: 'Bookings are closed for now. Please contact us.' }, { status: 400 });

  const asked: unknown[] = Array.isArray(b?.placements) ? b.placements : [b?.placement];
  const spaces = Array.from(new Set(asked.filter((x): x is Placement => PLACEMENTS.some((p) => p.key === x))));
  if (!spaces.length) return NextResponse.json({ error: 'Choose at least one ad space.' }, { status: 400 });
  const section = (SECTIONS.some((x) => x.key === b?.section) ? b.section : 'ALL') as Section;
  const share = (b?.share === 'exclusive' ? 'exclusive' : 'shared') as Share;
  const days = Math.max(1, Math.min(365, Math.round(Number(b?.days) || 0)));
  const start = /^\d{4}-\d{2}-\d{2}$/.test(String(b?.start_date)) ? String(b.start_date) : '';
  if (!start) return NextResponse.json({ error: 'Choose a start date.' }, { status: 400 });
  const end = new Date(new Date(`${start}T00:00:00Z`).getTime() + (days - 1) * 86400_000).toISOString().slice(0, 10);

  const advertiser = str(b?.advertiser_name, 120);
  const email = str(b?.contact_email, 160);
  const phone = str(b?.contact_phone, 40);
  const url = str(b?.target_url, 500);
  const headline = str(b?.headline, 90) || advertiser;
  if (!advertiser) return NextResponse.json({ error: 'Please enter the business or organisation name.' }, { status: 400 });
  if (b?.pay_online === true && !EMAIL.test(email)) return NextResponse.json({ error: 'Please enter a valid email address. Paystack sends your receipt there.' }, { status: 400 });
  if (!EMAIL.test(email) && phone.replace(/\D/g, '').length < 10)
    return NextResponse.json({ error: 'Please enter an email address or a phone number so we can reach you.' }, { status: 400 });
  if (!/^https?:\/\/[^\s]+\.[^\s]+/.test(url)) return NextResponse.json({ error: 'Please add the link people go to when they tap your ad (https://…).' }, { status: 400 });
  if (days < s.min_days) return NextResponse.json({ error: `The minimum booking is ${s.min_days} days.` }, { status: 400 });

  // Images: one per shape the chosen spaces need. Only files uploaded through our booking page are accepted.
  const ownFile = (u: unknown): u is string =>
    typeof u === 'string' && u.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/article-images/ad-submissions/`);
  const needsDesign = b?.needs_design === true;
  const imgs = (b?.images || {}) as Partial<Record<ImageGroup, string>>;
  const skyscraper = spaces.includes('rail') && (needsDesign ? b?.want_skyscraper === true : ownFile(imgs.side));
  const groups = imageGroupsNeeded(spaces, skyscraper);
  if (!needsDesign) {
    const missing = groups.filter((g) => !ownFile(imgs[g]));
    if (missing.length) return NextResponse.json({ error: 'Please upload an image for each ad shape.' }, { status: 400 });
  }
  const designFiles: string[] = needsDesign && Array.isArray(b?.design_files) ? b.design_files.filter(ownFile).slice(0, 3) : [];
  // Up to 300 words (about 2,500 characters with the colours line).
  const designBrief = needsDesign ? text(b?.design_brief, 3000) : '';
  if (needsDesign && designBrief.length < 20) return NextResponse.json({ error: 'Please describe the ad you want us to design (a few sentences).' }, { status: 400 });

  const earliest = new Date(Date.now() + (needsDesign ? 2 : 1) * 86400_000).toISOString().slice(0, 10);
  if (start < earliest) return NextResponse.json({ error: needsDesign ? 'With design, the earliest start is in 2 days.' : 'The earliest start is tomorrow.' }, { status: 400 });

  // Basic flood protection: at most 5 bookings a day from the same email or phone.
  const since = new Date(Date.now() - 86400_000).toISOString();
  const who = email || phone;
  const { data: recent } = await supabaseAdmin
    .from('ad_campaigns')
    .select('booking_ref')
    .or(`contact_email.eq.${who},contact_phone.eq.${who}`)
    .gte('created_at', since)
    .limit(100);
  if (new Set((recent || []).map((r: any) => r.booking_ref)).size >= 5)
    return NextResponse.json({ error: 'We have received several bookings from you today. We will be in touch.' }, { status: 429 });

  // With design, the header banner also gets a phone version, which counts as one more size.
  const q = quoteOrder(s, spaces, section, share, days, { on: needsDesign, sizes: groups.length + (needsDesign && spaces.some(isBanner) ? 1 : 0) });
  // One short reference for the whole order, e.g. VXA-7K2Q9P.
  const booking_ref = `VXA-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const common = {
    booking_ref,
    advertiser_name: advertiser,
    contact_name: str(b?.contact_name, 120) || null,
    contact_email: email || null,
    contact_phone: phone || null,
    headline,
    body_text: '',
    cta_label: 'Learn more',
    target_url: url,
    section,
    share,
    start_date: start,
    end_date: end,
    is_political: !!b?.is_political,
    political_sponsor: b?.is_political ? str(b?.political_sponsor, 160) || advertiser : null,
    notes: text(b?.notes, 1000) || null,
    needs_design: needsDesign,
    design_brief: needsDesign ? designBrief : null,
    status: 'requested',
  };
  // The design fee and the customer's sample files go on the first space of the order.
  const rows = q.lines.map((l, i) => ({
    ...common,
    placement: l.placement,
    image_url: needsDesign ? null : imgs[imageGroupFor(l.placement, skyscraper)] || null,
    mobile_image_url: !needsDesign && isBanner(l.placement) && ownFile(imgs.phone_banner) ? imgs.phone_banner : null,
    design_files: i === 0 ? designFiles : [],
    design_fee: i === 0 ? q.designFee : 0,
    price_quoted: l.price + (i === 0 ? q.designFee : 0),
  }));
  const { data: saved, error } = await supabaseAdmin.from('ad_campaigns').insert(rows).select('id');
  if (error || !saved?.length) return NextResponse.json({ error: 'Could not save your booking. Please try again or contact us.' }, { status: 500 });
  return NextResponse.json({ ok: true, quote: q, id: saved[0].id, booking_ref });
}
