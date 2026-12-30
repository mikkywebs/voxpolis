import { createClient } from '@supabase/supabase-js';

/**
 * Ads always read fresh from the database. Next.js otherwise keeps old answers in its Data Cache,
 * so a newly approved ad would not show (that was the bug on 23 Dec 2026).
 */
const supabaseAdmin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '', {
  auth: { autoRefreshToken: false, persistSession: false },
  global: { fetch: (input: any, init?: any) => fetch(input, { ...init, cache: 'no-store' }) },
});
import { AdSettings, DEFAULT_AD_SETTINGS, Placement, Section, isBanner } from './pricing';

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
  mobileImage: string | null; // header banners only: taller phone version (320 × 100)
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

/** House ad marker: Voxpolis's own "Advertise with us" ad takes a turn while a space has free seats. */
export const HOUSE = 'house' as const;

/**
 * Order for one page view. `seed` comes from the page (the same for every space on it), so two spaces
 * on one page (pos 1 and pos 2) never show the same ad, and each new page view can rotate the order.
 */
function rotate<T extends { id: string }>(list: T[], seed: string): T[] {
  const score = (id: string) => {
    let h = 2166136261;
    for (const ch of id + seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  };
  return [...list].sort((a, b) => score(a.id) - score(b.id));
}

/**
 * The ad for one space:
 * - an exclusive booking for this exact space always wins (no rotation, no house ad);
 * - otherwise the shared bookings rotate, and while fewer than `max_shared` are booked,
 *   our own "Advertise with us" ad takes one turn too, so free seats are still sold;
 * - null when nothing is left for this position.
 */
export async function pickAd(placement: Exclude<Placement, 'any'>, section: Section, pos = 1, seed = '0'): Promise<PublicAd | typeof HOUSE | null> {
  const d = today();
  const [{ data }, settings] = await Promise.all([
    supabaseAdmin
      .from('ad_campaigns')
      .select('id, advertiser_name, headline, body_text, cta_label, target_url, image_url, mobile_image_url, placement, section, share, is_political, political_sponsor')
      .eq('status', 'approved')
      .lte('start_date', d)
      .gte('end_date', d)
      .in('placement', isBanner(placement) ? [placement] : [placement, 'any']) // banners need a banner-shaped image
      .in('section', [section, 'ALL'])
      .limit(50),
    getAdSettings(),
  ]);
  const list = (data || []).filter((c: any) => c.image_url || c.headline);
  const exclusive = list.filter((c: any) => c.share === 'exclusive' && c.placement === placement);
  let ordered: any[];
  if (exclusive.length) {
    ordered = rotate(exclusive, seed);
  } else {
    const seats: any[] = [...list];
    if (list.length < Math.max(1, settings.max_shared)) seats.push({ id: HOUSE });
    ordered = rotate(seats, seed);
  }
  const c: any = ordered[pos - 1];
  if (!c) return null;
  if (c.id === HOUSE) return HOUSE;
  return {
    id: c.id,
    advertiser: c.advertiser_name,
    headline: c.headline || c.advertiser_name,
    text: c.body_text,
    cta: c.cta_label || 'Learn more',
    url: /^https?:\/\//.test(c.target_url || '') ? c.target_url : '',
    image: c.image_url || null,
    mobileImage: isBanner(placement) ? c.mobile_image_url || null : null,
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

/**
 * Keeps ad uploads from filling storage. Files live in article-images/ad-submissions/.
 * - uploads never used by any booking: deleted after 3 days
 * - a booking's sample files and ad image: deleted 30 days after it ended or was declined
 * Runs when the admin opens the ads manager, so it costs nothing extra.
 */
export async function cleanupAdFiles() {
  const BUCKET = 'article-images';
  const PREFIX = 'ad-submissions';
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`;
  const pathOf = (u?: string | null) => (u && u.startsWith(base) ? decodeURIComponent(u.slice(base.length)) : null);

  const { data: rows } = await supabaseAdmin.from('ad_campaigns').select('id, image_url, mobile_image_url, design_files, status, end_date, updated_at').limit(2000);
  const cutoff = new Date(Date.now() - 30 * 86400_000).toISOString();
  const keep = new Set<string>();
  const remove = new Set<string>();
  const clearIds: string[] = [];
  for (const r of rows || []) {
    const files = [pathOf(r.image_url), pathOf((r as any).mobile_image_url), ...((r.design_files as string[]) || []).map(pathOf)].filter(Boolean) as string[];
    const finished = (r.status === 'ended' && `${r.end_date}T00:00:00Z` < cutoff) || (r.status === 'rejected' && String(r.updated_at) < cutoff);
    const own = files.filter((f) => f.startsWith(`${PREFIX}/`)); // never touch story photos or admin uploads
    if (finished && own.length) {
      own.forEach((f) => remove.add(f));
      clearIds.push(r.id);
    } else files.forEach((f) => keep.add(f));
  }

  const { data: listed } = await supabaseAdmin.storage.from(BUCKET).list(PREFIX, { limit: 1000, sortBy: { column: 'created_at', order: 'asc' } });
  const threeDays = Date.now() - 3 * 86400_000;
  for (const o of listed || []) {
    const path = `${PREFIX}/${o.name}`;
    const made = new Date((o as any).created_at || 0).getTime();
    if (!keep.has(path) && made && made < threeDays) remove.add(path);
  }
  Array.from(keep).forEach((k) => remove.delete(k));
  if (!remove.size) return { removed: 0 };
  const paths = Array.from(remove);
  for (let i = 0; i < paths.length; i += 100) await supabaseAdmin.storage.from(BUCKET).remove(paths.slice(i, i + 100));
  if (clearIds.length) await supabaseAdmin.from('ad_campaigns').update({ image_url: null, mobile_image_url: null, design_files: [] }).in('id', clearIds);
  return { removed: paths.length };
}
