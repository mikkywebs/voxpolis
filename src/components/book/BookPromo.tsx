import Link from 'next/link';
import { BOOK } from '@/lib/book/constants';
import BookPrice from './BookPrice';

/**
 * Voxpolis's own promo for the book: a 300 × 250 box inside stories, and a compact card for side columns.
 * Labelled "From Voxpolis" (not "Advertisement") and placed away from ad units.
 */
export default function BookPromo({ ngn, usd = null, variant = 'box' }: { ngn?: string; usd?: string | null; variant?: 'box' | 'rail' }) {
  if (variant === 'rail')
    return (
      <Link href={BOOK.slug} className="group block rounded-2xl bg-[#0f1e3d] text-white p-4 ring-1 ring-white/10 shadow-md font-sans">
        <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#c99a2e]">New from Voxpolis</span>
        <span className="mt-2 flex gap-3 items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BOOK.coverSmall} alt="" width={64} height={90} className="w-16 h-auto rounded shadow-lg shrink-0" loading="lazy" />
          <span>
            <span className="block font-black leading-tight">Who is buying Africa&rsquo;s future?</span>
            <span className="block mt-1 text-xs text-white/75">The US, China and the race for Africa&rsquo;s minerals. 43-page guide.</span>
          </span>
        </span>
        <span className="mt-3 flex items-center justify-between rounded-lg bg-red-600 group-hover:bg-red-700 px-3 py-2 text-sm font-black">
          Read the free sample <span aria-hidden="true">→</span>
        </span>
      </Link>
    );

  return (
    <aside aria-label="From Voxpolis" className="not-prose my-8 flex justify-center font-sans">
      <div className="w-[300px] h-[250px] relative overflow-hidden rounded-xl bg-gradient-to-br from-[#0f1e3d] via-[#13274f] to-[#07101f] text-white shadow-lg ring-1 ring-black/10">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent vx-shine" />
        <Link href={BOOK.slug} className="absolute inset-0 p-4 flex flex-col">
          <span className="text-[9.5px] font-black uppercase tracking-[0.2em] text-[#c99a2e]">From Voxpolis · New guide</span>
          <span className="mt-2 flex gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={BOOK.coverSmall} alt="The New Scramble for Africa cover" width={78} height={110} className="w-[78px] h-auto rounded shadow-xl rotate-[-3deg] shrink-0" loading="lazy" />
            <span className="min-w-0">
              <span className="block text-[19px] font-black leading-[1.1]">
                Who is buying Africa&rsquo;s <span className="text-[#c99a2e]">future?</span>
              </span>
              <span className="block mt-1.5 text-[12px] leading-snug text-white/80">Cobalt, lithium, rare earths and the US&ndash;China race. 20 country profiles.</span>
            </span>
          </span>
          <span className="mt-auto flex items-center gap-2">
            <span className="flex-1 rounded-lg bg-white/15 px-2 py-2 text-center text-[12px] font-black">Free sample</span>
            <span className="flex-1 rounded-lg bg-red-600 px-2 py-2 text-center text-[12px] font-black">{ngn ? <>Get it · <BookPrice ngn={ngn} usd={usd} /></> : 'Get the guide'}</span>
          </span>
        </Link>
      </div>
    </aside>
  );
}
