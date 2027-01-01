'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { articlePath } from '@/lib/paths';
import { createClient } from '@/lib/supabase/client';
import { getCountryByCode } from '@/config/countries';
import type { CheckResult } from '@/lib/editorial/prepublish';
import { photoRisk, PhotoRisk, RISK_LABEL } from '@/lib/editorial/photo-risk';

/**
 * Newsroom: every story in one list. Click a story to open it in the full-page editor (/admin/write).
 */

type Status = 'pending' | 'approved' | 'archived' | 'rejected';

interface Row {
  id: string;
  slug: string;
  title: string;
  dek: string | null;
  country_code: string;
  original_image_url: string | null;
  created_at: string;
  reviewed_at: string | null;
  review_status: Status;
  origin: string | null;
  focus_keyword: string | null;
  tags?: string[] | null;
  image_credit?: string | null;
  checks: CheckResult;
}

type PhotoFilter = '' | 'replace' | 'high' | 'medium' | 'none';
type Sort = 'new' | 'old' | 'risk';
const REGIONS: [string, string][] = [
  ['', 'All sections'],
  ['NG', 'Nigeria'],
  ['AFRICA', 'Africa'],
  ['WORLD', 'World'],
];
const RISK_ORDER: Record<PhotoRisk, number> = { high: 0, medium: 1, none: 2, safe: 3 };
/** Lower-case and strip accents/punctuation, so "Tinubu's" finds "tinubu" and "Côte" finds "cote". */
const norm = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const TABS: [Status, string][] = [
  ['pending', 'Drafts'],
  ['approved', 'Published'],
  ['archived', 'Archived'],
  ['rejected', 'Discarded'],
];

