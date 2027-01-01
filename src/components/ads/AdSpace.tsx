'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AdSlot, { adProviderReady } from '@/components/article/AdSlot';
import { adsAllowedHere } from '@/components/ads/AdScripts';

/**
 * One ad space with one owner at a time:
 *   1. an advertiser who booked this space (native ad, labelled "Sponsored"),
 *   2. otherwise AdSense (or Monetag) if switched on and this space allows it,
 *   3. otherwise Voxpolis's own "Advertise with us" ad, where a `fallback` is given,
 *   4. otherwise nothing at all: no empty box.
 */

type Placement = 'header' | 'feed_banner' | 'home_side' | 'rail' | 'grid_card' | 'story_inline' | 'story_end';
type AdsenseLocation = 'sidebar' | 'leaderboard' | 'below_dek' | 'mid_article' | 'below_sources' | 'skyscraper_left' | 'skyscraper_right';

interface PublicAd {
  id: string;
  advertiser: string;
  headline: string;
  text: string;
  cta: string;
  url: string;
  image: string | null;
  mobileImage?: string | null; // header banners: taller phone version
  political: string | null;
}

function send(id: string, kind: 'view' | 'click') {
  const body = JSON.stringify({ id, kind });
  try {
    if (navigator.sendBeacon) navigator.sendBeacon('/api/ads/event', new Blob([body], { type: 'application/json' }));
    else fetch('/api/ads/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true });
  } catch {}
}


/** Small "Sponsored ⓘ" tag on an image ad. The ⓘ opens a panel: who runs the ad, advertise with us, contact. */
function AdInfoTag({ ad }: { ad: PublicAd }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  return (
    <div ref={box} className="absolute top-1.5 right-1.5 z-10 font-sans">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="About this ad"
        className="flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full bg-white/90 dark:bg-neutral-900/90 text-[10px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200 shadow-sm hover:bg-white"
      >
        Sponsored
        <svg aria-hidden="true" viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
          <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm0 3.2a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8ZM9.2 11.8H6.8v-1h.7V8.2h-.7v-1h1.7v3.6h.7v1Z" />
        </svg>
      </button>
      {open && (
        <div role="dialog" aria-label="About this ad" className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white dark:bg-neutral-900 border border-gray-200 dark:border-neutral-700 shadow-xl p-3 text-left text-[13px] leading-snug text-gray-700 dark:text-gray-200">
          <p className="font-extrabold text-gray-900 dark:text-white">Ad on Voxpolis</p>
          <p className="mt-1">
            From <strong>{ad.advertiser}</strong>. Shown by Voxpolis; it is not based on your personal data.
          </p>
          <div className="mt-2.5 flex flex-col gap-1.5">
            <Link href="/advertise" className="font-bold text-blue-700 dark:text-blue-400 hover:underline">
              Advertise with us →
            </Link>
            <Link href="/contact" className="font-bold text-blue-700 dark:text-blue-400 hover:underline">
              Contact us →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export function NativeAdCard({ ad, look, preview = false }: { ad: PublicAd; look: 'card' | 'inline' | 'rail' | 'banner'; preview?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  // Count a view once at least half of the ad has been on screen for a second.
  useEffect(() => {
    const el = ref.current;
    if (preview || !el || typeof IntersectionObserver === 'undefined') return; // admin previews are not counted
    let timer: any;
    let done = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (done) return;
        if (e.isIntersecting) timer = setTimeout(() => ((done = true), send(ad.id, 'view'), io.disconnect()), 1000);
        else clearTimeout(timer);
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => (clearTimeout(timer), io.disconnect());
  }, [ad.id, preview]);

  const label = ad.political ? `Paid political advertisement · ${ad.political}` : `Sponsored · ${ad.advertiser}`;
  const link = { href: ad.url || undefined, target: '_blank', rel: 'sponsored noopener', onClick: () => !preview && send(ad.id, 'click') };

  // Image ads: only the picture, with a "Sponsored ⓘ" tag. Text is shown only when there is no image.
  if (ad.image) {
    // Keep the image's own shape (never crop the advertiser's design). Only very tall images are limited, and then shown whole.
    const shape =
      look === 'banner'
        ? `w-full mx-auto ${ad.mobileImage ? 'max-w-[400px] sm:max-w-[728px]' : 'max-w-[728px]'}`
        : look === 'card'
          ? 'w-full h-full min-h-[180px] flex items-center justify-center'
          : look === 'inline'
            ? 'not-prose w-full max-w-[300px] mx-auto my-2' // inside and at the end of stories: 300 wide
            : 'w-full'; // side column: 300 wide
    const img =
      look === 'banner'
        ? 'block w-full h-auto max-h-[250px] object-contain mx-auto'
        : look === 'card'
          ? 'block w-full h-full object-contain'
          : 'block w-full h-auto max-h-[600px] object-contain';
    return (
      <aside ref={ref} aria-label="Advertisement" className={`relative font-sans rounded-xl overflow-hidden bg-gray-100 dark:bg-neutral-800 ${shape}`}>
        <a {...link} className="block w-full h-full" title={ad.headline}>
          {look === 'banner' && ad.mobileImage ? (
            // Phones get the taller phone banner (320 × 100), so it is readable; computers get the wide one.
            <picture>
              <source media="(max-width: 639px)" srcSet={ad.mobileImage} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ad.image} alt={ad.headline} className={img} loading="eager" />
            </picture>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ad.image} alt={ad.headline} className={img} loading={look === 'banner' ? 'eager' : 'lazy'} />
          )}
        </a>
        <AdInfoTag ad={ad} />
        {ad.political && (
          // The law and our rules: a political ad always shows who paid for it.
          <p className="absolute left-0 right-0 bottom-0 px-2 py-1 bg-black/70 text-white text-[10px] font-bold leading-tight truncate">
            Paid political advertisement · {ad.political}
          </p>
        )}
      </aside>
    );
  }

  // Header banner without an image: a text strip.
  if (look === 'banner') {
    return (
      <aside ref={ref} aria-label="Advertisement" className="font-sans w-full max-w-[728px] mx-auto">
        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1 text-center">{label}</p>
        <a {...link} className="group block rounded-lg overflow-hidden border border-gray-200 dark:border-gray-800 bg-white dark:bg-neutral-900">
          {ad.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ad.image} alt={ad.headline} className="block w-full aspect-[728/90] object-cover" />
          ) : (
            <span className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0">
                <span className="block font-extrabold text-[15px] text-gray-900 dark:text-white truncate group-hover:underline">{ad.headline}</span>
                {ad.text && <span className="hidden sm:block text-[13px] text-gray-600 dark:text-gray-300 truncate">{ad.text}</span>}
              </span>
              <span className="shrink-0 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[13px] font-bold">{ad.cta}</span>
            </span>
          )}
        </a>
      </aside>
    );
  }

  if (look === 'inline') {
    return (
      <aside ref={ref} aria-label="Advertisement" className="not-prose font-sans my-2 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-3 sm:p-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-800 dark:text-amber-300 mb-2">{label}</p>
        <a {...link} className="group flex gap-3 sm:gap-4 items-center">
          {ad.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ad.image} alt="" className="w-28 h-[84px] sm:w-40 sm:h-[120px] rounded-lg object-cover shrink-0" loading="lazy" />
          )}
          <span className="min-w-0">
            <span className="block font-bold text-[16px] sm:text-[17px] leading-snug text-gray-900 dark:text-white group-hover:underline">{ad.headline}</span>
            {ad.text && <span className="block text-[14px] text-gray-600 dark:text-gray-300 mt-1 line-clamp-2">{ad.text}</span>}
            <span className="inline-block mt-2 text-[13px] font-bold text-blue-700 dark:text-blue-400">{ad.cta} ↗</span>
          </span>
        </a>
      </aside>
    );
  }

  // 'card' (news grid / end of story) and 'rail' (side column): same shape as a story card, clearly labelled.
  return (
    <aside
      ref={ref}
      aria-label="Advertisement"
      className={`font-sans rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-neutral-900 overflow-hidden flex flex-col ${look === 'rail' ? '' : 'h-full'}`}
    >
      <a {...link} className="group flex flex-col h-full">
        {ad.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ad.image} alt="" className={`w-full object-cover ${look === 'rail' ? 'aspect-[6/5]' : 'aspect-[16/9]'}`} loading="lazy" />
        )}
        <span className="p-4 flex flex-col gap-1.5 flex-1">
          <span className="text-[10px] font-bold uppercase tracking-widest text-amber-800 dark:text-amber-300">{label}</span>
          <span className="font-extrabold text-[15px] leading-snug text-gray-900 dark:text-white group-hover:underline">{ad.headline}</span>
          {ad.text && <span className="text-[13px] text-gray-600 dark:text-gray-300 line-clamp-3">{ad.text}</span>}
          <span className="mt-auto pt-2 text-[13px] font-bold text-blue-700 dark:text-blue-400">{ad.cta} ↗</span>
        </span>
      </a>
    </aside>
  );
}

