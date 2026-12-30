/**
 * Native ads: spaces, rate card and the price formula. Used by the Advertise page calculator,
 * the booking form and the admin ads manager, so the price is always calculated the same way.
 */

export type Placement = 'any' | 'header' | 'feed_banner' | 'home_side' | 'rail' | 'grid_card' | 'story_inline' | 'story_end';

/** Spaces that show a wide banner (1456 × 180, plus the phone banner). */
export const isBanner = (p: string) => p === 'header' || p === 'feed_banner';
export type Section = 'ALL' | 'NG' | 'AFRICA' | 'WORLD';
export type Share = 'exclusive' | 'shared';

export interface AdSettings {
  currency: string;
  daily: Record<Placement, number>;
  section_factor: Record<Section, number>;
  shared_factor: number;
  discounts: { min_days: number; pct: number }[];
  min_days: number;
  max_shared: number;
  booking_open: boolean;
  design_fee: number; // "Design it for me" fee for the first image size, in naira
  design_extra_fee: number; // each extra image size we design
  bundle_min: number; // book this many spaces or more...
  bundle_pct: number; // ...and get this % off every space
  usd_rate: number; // naira per US dollar for the rough dollar guide; 0 hides it
}

export const DEFAULT_AD_SETTINGS: AdSettings = {
  currency: 'NGN',
  daily: { header: 5000, feed_banner: 3500, home_side: 6000, rail: 3000, grid_card: 5000, story_inline: 6000, story_end: 4000, any: 2500 },
  section_factor: { ALL: 1, NG: 0.8, AFRICA: 0.5, WORLD: 0.5 },
  shared_factor: 0.4,
  discounts: [
    { min_days: 30, pct: 15 },
    { min_days: 90, pct: 25 },
  ],
  min_days: 30,
  max_shared: 3,
  booking_open: true,
  design_fee: 10000,
  design_extra_fee: 5000,
  bundle_min: 3,
  bundle_pct: 10,
  usd_rate: 0,
};

/** Image to design for each space. "design" is the file size to make (2x, sharp on all screens); "shows" is how big it appears. */
export interface AdImageSize {
  design: string;
  ratio: string;
  shows: string;
}
export const PLACEMENTS: { key: Placement; name: string; where: string; devices: string; image: AdImageSize }[] = [
  {
    key: 'header',
    name: 'Header banner',
    where: 'At the top of every story under the menu, and beside the title on the homepage and the Nigeria, Africa and World pages',
    devices: 'Phones and computers',
    image: { design: '1456 × 180 px, plus 640 × 200 px for phones (recommended)', ratio: '728:90 and 320:100', shows: '728 × 90 on computers; on phones the 320 × 100 phone banner (without it, the wide banner is shown very small)' },
  },
  {
    key: 'feed_banner',
    name: 'Lower banner',
    where: 'Under the news on the homepage and the Nigeria, Africa and World pages, after readers scroll through the stories',
    devices: 'Phones and computers',
    image: { design: '1456 × 180 px, plus 640 × 200 px for phones (recommended)', ratio: '728:90 and 320:100', shows: '728 × 90 on computers; on phones the 320 × 100 phone banner (the same images as the header banner)' },
  },
  {
    key: 'home_side',
    name: 'Top side banner',
    where: 'At the top of the homepage and the Nigeria, Africa and World pages: beside the featured stories on computers, just under them on phones',
    devices: 'Phones and computers',
    image: { design: '600 × 750 px', ratio: '4:5', shows: 'about 320 × 400 on computers and full phone width (up to 360 × 450) on phones, never cropped' },
  },
  {
    key: 'story_inline',
    name: 'Inside stories',
    where: 'Inside the story text, after the opening paragraphs',
    devices: 'Phones and computers',
    image: { design: '600 px wide, 500 to 750 px tall', ratio: '6:5 to 4:5', shows: '300 px wide in its own shape, centred in the story, never cropped' },
  },
  {
    key: 'grid_card',
    name: 'Sponsored card in the news grid',
    where: 'Among the story cards on the homepage and section pages',
    devices: 'Phones and computers',
    image: { design: '1200 × 675 px', ratio: '16:9', shows: 'about 340 × 190 on computers, full width on phones; other shapes are shown whole, never cropped' },
  },
  {
    key: 'story_end',
    name: 'End of story',
    where: 'After each story, before "Read next"',
    devices: 'Phones and computers',
    image: { design: '600 px wide, 500 to 750 px tall', ratio: '6:5 to 4:5', shows: '300 px wide in its own shape, centred in the story, never cropped' },
  },
  {
    key: 'rail',
    name: 'Sticky side column',
    where: 'Side columns that stay in view while readers scroll: homepage, section pages and both sides of every story',
    devices: 'Computers and large tablets only (not shown on phones)',
    image: { design: '600 × 1200 px (300 × 600 skyscraper) or 600 × 750 px', ratio: '1:2 or 4:5', shows: '300 px wide in its own shape (up to 300 × 600), never cropped' },
  },
  {
    key: 'any',
    name: 'Let Voxpolis choose',
    where: 'Rotates across free spaces on the site',
    devices: 'Phones and computers',
    image: { design: '600 × 750 px', ratio: '4:5', shows: 'in its own shape in each space, never cropped' },
  },
];