function when(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function NewsroomPage() {
  const [token, setToken] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [status, setStatus] = useState<Status>('pending');
  const [rows, setRows] = useState<Row[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [region, setRegion] = useState('');
  const [photo, setPhoto] = useState<PhotoFilter>('');
  const [sort, setSort] = useState<Sort>('new');
  const searchBox = useRef<HTMLInputElement>(null);

  // Press "/" anywhere to jump to the search box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !/input|textarea|select/i.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        searchBox.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        setToken(data?.session?.access_token || null);
        setAuthChecked(true);
      });
  }, []);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/review?status=${status}&list=1`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Could not load stories');
      setRows(d.articles || []);
      setCounts(d.counts || {});
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [token, status]);

  useEffect(() => {
    load();
  }, [load]);

  if (authChecked && !token) {
    return (
      <main className="max-w-md mx-auto p-8 text-center space-y-4">
        <h1 className="text-xl font-black">Newsroom</h1>
        <p className="text-sm text-gray-600">Sign in with your editor account.</p>
        <Link href="/login?redirect=/admin/review" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">
          Sign in
        </Link>
      </main>
    );
  }

  // Every story gets its photo risk and one search text (headline, summary, link, keyword, tags, photo credit, section).
  const prepared = useMemo(
    () =>
      rows.map((r) => ({
        r,
        risk: photoRisk(r.image_credit, !!r.original_image_url),
        text: norm([r.title, r.dek, r.slug, r.focus_keyword, (r.tags || []).join(' '), r.image_credit, getCountryByCode(r.country_code).name].filter(Boolean).join(' ')),
      })),
    [rows],
  );
  const riskCount = (k: PhotoRisk) => prepared.filter((x) => x.risk === k).length;
  const words = norm(q).split(' ').filter(Boolean);
  const shownAll = prepared
    .filter((x) => !region || x.r.country_code === region)
    .filter((x) => !photo || (photo === 'replace' ? x.risk === 'high' || x.risk === 'medium' : x.risk === photo))
    // Every word must appear, in any order: "obi lagos" finds "How Peter Obi Beat Tinubu in Lagos".
    .filter((x) => words.every((w) => x.text.includes(w)))
    .sort((a, b) => {
      const ta = a.r.reviewed_at || a.r.created_at;
      const tb = b.r.reviewed_at || b.r.created_at;
      if (sort === 'risk') return RISK_ORDER[a.risk] - RISK_ORDER[b.risk] || tb.localeCompare(ta);
      return sort === 'old' ? ta.localeCompare(tb) : tb.localeCompare(ta);
    });
  const shown = shownAll.slice(0, 200);
  const filtering = !!(words.length || region || photo);
  const clearAll = () => {
    setQ('');
    setRegion('');
    setPhoto('');
  };
  const chip = (on: boolean) =>
    `px-3 py-1.5 rounded-full text-xs font-bold border ${on ? 'bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-gray-900' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700'}`;

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">Newsroom</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">Nothing appears on Voxpolis until you press Publish.</p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/admin" className="text-sm text-blue-600 hover:underline">
              Admin home
            </Link>
            <Link href="/admin/write" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-sm">
              + Write new story
            </Link>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-2">
          {TABS.map(([s, l]) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`px-4 py-2 rounded-xl text-sm font-bold ${status === s ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800'}`}
            >
              {l} {counts[s] != null && <span className="opacity-60">({counts[s]})</span>}
            </button>
          ))}
        </div>

        <div className="space-y-3 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-3">
          <div className="relative">
            <input
              ref={searchBox}
              type="search"
              className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 pl-3 pr-10 py-2.5 text-base sm:text-sm"
              placeholder="Search headline, name, keyword, tag or photo credit…   (press / )"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search stories"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {REGIONS.map(([k, l]) => (
              <button key={k || 'all'} type="button" className={chip(region === k)} onClick={() => setRegion(k)}>
                {l}
              </button>
            ))}
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="ml-auto rounded-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-1.5 text-xs font-bold"
              aria-label="Sort"
            >
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
              <option value="risk">Photo risk first</option>
            </select>
          </div>

          {/* Photos that are not ours: red = news outlet or agency (replace first), amber = a politician's or party's own page. */}
          {(riskCount('high') > 0 || riskCount('medium') > 0 || riskCount('none') > 0) && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-gray-100 dark:border-gray-800">
              <span className="text-xs font-black uppercase tracking-wider text-gray-500 mr-1">Photos</span>
              {riskCount('high') > 0 && (
                <button type="button" onClick={() => setPhoto(photo === 'high' ? '' : 'high')} className={`px-3 py-1.5 rounded-full text-xs font-black border ${photo === 'high' ? 'bg-red-600 text-white border-red-600' : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900'}`}>
                  ● {riskCount('high')} high risk
                </button>
              )}
              {riskCount('medium') > 0 && (
                <button type="button" onClick={() => setPhoto(photo === 'medium' ? '' : 'medium')} className={`px-3 py-1.5 rounded-full text-xs font-black border ${photo === 'medium' ? 'bg-amber-500 text-white border-amber-500' : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'}`}>
                  ● {riskCount('medium')} to check
                </button>
              )}
              {riskCount('high') + riskCount('medium') > 0 && (
                <button type="button" onClick={() => setPhoto(photo === 'replace' ? '' : 'replace')} className={chip(photo === 'replace')}>
                  All {riskCount('high') + riskCount('medium')} to replace
                </button>
              )}
              {riskCount('none') > 0 && (
                <button type="button" onClick={() => setPhoto(photo === 'none' ? '' : 'none')} className={chip(photo === 'none')}>
                  {riskCount('none')} with no credit
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>
              {filtering ? `${shownAll.length} of ${rows.length} stories` : `${rows.length} stories`}
              {shownAll.length > shown.length && ` · showing the first ${shown.length}, search to narrow down`}
            </span>
            {filtering && (
              <button type="button" onClick={clearAll} className="font-bold text-blue-600 hover:underline">
                Clear filters
              </button>
            )}
          </div>
        </div>

        {error && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2">{error}</div>}
        {loading && <p className="text-sm text-gray-500">Loading…</p>}
        {!loading && !error && shown.length === 0 && (
          <div className="text-center py-12 space-y-3">
            <p className="text-sm text-gray-500">
              {filtering ? 'No story matches. Try fewer words or clear the filters.' : status === 'pending' ? 'No drafts. Start your next story.' : 'No stories here.'}
            </p>
            {status === 'pending' && !filtering && (
              <Link href="/admin/write" className="inline-block px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-sm">
                Write new story
              </Link>
            )}
          </div>
        )}

        <ul className="divide-y divide-gray-200 dark:divide-gray-800 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
          {shown.map(({ r, risk }) => {
            const reds = r.checks?.items.filter((i) => i.level === 'stop').length || 0;
            const tone =
              risk === 'high'
                ? 'border-l-4 border-l-red-600 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-50 dark:hover:bg-red-950/50'
                : risk === 'medium'
                  ? 'border-l-4 border-l-amber-400 bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                  : 'border-l-4 border-l-transparent hover:bg-gray-50 dark:hover:bg-gray-800/50';
            return (
              <li key={r.id} className={`flex gap-3 p-3 ${tone}`}>
                {r.original_image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={r.original_image_url}
                    alt=""
                    className={`w-20 h-14 rounded-lg object-cover object-top shrink-0 ${risk === 'high' ? 'ring-2 ring-red-600' : risk === 'medium' ? 'ring-2 ring-amber-400' : ''}`}
                  />
                ) : (
                  <div className="w-20 h-14 rounded-lg bg-gray-100 dark:bg-gray-800 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/write?id=${r.id}`} className="font-bold leading-snug hover:underline line-clamp-2">
                    {r.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-gray-500">
                    <span className="font-semibold text-gray-700 dark:text-gray-300">{getCountryByCode(r.country_code).name}</span>
                    <span>{when(r.reviewed_at || r.created_at)}</span>
                    {r.origin === 'editor' && <span className="text-blue-700">Your story</span>}
                    {risk !== 'safe' && (
                      <span
                        title={risk === 'high' ? 'Photo from a news outlet or agency. Replace it first.' : risk === 'medium' ? "Photo from a politician's, party's or organisation's own page." : 'This story has a photo but no credit.'}
                        className={`px-1.5 py-0.5 rounded font-black ${risk === 'high' ? 'bg-red-600 text-white' : risk === 'medium' ? 'bg-amber-400 text-amber-950' : 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200'}`}
                      >
                        {RISK_LABEL[risk]}
                        {r.image_credit ? ` · ${r.image_credit}` : ''}
                      </span>
                    )}
                    {r.review_status === 'approved' ? (
                      <span className="text-emerald-700 font-semibold">● Live</span>
                    ) : reds > 0 ? (
                      <span className="text-amber-700 font-semibold">
                        {reds} thing{reds > 1 ? 's' : ''} needed
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-semibold">✓ Ready to publish</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 text-xs shrink-0">
                  <Link href={`/admin/write?id=${r.id}`} className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 font-bold">
                    Edit
                  </Link>
                  {(r.review_status === 'approved' || r.review_status === 'archived') && (
                    <Link href={articlePath(r)} target="_blank" className="text-blue-600 hover:underline">
                      View ↗
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
