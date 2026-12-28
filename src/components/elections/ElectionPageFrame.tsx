import { AdvertiseCard } from '@/components/ads/AdvertiseCard';
import type { ReactNode } from 'react';
import AdSpace, { HeaderAd } from '@/components/ads/AdSpace';
import MostRead from '@/components/article/MostRead';
import { getMostRead } from '@/lib/articles';

/**
 * Layout for the elections pages (tracker, country pages, results), the same as story pages:
 * - Header: header banner under the menu (booked 728 × 90 banner → AdSense → nothing)
 * - Right column (screens 1024px+): main side ad, stays in view (booked side ad, 1st choice → AdSense 300 × 250)
 * - Left column (1280px+, or 1440px+ on results pages that need room for tables): Most read, then a second
 *   side ad that stays in view (booked side ad, 2nd choice, never the same as the right → AdSense 300 × 250)
 * Each column keeps its width so the page does not jump when an ad loads.
 */
export default async function ElectionPageFrame({
  section = 'ALL',
  wide = false,
  children,
}: {
  section?: string;
  wide?: boolean; // results pages: wider centre column, left column only from 1440px
  children?: ReactNode;
}) {
  const mostRead = await getMostRead(5);
  return (
    <>
      <HeaderAd section={section} />
      <div className="relative flex justify-center gap-8 w-full max-w-[1500px] mx-auto px-4 sm:px-6">
        <aside className={`hidden ${wide ? 'min-[1440px]:block' : 'xl:block'} shrink-0 w-[300px] pt-8`} aria-label="Most read and sponsored">
          <MostRead items={mostRead} />
          <div className="sticky top-20 mt-6">
            <AdSpace placement="rail" pos={2} section={section} adsense="sidebar" fallback={<AdvertiseCard />} />
          </div>
        </aside>

        <main className={`flex-1 min-w-0 ${wide ? 'max-w-4xl' : 'max-w-3xl'} py-8`}>{children}</main>

        <aside className="hidden lg:block shrink-0 w-[300px] pt-8" aria-label="Sponsored">
          <div className="sticky top-20">
            <AdSpace placement="rail" section={section} adsense="sidebar" fallback={<AdvertiseCard />} />
          </div>
        </aside>
      </div>
    </>
  );
}

/** Ad inside the page content (booked in-story ad → AdSense in-article → nothing). */
export function InContentAd({ section = 'ALL' }: { section?: string }) {
  return (
    <div className="my-8">
      <AdSpace placement="story_inline" section={section} adsense="mid_article" look="inline" />
    </div>
  );
}

/** Ad at the end of the page content (booked end-of-story ad → AdSense → nothing). */
export function EndAd({ section = 'ALL' }: { section?: string }) {
  return (
    <div className="mt-10">
      <AdSpace placement="story_end" section={section} adsense="below_sources" look="inline" />
    </div>
  );
}