/** Fetches the booked ad for a space (or null). Shared by AdSpace and the news grid. */
// One rotation order per page view, shared by every ad space on the page (so pos 1 and pos 2 differ).
let pageSeed = Math.floor(Math.random() * 10);
let seedPath = '';
function seedFor(pathname: string) {
  if (pathname !== seedPath) {
    seedPath = pathname;
    pageSeed = Math.floor(Math.random() * 10);
  }
  return pageSeed;
}

export function useBookedAd(placement: Placement, section: string, allowed = true, pos: 1 | 2 = 1) {
  const pathname = usePathname() || '';
  const [state, setState] = useState<{ ready: boolean; ad: PublicAd | null; ok: boolean; house: boolean }>({ ready: false, ad: null, ok: false, house: false });
  useEffect(() => {
    const ok = allowed && adsAllowedHere(pathname);
    if (!ok) return setState({ ready: true, ad: null, ok: false, house: false });
    let alive = true;
    fetch(`/api/ads/serve?placement=${placement}&section=${encodeURIComponent(section || 'ALL')}${pos === 2 ? '&pos=2' : ''}&seed=${seedFor(pathname)}`)
      .then((r) => (r.ok ? r.json() : { ad: null }))
      .then((d) => alive && setState({ ready: true, ad: d.ad || null, ok: true, house: !!d.house }))
      .catch(() => alive && setState({ ready: true, ad: null, ok: true, house: false }));
    return () => {
      alive = false;
    };
  }, [placement, section, allowed, pathname, pos]);
  return state;
}

