'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

interface Live {
  slug: string;
  name: string;
  status: string;
  mode: string;
  progress: string;
  top: { name: string; short: string | null; color: string; pct: number; seats: number }[];
}
interface Item {
  id: string;
  country: string;
  section: 'NG' | 'AFRICA' | 'WORLD';
  type: string;
  date: string;
  days: number | null;
  results: string | null;
  page: string | null;
  status: 'confirmed' | 'provisional' | 'awaiting';
}

const TABS: [string, string][] = [
  ['', 'All'],
  ['NG', 'Nigeria'],
  ['AFRICA', 'Africa'],
  ['WORLD', 'World'],
];

/**
 * Elections box for the left column (300 px): live results while counting,
 * then the upcoming elections calendar with Nigeria / Africa / World tabs.
 */
export default function ElectionsWidget({ section = 'NG', limit = 6 }: { section?: string; limit?: number }) {
  const [live, setLive] = useState<Live | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [tab, setTab] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(`/api/elections/next?section=${encodeURIComponent(section)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!alive || !d) return;
          setLive(d.live || null);
          setItems(d.upcoming || []);
        })
        .catch(() => alive && setItems([]));
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [section]);

  if (items === null) return <div className="rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 h-64 animate-pulse" aria-hidden="true" />;
  const term = q.trim().toLowerCase();
  const list = items.filter((e) => (!tab || e.section === tab) && (!term || e.country.toLowerCase().includes(term)));
  // Roughly `limit` rows tall; the rest scroll inside the box.
  const boxHeight = `${Math.max(3, limit) * 4.25}rem`;
  if (!live && items.length === 0) return null;

  return (
    <section aria-label="Elections" className="rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden font-sans">
      {live && (
        <Link href={`/elections/${live.slug}`} className="block p-4 bg-red-50/70 dark:bg-red-950/20 border-b border-red-100 dark:border-red-900/50 hover:bg-red-50">
          <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-red-600 mb-1">
            {live.status === 'counting' && <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" aria-hidden="true" />}
            {live.status === 'counting' ? 'Live results' : 'Final result'}
          </span>
          <span className="block text-sm font-extrabold text-gray-900 dark:text-white">{live.name}</span>
          <span className="block text-xs text-gray-500 mt-0.5">{live.progress}</span>
          <ul className="mt-2 space-y-1.5">
            {live.top.map((c) => (
              <li key={c.name}>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="truncate text-gray-800 dark:text-gray-200">{c.short || c.name}</span>
                  <span className="tabular-nums">{live.mode === 'seats' ? `${c.seats} seats` : `${c.pct}%`}</span>
                </div>
                {live.mode !== 'seats' && (
                  <div className="h-1.5 rounded-full bg-white dark:bg-neutral-800 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, c.pct)}%`, background: c.color }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
          <span className="block mt-2 text-xs font-bold text-blue-600 dark:text-blue-400">Full results →</span>
        </Link>
      )}

      <div className="p-4 space-y-3">
        <h2 className="flex items-baseline justify-between text-xs font-black uppercase tracking-wider text-gray-500">
          Upcoming elections
          <span className="font-bold normal-case tracking-normal text-[11px] text-gray-400">{items.length} countries</span>
        </h2>
        <input
          type="search"
          value={q}
          onChange={(ev) => setQ(ev.target.value)}
          placeholder="Search a country…"
          aria-label="Search elections by country"
          className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-800 text-base sm:text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <div className="flex gap-1" role="tablist" aria-label="Filter elections">
          {TABS.map(([v, l]) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={tab === v}
              onClick={() => setTab(v)}
              className={`flex-1 px-1.5 py-1 rounded-lg text-[11px] font-bold ${tab === v ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-gray-100 dark:bg-neutral-800 text-gray-600 dark:text-gray-300'}`}
            >
              {l}
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <p className="text-sm text-gray-500">{term ? `No upcoming election found for “${q.trim()}”.` : 'No upcoming elections listed here yet.'}</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-neutral-800 overflow-y-auto overscroll-contain pr-1 -mr-1" style={{ maxHeight: boxHeight }}>
            {list.map((e) => (
              <li key={e.id} className="py-2.5 first:pt-0 last:pb-0">
                <Link href={e.results ? `/elections/${e.results}` : e.page || `/elections#${e.id}`} className="group block">
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold text-gray-900 dark:text-white group-hover:underline">{e.country}</span>
                      <span className="block text-xs text-gray-600 dark:text-gray-400 leading-snug">{e.type}</span>
                    </span>
                    {e.days != null && e.days >= 0 && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-bold tabular-nums">
                        {e.days === 0 ? 'Today' : `${e.days} day${e.days === 1 ? '' : 's'}`}
                      </span>
                    )}
                  </span>
                  <span className="block text-[11px] text-gray-500 mt-0.5">
                    {e.date}
                    {e.status !== 'confirmed' && (
                      <span className={`ml-1.5 px-1.5 py-px rounded font-bold ${e.status === 'provisional' ? 'bg-amber-100 text-amber-800' : 'bg-gray-200 text-gray-700'}`}>
                        {e.status === 'provisional' ? 'Provisional' : 'Awaiting date'}
                      </span>
                    )}
                  </span>
                  {e.results && <span className="block text-[11px] font-bold text-red-600 mt-0.5">Results page →</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link href="/elections" className="block text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline">
          2027 Global Elections Tracker →
        </Link>
      </div>
    </section>
  );
}
