'use client';

import { useEffect, useState } from 'react';

const TABS: [string, string][] = [
  ['', 'All'],
  ['nigeria', 'Nigeria'],
  ['africa', 'Africa'],
  ['europe', 'Europe'],
  ['asia', 'Asia & Middle East'],
  ['americas', 'Americas'],
  ['oceania', 'Oceania'],
];

/**
 * Region tabs for the tracker. The page is built once (fast, cached); this only shows or hides
 * the cards (data-region / data-country) and empty month headings. Old links like ?section=NG still work.
 */
export default function TrackerFilter() {
  const [tab, setTab] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const legacy = { NG: 'nigeria', AFRICA: 'africa' }[(q.get('section') || '').toUpperCase()] || '';
    const r = q.get('region') || legacy;
    if (TABS.some(([v]) => v === r)) setTab(r);
  }, []);

  useEffect(() => {
    const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-region]'));
    cards.forEach((el) => {
      const term = q.trim().toLowerCase();
      const inTab = !tab || (tab === 'nigeria' ? el.dataset.country === 'nigeria' : el.dataset.region === tab);
      const show = inTab && (!term || (el.dataset.name || '').includes(term));
      el.hidden = !show;
    });
    document.querySelectorAll<HTMLElement>('[data-group]').forEach((g) => {
      g.hidden = !g.querySelector('[data-region]:not([hidden])');
    });
    const none = document.getElementById('tracker-empty');
    if (none) none.hidden = cards.some((c) => !c.hidden);
    const url = new URL(window.location.href);
    url.searchParams.delete('section');
    if (tab) url.searchParams.set('region', tab);
    else url.searchParams.delete('region');
    window.history.replaceState(null, '', url.toString());
  }, [tab, q]);

  return (
    <div className="space-y-3 pt-1">
    <input
      type="search"
      value={q}
      onChange={(ev) => setQ(ev.target.value)}
      placeholder="Search a country…"
      aria-label="Search elections by country"
      className="w-full sm:max-w-sm px-4 py-2 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-base text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
    />
    <nav aria-label="Filter by region" className="flex flex-wrap gap-2">
      {TABS.map(([v, l]) => (
        <button
          key={l}
          type="button"
          onClick={() => setTab(v)}
          aria-pressed={tab === v}
          className={`px-3 py-1.5 rounded-full text-sm font-bold border ${tab === v ? 'bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-gray-900' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-blue-500'}`}
        >
          {l}
        </button>
      ))}
    </nav>
    </div>
  );
}
