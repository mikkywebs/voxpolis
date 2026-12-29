import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin/auth';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { cleanupAdFiles, endFinishedCampaigns, getAdSettings, saveAdSettings } from '@/lib/ads/store';
import { AdSettings, DEFAULT_AD_SETTINGS, PLACEMENTS, SECTIONS } from '@/lib/ads/pricing';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

/** Ads manager: list campaigns and the rate card. */
export async function GET(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  await endFinishedCampaigns().catch(() => {});
  await cleanupAdFiles().catch(() => {}); // frees storage from old ad uploads (quick)
  const [{ data }, settings] = await Promise.all([
    supabaseAdmin.from('ad_campaigns').select('*').order('created_at', { ascending: false }).limit(300),
    getAdSettings(),
  ]);
  return NextResponse.json({ campaigns: data || [], settings });
}

const FIELDS = [
  'advertiser_name', 'contact_name', 'contact_email', 'contact_phone', 'headline', 'body_text', 'cta_label', 'target_url', 'image_url', 'mobile_image_url',
  'placement', 'section', 'share', 'start_date', 'end_date', 'price_quoted', 'amount_paid', 'is_political', 'political_sponsor', 'notes',
] as const;

/**
 * POST actions:
 *   { action: 'save', campaign }                 create or update (id inside campaign to update)
 *   { action: 'status', id, status }             approve / pause / end / reject / back to requested
 *   { action: 'delete', id }
 *   { action: 'settings', settings }             save the rate card
 */
export async function POST(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const b = await req.json().catch(() => ({}));
  const action = String(b?.action || '');

  if (action === 'settings') {
    const s = b?.settings as AdSettings;
    if (!s?.daily) return NextResponse.json({ error: 'Bad settings' }, { status: 400 });
    const clean: AdSettings = {
      ...DEFAULT_AD_SETTINGS,
      ...s,
      min_days: Math.max(1, Math.round(Number(s.min_days) || 30)),
      shared_factor: Math.min(1, Math.max(0.05, Number(s.shared_factor) || 0.4)),
      max_shared: Math.max(1, Math.min(10, Math.round(Number(s.max_shared) || 3))),
      design_fee: Math.max(0, Math.round(Number(s.design_fee ?? 10000) || 0)),
      design_extra_fee: Math.max(0, Math.round(Number(s.design_extra_fee ?? 5000) || 0)),
      bundle_min: Math.max(2, Math.round(Number(s.bundle_min) || 3)),
      bundle_pct: Math.min(90, Math.max(0, Number(s.bundle_pct ?? 10) || 0)),
      usd_rate: Math.max(0, Number(s.usd_rate) || 0),
    };
    await saveAdSettings(clean);
    return NextResponse.json({ ok: true, settings: clean });
  }

  if (action === 'save') {
    const c = b?.campaign || {};
    const row: Record<string, any> = {};
    for (const k of FIELDS) if (k in c) row[k] = typeof c[k] === 'string' ? c[k].trim() : c[k];
    if (row.placement && !PLACEMENTS.some((p) => p.key === row.placement)) return NextResponse.json({ error: 'Unknown ad space' }, { status: 400 });
    if (row.section && !SECTIONS.some((p) => p.key === row.section)) return NextResponse.json({ error: 'Unknown section' }, { status: 400 });
    if (row.target_url && !/^https?:\/\/[^\s]+\.[^\s]+/.test(row.target_url)) return NextResponse.json({ error: 'The ad link must start with https://' }, { status: 400 });
    if (row.headline && row.headline.length > 90) return NextResponse.json({ error: 'Headline: 90 characters at most.' }, { status: 400 });
    if (row.body_text && row.body_text.length > 160) return NextResponse.json({ error: 'Text: 160 characters at most.' }, { status: 400 });
    row.updated_at = new Date().toISOString();
    if (c.id) {
      const { data, error } = await supabaseAdmin.from('ad_campaigns').update(row).eq('id', c.id).select('*').single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, campaign: data });
    }
    if (!row.advertiser_name) return NextResponse.json({ error: 'Advertiser name is required' }, { status: 400 });
    const { data, error } = await supabaseAdmin.from('ad_campaigns').insert(row).select('*').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, campaign: data });
  }

  if (action === 'status') {
    const status = String(b?.status || '');
    if (!['requested', 'approved', 'paused', 'ended', 'rejected'].includes(status)) return NextResponse.json({ error: 'Bad status' }, { status: 400 });
    if (status === 'approved') {
      // Going live needs a complete ad.
      const { data: c } = await supabaseAdmin.from('ad_campaigns').select('*').eq('id', b?.id).maybeSingle();
      if (!c) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      const missing = [
        !c.headline && 'headline',
        !/^https?:\/\//.test(c.target_url || '') && 'link',
        c.is_political && !c.political_sponsor && 'who paid (political ad)',
        c.needs_design && !c.image_url && 'designed image',
      ].filter(Boolean);
      if (missing.length) return NextResponse.json({ error: `Add the ${missing.join(', ')} before approving.` }, { status: 400 });
      if (c.share === 'exclusive' && c.placement !== 'any') {
        const { data: clash } = await supabaseAdmin
          .from('ad_campaigns')
          .select('advertiser_name, start_date, end_date')
          .eq('status', 'approved')
          .eq('placement', c.placement)
          .eq('share', 'exclusive')
          .in('section', c.section === 'ALL' ? ['ALL', 'NG', 'AFRICA', 'WORLD'] : [c.section, 'ALL'])
          .lte('start_date', c.end_date)
          .gte('end_date', c.start_date)
          .neq('id', c.id);
        if (clash?.length) return NextResponse.json({ error: `${clash[0].advertiser_name} already has this space exclusively for overlapping dates.` }, { status: 400 });
      }
      if (c.share === 'shared') {
        const s = await getAdSettings();
        const { count } = await supabaseAdmin
          .from('ad_campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'approved')
          .eq('placement', c.placement)
          .eq('share', 'shared')
          .in('section', [c.section, 'ALL'])
          .lte('start_date', c.end_date)
          .gte('end_date', c.start_date)
          .neq('id', c.id);
        if ((count || 0) >= s.max_shared) return NextResponse.json({ error: `This space already has ${count} shared advertisers for those dates (limit ${s.max_shared}).` }, { status: 400 });
      }
    }
    const patch: Record<string, any> = { status, updated_at: new Date().toISOString() };
    if (status === 'approved') patch.approved_at = new Date().toISOString();
    const { data, error } = await supabaseAdmin.from('ad_campaigns').update(patch).eq('id', b?.id).select('*').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, campaign: data });
  }

  if (action === 'delete') {
    const { error } = await supabaseAdmin.from('ad_campaigns').delete().eq('id', b?.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
