import Link from 'next/link';
import { BOOK } from '@/lib/book/constants';

/**
 * A slim "Go deeper" card placed inside mineral stories, after an early section.
 * Voxpolis's own promotion, labelled as such, and never placed next to an ad.
 */
export default function BookInline() {
  return (
    <aside aria-label="From Voxpolis: The New Scramble for Africa" className="not-prose font-sans my-2 overflow-hidden rounded-2xl border border-[#c99a2e]/40 bg-[#0f1e3d] text-white shadow-md">
      <div className="flex gap-4 p-4 sm:p-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={BOOK.coverSmall} alt="" width={72} height={102} loading="lazy" className="hidden min-[400px]:block w-[72px] h-auto self-start rounded shadow-lg ring-1 ring-[#c99a2e]/60 rotate-[-3deg] shrink-0" />
        <div className="min-w-0">
          <span className="block text-[10.5px] font-black uppercase tracking-[0.2em] text-[#c99a2e]">Go deeper · From Voxpolis</span>
          <span className="mt-1.5 block text-[18px] sm:text-[20px] font-black leading-snug">
            Who really controls Africa&rsquo;s minerals, and who profits?
          </span>
          <span className="mt-1.5 block text-[14px] sm:text-[15px] leading-snug text-white/80">
            {BOOK.pages} pages of history, leaders&rsquo; records, country data and charts, with {BOOK.sources} sources.
          </span>
          <span className="mt-3 flex flex-wrap gap-2">
            <Link href={`${BOOK.slug}/read`} className="rounded-lg bg-white/15 px-3.5 py-2 text-[14px] font-black hover:bg-white/25">
              Read free chapters
            </Link>
            <Link href={BOOK.slug} className="rounded-lg bg-red-600 px-3.5 py-2 text-[14px] font-black hover:bg-red-700">
              Get the full report &rarr;
            </Link>
          </span>
        </div>
      </div>
    </aside>
  );
}