export default function AdSpace({
  placement,
  section = 'ALL',
  adsense,
  isAllowed = true,
  look,
  pos = 1,
  wrapClassName,
  fallback,
}: {
  placement: Placement;
  section?: string;
  adsense?: AdsenseLocation; // AdSense space to use when nothing is booked; leave out for "booked ads only"
  isAllowed?: boolean;
  look?: 'card' | 'inline' | 'rail' | 'banner';
  pos?: 1 | 2; // 2 = a second space of the same kind on the page (shows a different ad, or nothing)
  wrapClassName?: string; // applied only when something shows, so an empty space takes no room
  fallback?: JSX.Element; // our own house ad, shown only when nothing is booked and AdSense is off
}) {
  const { ready, ad, ok, house } = useBookedAd(placement, section, isAllowed, pos);
  if (!ready || !ok) return null;
  const wrap = (el: JSX.Element) => (wrapClassName ? <div className={wrapClassName}>{el}</div> : el);
  if (ad) return wrap(<NativeAdCard ad={ad} look={look || (placement === 'story_inline' ? 'inline' : placement === 'rail' || placement === 'home_side' ? 'rail' : placement === 'header' || placement === 'feed_banner' ? 'banner' : 'card')} />);
  // Our own "Advertise with us" ad takes its turn in the rotation while this space has free seats.
  if (house && fallback) return wrap(fallback);
  if (adsense && adProviderReady(adsense)) return wrap(<AdSlot slotLocation={adsense} isAllowed={isAllowed} />);
  return fallback ? wrap(fallback) : null;
}

/** Banner under the site header: a booked header ad, otherwise AdSense, otherwise nothing (takes no room). */
export function HeaderAd({
  section = 'ALL',
  isAllowed = true,
  wrapClassName = 'w-full max-w-[1500px] mx-auto px-4 sm:px-6 pt-4',
  fallback,
}: {
  section?: string;
  isAllowed?: boolean;
  wrapClassName?: string;
  fallback?: JSX.Element;
}) {
  return (
    <AdSpace placement="header" section={section} adsense="leaderboard" isAllowed={isAllowed} look="banner" wrapClassName={wrapClassName} fallback={fallback} />
  );
}
