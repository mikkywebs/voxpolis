import { createClient } from '@supabase/supabase-js';

/**
 * Ads always read fresh from the database. Next.js otherwise keeps old answers in its Data Cache,
 * so a newly approved ad would not show (that was the bug on 23 Dec 2026).
 */
const supabaseAdmin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '', {
  auth: { autoRefreshToken: false, persistSession: false },
  global: { fetch: (input: any, init?: any) => fetch(input, { ...init, cache: 'no-store' }) },
});
import { AdSettings, DEFAULT_AD_SETTINGS, Placement, Section } from './pricing';

export interface AdCampaign {
  id: string;
  advertiser_name: string;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  headline: string;
  body_text: string;
  cta_label: string;
  target_url: string;
  image_url?: string | null;
  placement: Placement;
  section: Section;
  share: 'exclusive' | 'shared';
  start_date: string;
  end_date: string;
  price_quoted: number;
  amount_paid: number;
  currency: string;
  status: 'requested' | 'approved' | 'paused' | 'ended' | 'rejected';
  is_political: boolean;
  political_sponsor?: string | null;
  notes?: string | null;
  impressions: number;
  clicks: number;
  created_at: string;
  approved_at?: string | null;
}

/** What a reader's browser receives: only what the ad shows. */
export interface PublicAd {
  id: string;
  advertiser: string;
  headline: string;
  text: string;
  cta: string;
  url: string;
  image: string | null;
  political: string | null;
}

export async function getAdSettings(): Promise<AdSettings> {
  try {
    const { data } = await supabaseAdmin.from('ad_settings').select('settings').eq('id', 1).maybeSingle();
    const saved = (data?.settings as Partial<AdSettings>) || {};
    // Merge the daily rates too, so a new ad space gets its default price until the editor sets one.
    return { ...DEFAULT_AD_SETTINGS, ...saved, daily: { ...DEFAULT_AD_SETTINGS.daily, ...(saved.daily || {}) } };
  } catch {
    return DEFAULT_AD_SETTINGS;
  }
}

export async function saveAdSettings(s: AdSettings) {
  await supabaseAdmin.from('ad_settings').upsert({ id: 1, settings: s, updated_at: new Date().toISOString() });
}

const today = () => new Date().toISOString().slice(0, 10);

/**
 * The ad for one space: an approved, running campaign booked for this space (or "Let Voxpolis choose")
 * and this section (or the whole site). An exclusive booking for the exact space wins; otherwise one of the
 * shared ones is picked at random so they rotate. Null when nothing is booked (the space then falls back to AdSense).
 */
/** Stable order for this hour, so two spaces on one page (pos 1 and pos 2) never show the same ad. */
function hourlyOrder<T extends { id: string }>(list: T[]): T[] {
  const hour = new Date().toISOString().slice(0, 13);
  const score = (id: string) => {
    let h = 2166136261;
    for (const ch of id + hour) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  };
  return [...list].sort((a, b) => score(a.id) - score(b.id));
}

export async function pickAd(placement: Exclude<Placement, 'any'>, section: Section, pos = 1): Promise<PublicAd | null> {
  const d = today();
  const { data } = await supabaseAdmin
    .from('ad_campaigns')
    .select('id, advertiser_name, headline, body_text, cta_label, target_url, image_url, placement, section, share, is_political, political_sponsor')
    .eq('status', 'approved')
    .lte('start_date', d)
    .gte('end_date', d)
    .in('placement', placement === 'header' ? ['header'] : [placement, 'any']) // the banner needs a banner-shaped image
    .in('section', [section, 'ALL'])
    .limit(50);
  const list = (data || []).filter((c: any) => c.headline && /^https?:\/\//.test(c.target_url));
  if (!list.length) return null;
  // An exclusive booking for this exact space always comes first.
  const exclusive = list.filter((c: any) => c.share === 'exclusive' && c.placement === placement);
  const ordered = exclusive.length ? [...hourlyOrder(exclusive), ...hourlyOrder(list.filter((c: any) => !exclusive.includes(c)))] : hourlyOrder(list);
  const c: any = ordered[pos - 1];
  if (!c) return null;
  return {
    id: c.id,
    advertiser: c.advertiser_name,
    headline: c.headline,
    text: c.body_text,
    cta: c.cta_label || 'Learn more',
    url: c.target_url,
    image: c.image_url || null,
    political: c.is_political ? c.political_sponsor || c.advertiser_name : null,
  };
}

export async function countAd(id: string, kind: 'view' | 'click') {
  await supabaseAdmin.rpc('ad_count', { p_id: id, p_kind: kind });
}

/** Campaigns past their end date are marked "ended" (run when the admin opens the ads manager). */
export async function endFinishedCampaigns() {
  await supabaseAdmin.from('ad_campaigns').update({ status: 'ended', updated_at: new Date().toISOString() }).eq('status', 'approved').lt('end_date', today());
}
