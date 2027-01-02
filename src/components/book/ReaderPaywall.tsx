'use client';

import { useEffect, useRef, useState } from 'react';
import BuyBox from './BuyBox';
import { priceLabel, useBookPrice } from './useBookPrice';

type P = { open: boolean; ngn: string; usd: string | null; pages: number };

/** Bold reminder placed between sections. Only the first one (showPrice) names the price. */
export function Reminder({ p, hook, text, cta, showPrice = false }: { p: P; hook: string; text: string; cta: string; showPrice?: boolean }) {
  const price = priceLabel(useBookPrice(p));
  return (
    <aside className="not-prose my-10 rounded-2xl bg-[#0f1e3d] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 font-sans shadow-lg vx-reveal">
      <div className="flex-1">
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[#c99a2e]">{hook}</p>
        <p className="mt-1 text-lg sm:text-xl font-black leading-snug">
          {text}
          {showPrice && <span className="text-[#c99a2e]"> Get the full research for {price}.</span>}
        </p>
      </div>
      <a href="#get-the-book" className="shrink-0 rounded-xl bg-red-600 hover:bg-red-700 px-5 py-3 text-center text-base font-black">
        {cta} →
      </a>
    </aside>
  );
}

/** Animates the report's stat cards, boxes and charts as they scroll into view. */
export function BookAnimator() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.vx-book .stat, .vx-book figure, .vx-book .box, .vx-reveal'));
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach((e) => e.classList.add('vx-in'));
      return;
    }
    document.documentElement.classList.add('vx-anim');
    const io = new IntersectionObserver(
      (list) =>
        list.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('vx-in');
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.2 },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return null;
}

/** Sticky bar that appears once the reader scrolls, plus a pop-up with the buy box when they reach the end of the free chapters. */
export function ReaderPaywall({ p }: { p: P }) {
  const price = priceLabel(useBookPrice(p));
  const [bar, setBar] = useState(false);
  const [modal, setModal] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setBar(window.scrollY > 500);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const el = end.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        let shown = false;
        try {
          shown = sessionStorage.getItem('vx-book-modal') === '1';
          sessionStorage.setItem('vx-book-modal', '1');
        } catch {}
        if (!shown) setModal(true);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setModal(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal]);

  return (
    <>
      {/* The end of the free chapters */}
      <div ref={end} id="get-the-book" className="scroll-mt-20 not-prose font-sans">
        <div className="relative rounded-2xl overflow-hidden ring-1 ring-gray-200 dark:ring-gray-800">
          <div className="p-6 sm:p-8 bg-white dark:bg-gray-900 select-none">
            <p className="text-xs font-black uppercase tracking-[0.2em] text-red-600">Chapter 3</p>
            <p className="text-2xl sm:text-3xl font-black text-[#0f1e3d] dark:text-white">Ten minerals explained</p>
            <p className="mt-3 text-gray-600 dark:text-gray-400 blur-[3px]" aria-hidden="true">
              Each mineral has its own market, its own buyers and its own politics. This chapter gives a short, practical profile of the ten that matter most in Africa&rsquo;s new scramble, starting with cobalt, where the DR Congo&rsquo;s decisions move the whole market.
            </p>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white dark:from-gray-900 to-transparent" />
        </div>

        <section className="mt-6 grid md:grid-cols-[1fr_340px] gap-6 items-start">
          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-black text-[#0f1e3d] dark:text-white">Keep reading: get the full research for {price}</h2>
            <p className="text-gray-700 dark:text-gray-300">
              <strong>The full {p.pages}-page PDF continues with:</strong>
            </p>
            <ul className="space-y-1.5 text-gray-800 dark:text-gray-200">
              {[
                'Ten minerals explained: cobalt, copper, lithium, graphite, rare earths and more',
                '150 years of history: Berlin 1884, nationalisation, the debt years, China’s arrival',
                'Leader-by-leader records, from Mobutu and Kaunda to Tinubu, Mahama and the Sahel juntas',
                '20 country profiles, each with what to watch in 2027',
                'What China, the US, the EU and the Gulf offer, and what they want',
                'Export bans, state stakes and local processing: what works and what fails',
                'Follow the money: royalties, taxes and where value leaks',
                'Lobito, TAZARA and Simandou: the fight over routes to the sea',
                'Four scenarios to 2030 and a ten-question deal checklist',
                '2027 watch calendar, companies to know, glossary and 87 sources',
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <span aria-hidden="true" className="text-red-600 font-black">✓</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <BuyBox id="buy" open={p.open} ngn={p.ngn} usd={p.usd} pages={p.pages} />
        </section>
      </div>

      {/* Sticky reminder */}
      <div className={`fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 ${bar && !modal ? 'translate-y-0' : 'translate-y-full'}`}>
        <div className="mx-auto max-w-3xl m-2 sm:mb-4 rounded-2xl bg-[#0f1e3d] text-white shadow-2xl ring-1 ring-white/10 px-4 py-3 flex items-center gap-3 font-sans">
          <p className="flex-1 text-sm sm:text-base leading-tight">
            <strong className="font-black">Enjoying it? The full report has {p.pages} pages.</strong>
            <span className="hidden sm:inline text-white/75"> · 20 countries · instant PDF</span>
          </p>
          <button onClick={() => setModal(true)} className="shrink-0 rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2.5 text-sm sm:text-base font-black">
            Keep reading
          </button>
        </div>
      </div>

      {/* Pop-up */}
      {modal && (
        <div role="dialog" aria-modal="true" aria-label="Get the full guide" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-3 font-sans" onClick={() => setModal(false)}>
          <div className="w-full max-w-md rounded-3xl bg-gray-50 dark:bg-gray-950 p-4 sm:p-5 shadow-2xl max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-red-600">Want to keep reading?</p>
                <p className="text-xl font-black leading-snug text-[#0f1e3d] dark:text-white">Get the full research for {price}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  <strong>{p.pages}-page PDF</strong>, instant download, leaders' records, 20 country profiles and 87 sources.
                </p>
              </div>
              <button onClick={() => setModal(false)} aria-label="Close" className="shrink-0 rounded-full w-9 h-9 bg-gray-200 dark:bg-gray-800 text-lg font-black">
                ×
              </button>
            </div>
            <BuyBox id="buy-modal" compact open={p.open} ngn={p.ngn} usd={p.usd} pages={p.pages} />
          </div>
        </div>
      )}
    </>
  );
}
