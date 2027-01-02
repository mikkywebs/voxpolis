'use client';

import { useEffect, useRef, useState } from 'react';

/** Runs once when the element scrolls into view. Respects "reduce motion". */
function useSeen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setSeen(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, seen };
}

/** Fades and lifts its content in when scrolled into view. */
export function Reveal({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const { ref, seen } = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={`transition-all duration-700 ease-out ${seen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'} ${className}`}>
      {children}
    </div>
  );
}

/** A number that counts up from 0 when it comes into view, e.g. value 73 suffix "%". */
export function CountUp({ value, prefix = '', suffix = '', decimals = 0, className = '' }: { value: number; prefix?: string; suffix?: string; decimals?: number; className?: string }) {
  const { ref, seen } = useSeen<HTMLSpanElement>();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!seen) return;
    let raf = 0;
    const t0 = performance.now();
    const dur = 1400;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      setN(value * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, value]);
  const shown = n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {seen ? shown : (0).toFixed(decimals)}
      {suffix}
    </span>
  );
}

/** Horizontal bars that grow to their share when scrolled into view. */
export function Bars({ rows, max = 100, unit = '%' }: { rows: { label: string; value: number; note?: string; color?: string }[]; max?: number; unit?: string }) {
  const { ref, seen } = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className="space-y-3">
      {rows.map((r, i) => (
        <div key={r.label}>
          <div className="flex justify-between gap-3 text-sm font-bold">
            <span>{r.label}</span>
            <span className="tabular-nums">
              {r.value}
              {unit}
            </span>
          </div>
          <div className="mt-1 h-3.5 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-[1400ms] ease-out ${r.color || 'bg-red-600'}`}
              style={{ width: seen ? `${(r.value / max) * 100}%` : '0%', transitionDelay: `${i * 120}ms` }}
            />
          </div>
          {r.note && <p className="mt-0.5 text-xs text-gray-500">{r.note}</p>}
        </div>
      ))}
    </div>
  );
}

/** Vertical columns that rise when scrolled into view (for a trend over years). */
export function Columns({ rows, max, unit = '' }: { rows: { label: string; value: number; shown: string }[]; max: number; unit?: string }) {
  const { ref, seen } = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className="flex items-end gap-3 sm:gap-5 h-52">
      {rows.map((r, i) => (
        <div key={r.label} className="flex-1 flex flex-col items-center justify-end h-full">
          <span className={`text-sm sm:text-base font-black tabular-nums transition-opacity duration-500 ${seen ? 'opacity-100' : 'opacity-0'}`} style={{ transitionDelay: `${400 + i * 150}ms` }}>
            {r.shown}
            {unit}
          </span>
          <div
            className="w-full max-w-[72px] mt-1 rounded-t-lg bg-gradient-to-t from-[#0f1e3d] to-red-600 transition-[height] duration-[1200ms] ease-out"
            style={{ height: seen ? `${Math.max(4, (r.value / max) * 85)}%` : '0%', transitionDelay: `${i * 150}ms` }}
          />
          <span className="mt-1.5 text-xs sm:text-sm font-bold text-gray-500">{r.label}</span>
        </div>
      ))}
    </div>
  );
}