/** Plain-words image advice for a space. */
export function imageAdvice(p: string) {
  const x = PLACEMENTS.find((y) => y.key === p)?.image;
  return x ? `Image: ${x.design} (${x.ratio}), JPG or PNG under 300 KB. Only the image is shown, so put your message, logo and call to action on it. Shows at ${x.shows}.` : '';
}

export const SECTIONS: { key: Section; name: string }[] = [
  { key: 'ALL', name: 'Whole site' },
  { key: 'NG', name: 'Nigeria' },
  { key: 'AFRICA', name: 'Africa' },
  { key: 'WORLD', name: 'World' },
];

export function placementName(p: string) {
  return PLACEMENTS.find((x) => x.key === p)?.name || p;
}
export function sectionName(s: string) {
  return SECTIONS.find((x) => x.key === s)?.name || s;
}

export function daysBetween(start: string, end: string): number {
  const a = new Date(`${start}T00:00:00Z`).getTime();
  const b = new Date(`${end}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((b - a) / 86400_000) + 1);
}

export interface Quote {
  days: number;
  daily: number;
  subtotal: number;
  discountPct: number;
  total: number;
  belowMinimum: boolean;
}

/** Price = daily rate × days × section factor × (shared factor if shared) − duration discount. Rounded to ₦100. */
export function quote(s: AdSettings, placement: Placement, section: Section, share: Share, days: number): Quote {
  const daily = (s.daily[placement] || 0) * (s.section_factor[section] ?? 1) * (share === 'shared' ? s.shared_factor : 1);
  const subtotal = daily * days;
  const discountPct = [...s.discounts].sort((a, b) => b.min_days - a.min_days).find((d) => days >= d.min_days)?.pct || 0;
  const total = Math.round((subtotal * (1 - discountPct / 100)) / 100) * 100;
  return { days, daily: Math.round(daily), subtotal: Math.round(subtotal), discountPct, total, belowMinimum: days < s.min_days };
}

/** Rough dollar guide for foreign advertisers, e.g. "≈ $85". Empty when no rate is set. */
export function usdGuide(nairaAmount: number, rate: number) {
  if (!(rate > 0) || !(nairaAmount > 0)) return '';
  return `≈ $${Math.max(1, Math.round(nairaAmount / rate)).toLocaleString('en-US')}`;
}

export function naira(n: number) {
  return `₦${Math.round(n).toLocaleString('en-NG')}`;
}

/** The image shapes used across the site. Several spaces share one shape, so a multi-space booking needs few images. */
export type ImageGroup = 'banner' | 'phone_banner' | 'wide' | 'tall' | 'side';
export const IMAGE_GROUPS: Record<ImageGroup, { name: string; size: string }> = {
  banner: { name: 'Banner', size: '1456 × 180 px' },
  phone_banner: { name: 'Phone banner', size: '640 × 200 px (320 × 100)' },
  wide: { name: 'Wide card', size: '1200 × 675 px (16:9)' },
  tall: { name: 'Tall', size: '600 × 750 px (4:5)' },
  side: { name: 'Side skyscraper', size: '600 × 1200 px (300 × 600)' },
};
/** Which image a space uses. The side columns use the skyscraper when there is one, otherwise the tall image. */
export function imageGroupFor(p: Placement, hasSkyscraper: boolean): ImageGroup {
  if (isBanner(p)) return 'banner';
  if (p === 'grid_card') return 'wide';
  if (p === 'rail') return hasSkyscraper ? 'side' : 'tall';
  return 'tall';
}
/** The distinct image shapes a set of spaces needs. */
export function imageGroupsNeeded(spaces: Placement[], skyscraper: boolean): ImageGroup[] {
  const order: ImageGroup[] = ['banner', 'wide', 'tall', 'side'];
  const set = new Set(spaces.map((p) => imageGroupFor(p, skyscraper)));
  return order.filter((g) => set.has(g));
}

export interface OrderQuote {
  lines: { placement: Placement; quote: Quote; price: number }[];
  bundlePct: number;
  spacesTotal: number;
  designFee: number;
  total: number;
}

/** Price of a booking for one or more spaces (same audience, sharing and dates), plus design if asked for. */
export function quoteOrder(s: AdSettings, spaces: Placement[], section: Section, share: Share, days: number, design: { on: boolean; sizes: number }): OrderQuote {
  const unique = Array.from(new Set(spaces));
  const bundlePct = unique.length >= (s.bundle_min || 3) ? s.bundle_pct || 0 : 0;
  const lines = unique.map((placement) => {
    const q = quote(s, placement, section, share, days);
    return { placement, quote: q, price: Math.round((q.total * (1 - bundlePct / 100)) / 100) * 100 };
  });
  const spacesTotal = lines.reduce((a, l) => a + l.price, 0);
  const designFee = design.on && design.sizes > 0 ? (s.design_fee || 0) + (s.design_extra_fee || 0) * (design.sizes - 1) : 0;
  return { lines, bundlePct, spacesTotal, designFee, total: spacesTotal + designFee };
}
