/**
 * Native ads: spaces, rate card and the price formula. Used by the Advertise page calculator,
 * the booking form and the admin ads manager, so the price is always calculated the same way.
 */

export type Placement = 'any' | 'rail' | 'grid_card' | 'story_inline' | 'story_end';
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
}

export const DEFAULT_AD_SETTINGS: AdSettings = {
  currency: 'NGN',
  daily: { rail: 3000, grid_card: 5000, story_inline: 6000, story_end: 4000, any: 2500 },
  section_factor: { ALL: 1, NG: 0.8, AFRICA: 0.5, WORLD: 0.5 },
  shared_factor: 0.4,
  discounts: [
    { min_days: 30, pct: 15 },
    { min_days: 90, pct: 25 },
  ],
  min_days: 30,
  max_shared: 3,
  booking_open: true,
};

export const PLACEMENTS: { key: Placement; name: string; where: string; devices: string }[] = [
  { key: 'story_inline', name: 'Inside stories', where: 'Inside the story text, after the opening paragraphs', devices: 'Phones and computers' },
  { key: 'grid_card', name: 'Sponsored card in the news grid', where: 'Among the story cards on the homepage and section pages', devices: 'Phones and computers' },
  { key: 'story_end', name: 'End of story', where: 'After each story, before "Read next"', devices: 'Phones and computers' },
  { key: 'rail', name: 'Sticky side column', where: 'Side column that stays in view while readers scroll', devices: 'Computers and large tablets' },
  { key: 'any', name: 'Let Voxpolis choose', where: 'Rotates across free spaces on the site', devices: 'Phones and computers' },
];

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

export function naira(n: number) {
  return `₦${Math.round(n).toLocaleString('en-NG')}`;
}
