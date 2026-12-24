'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import AdSlot, { adProviderReady } from '@/components/article/AdSlot';
import { adsAllowedHere } from '@/components/ads/AdScripts';

/**
 * One ad space with one owner at a time:
 *   1. an advertiser who booked this space (native ad, labelled "Sponsored"),
 *   2. otherwise AdSense (or Monetag) if switched on and this space allows it,
 *   3. otherwise nothing at all: no empty box, no "your ad here".
 */

type Placement = 'header' | 'rail' | 'grid_card' | 'story_inline' | 'story_end';
type AdsenseLocation = 'sidebar' | 'leaderboard' | 'below_dek' | 'mid_article' | 'below_sources' | 'skyscraper_left' | 'skyscraper_right';

interface PublicAd {
  id: string;
  advertiser: string;
  headline: string;
  text: string;
  cta: string;
  url: string;
  image: string | null;
  political: string | null;
}

function send(id: string, kind: 'view' | 'click') {
  const body = JSON.stringify({ id, kind });
  try {
    if (navigator.sendBeacon) navigator.sendBeacon('/api/ads/event', new Blob([body], { type: 'application/json' }));
    else fetch('/api/ads/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true });
  } catch {}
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
  const link = { href: ad.url, target: '_blank', rel: 'sponsored noopener', onClick: () => !preview && send(ad.id, 'click') };

  // Header banner: 728 × 90 image (designed at 1456 × 180); a text strip if there is no image.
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
export function useBookedAd(placement: Placement, section: string, allowed = true, pos: 1 | 2 = 1) {
  const pathname = usePathname() || '';
  const [state, setState] = useState<{ ready: boolean; ad: PublicAd | null; ok: boolean }>({ ready: false, ad: null, ok: false });
  useEffect(() => {
    const ok = allowed && adsAllowedHere(pathname);
    if (!ok) return setState({ ready: true, ad: null, ok: false });
    let alive = true;
    fetch(`/api/ads/serve?placement=${placement}&section=${encodeURIComponent(section || 'ALL')}${pos === 2 ? '&pos=2' : ''}`)
      .then((r) => (r.ok ? r.json() : { ad: null }))
      .then((d) => alive && setState({ ready: true, ad: d.ad || null, ok: true }))
      .catch(() => alive && setState({ ready: true, ad: null, ok: true }));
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
}: {
  placement: Placement;
  section?: string;
  adsense?: AdsenseLocation; // AdSense space to use when nothing is booked; leave out for "booked ads only"
  isAllowed?: boolean;
  look?: 'card' | 'inline' | 'rail' | 'banner';
  pos?: 1 | 2; // 2 = a second space of the same kind on the page (shows a different ad, or nothing)
  wrapClassName?: string; // applied only when something shows, so an empty space takes no room
}) {
  const { ready, ad, ok } = useBookedAd(placement, section, isAllowed, pos);
  if (!ready || !ok) return null;
  const wrap = (el: JSX.Element) => (wrapClassName ? <div className={wrapClassName}>{el}</div> : el);
  if (ad) return wrap(<NativeAdCard ad={ad} look={look || (placement === 'story_inline' ? 'inline' : placement === 'rail' ? 'rail' : placement === 'header' ? 'banner' : 'card')} />);
  return adsense && adProviderReady(adsense) ? wrap(<AdSlot slotLocation={adsense} isAllowed={isAllowed} />) : null;
}

/** Banner under the site header: a booked header ad, otherwise AdSense, otherwise nothing (takes no room). */
export function HeaderAd({ section = 'ALL', isAllowed = true }: { section?: string; isAllowed?: boolean }) {
  return (
    <AdSpace
      placement="header"
      section={section}
      adsense="leaderboard"
      isAllowed={isAllowed}
      look="banner"
      wrapClassName="w-full max-w-[1500px] mx-auto px-4 sm:px-6 pt-4"
    />
  );
}
