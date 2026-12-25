'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

const input = 'w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-sm';
const label = 'block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1';
const btn = 'px-3 py-1.5 rounded-lg text-sm font-bold disabled:opacity-50';
const REGION: Record<string, string> = { africa: 'Africa', europe: 'Europe', asia: 'Asia & Middle East', americas: 'Americas', oceania: 'Oceania' };

/** Admin: country pages of the 2027 Global Elections Tracker (/elections/<country>), and their opinion polls. */
export default function CountriesAdmin() {
  const [token, setToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [data, setData] = useState<{ countries: any[]; elections: any[]; polls: any[] } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }: any) => {
        setToken(data?.session?.access_token || null);
        setChecked(true);
      });
  }, []);

  const api = useCallback(
    async (body?: any) => {
      const res = await fetch('/api/admin/election-countries', {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Something went wrong');
      return j;
    },
    [token]
  );

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setData(await api());
    } catch (e: any) {
      setErr(e.message);
    }
  }, [api, token]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (body: any, ok: string) => {
    setErr('');
    setMsg('');
    try {
      await api(body);
      setMsg(ok);
      await load();
      return true;
    } catch (e: any) {
      setErr(e.message);
      return false;
    }
  };

  if (!checked) return <p className="p-8 text-sm text-gray-500">Loading…</p>;
  if (!token)
    return (
      <p className="p-8">
        Please{' '}
        <Link href="/login?redirect=/admin/countries" className="text-blue-600 underline">
          sign in
        </Link>{' '}
        as admin.
      </p>
    );

  const status = (c: any) => {
    const es = (data?.elections || []).filter((e) => e.country_slug === c.slug);
    const pub = es.filter((e) => e.published).length;
    const live = c.full_page && pub > 0;
    return { es, pub, live, prio: Math.min(...es.map((e) => e.priority || 3), 3) };
  };
  const sorted = [...(data?.countries || [])].sort((a, b) => status(a).prio - status(b).prio || a.name.localeCompare(b.name));

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <main className="max-w-5xl mx-auto px-4 py-6 space-y-5">
        <header className="flex flex-wrap items-center gap-3">
          <Link href="/admin/elections" className="text-sm text-blue-600 hover:underline">
            ← Elections calendar
          </Link>
          <h1 className="text-xl font-black">Country pages</h1>
        </header>
        <p className="text-xs text-gray-500">
          A country page (voxpolis.app/elections/kenya) is public only when &quot;Full page&quot; is on and at least one of its elections is shown
          on the site. Sections with nothing in them stay hidden. Stories are matched automatically by the keywords.
        </p>
        {err && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2">{err}</div>}
        {msg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-2" role="status">
            {msg}
          </div>
        )}
        {!data && <p className="text-sm text-gray-500">Loading…</p>}

        <ul className="space-y-2">
          {sorted.map((c) => {
            const st = status(c);
            return (
              <li key={c.slug} className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
                <button type="button" onClick={() => setOpen(open === c.slug ? null : c.slug)} className="w-full flex flex-wrap items-center gap-3 p-3 text-left">
                  <span className="text-[11px] font-black text-gray-500 w-6">P{st.prio}</span>
                  <span className="font-bold flex-1 min-w-0">{c.name}</span>
                  <span className="text-xs text-gray-500">{REGION[c.region]}</span>
                  <span className="text-xs text-gray-500">
                    {st.pub} of {st.es.length} elections shown
                  </span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${st.live ? 'bg-emerald-100 text-emerald-800' : c.full_page ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-500'}`}>
                    {st.live ? 'Page live' : c.full_page ? 'Waiting for a published election' : 'Watchlist only'}
                  </span>
                </button>
                {open === c.slug && <CountryEditor key={c.slug + c.updated_at} c={c} polls={(data?.polls || []).filter((p) => p.country_slug === c.slug)} live={st.live} run={run} />}
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}

function CountryEditor({ c, polls, live, run }: { c: any; polls: any[]; live: boolean; run: (b: any, ok: string) => Promise<boolean> }) {
  const [x, setX] = useState({
    full_page: !!c.full_page,
    intro: c.intro || '',
    commission_name: c.commission_name || '',
    commission_url: c.commission_url || '',
    keywords: (c.keywords || []).join(', '),
    documents: (c.documents || []) as { label: string; url: string }[],
  });
  const set = (p: Partial<typeof x>) => setX((v) => ({ ...v, ...p }));
  return (
    <div className="border-t border-gray-100 dark:border-gray-800 p-4 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={x.full_page} onChange={(e) => set({ full_page: e.target.checked })} />
          Full page
        </label>
        {live && (
          <a href={`/elections/${c.slug}`} target="_blank" rel="noopener" className="text-sm font-bold text-blue-600 hover:underline">
            Open page ↗
          </a>
        )}
      </div>
      <div>
        <label className={label}>Short overview (2-4 sentences, your own words)</label>
        <textarea rows={3} className={input} value={x.intro} onChange={(e) => set({ intro: e.target.value })} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={label}>Electoral commission</label>
          <input className={input} value={x.commission_name} onChange={(e) => set({ commission_name: e.target.value })} />
        </div>
        <div>
          <label className={label}>Commission website</label>
          <input className={input} placeholder="https://" value={x.commission_url} onChange={(e) => set({ commission_url: e.target.value })} />
        </div>
      </div>
      <div>
        <label className={label}>Keywords to find our stories (comma-separated)</label>
        <input className={input} placeholder="Kenya, Ruto, IEBC" value={x.keywords} onChange={(e) => set({ keywords: e.target.value })} />
      </div>
      <div className="space-y-2">
        <span className={label}>Key documents (manifestos, official timetable)</span>
        {x.documents.map((d, i) => (
          <div key={i} className="flex gap-2">
            <input className={input} placeholder="Label" value={d.label} onChange={(e) => set({ documents: x.documents.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)) })} />
            <input className={input} placeholder="https://" value={d.url} onChange={(e) => set({ documents: x.documents.map((y, j) => (j === i ? { ...y, url: e.target.value } : y)) })} />
            <button type="button" onClick={() => set({ documents: x.documents.filter((_, j) => j !== i) })} className={`${btn} text-red-600`}>
              ×
            </button>
          </div>
        ))}
        <button type="button" onClick={() => set({ documents: [...x.documents, { label: '', url: '' }] })} className="text-sm font-bold text-blue-600">
          + Add document
        </button>
      </div>
      <button type="button" onClick={() => run({ action: 'save_country', slug: c.slug, ...x }, 'Country page saved.')} className={`${btn} bg-blue-600 text-white`}>
        Save country
      </button>

      <Polls slug={c.slug} polls={polls} run={run} />
    </div>
  );
}

function Polls({ slug, polls, run }: { slug: string; polls: any[]; run: (b: any, ok: string) => Promise<boolean> }) {
  const [edit, setEdit] = useState<any | null>(null);
  const blank = { pollster: '', fieldwork_end: '', sample: '', method: '', source_url: '', published: false, results: [{ name: '', pct: '' }] };
  return (
    <section className="space-y-2 pt-3 border-t border-gray-100 dark:border-gray-800">
      <div className="flex items-center justify-between">
        <h3 className="font-black">Opinion polls ({polls.length})</h3>
        <button type="button" onClick={() => setEdit(blank)} className={`${btn} bg-gray-100 dark:bg-gray-800`}>
          + Add poll
        </button>
      </div>
      <p className="text-xs text-gray-500">Only named pollsters, with fieldwork dates, sample size, method and a link to their release. Leave out polls paid for by a party or candidate.</p>
      {polls.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center gap-2 text-sm rounded-lg border border-gray-200 dark:border-gray-800 px-3 py-2">
          <span className="font-bold">{p.pollster}</span>
          <span className="text-gray-500">{p.fieldwork_end}</span>
          <span className="text-gray-500 truncate flex-1 min-w-0">{(p.results || []).map((r: any) => `${r.name} ${r.pct}%`).join(' · ')}</span>
          <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${p.published ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'}`}>{p.published ? 'Shown' : 'Hidden'}</span>
          <button type="button" onClick={() => setEdit({ ...p, sample: p.sample ?? '', method: p.method ?? '', source_url: p.source_url ?? '' })} className="text-xs font-bold text-blue-600">
            Edit
          </button>
          <button type="button" onClick={() => window.confirm('Delete this poll?') && run({ action: 'delete_poll', slug, id: p.id }, 'Poll deleted.')} className="text-xs font-bold text-red-600">
            Delete
          </button>
        </div>
      ))}
      {edit && (
        <div className="rounded-xl border-2 border-blue-500 p-3 space-y-3">
          <div className="grid gap-2 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className={label}>Pollster</label>
              <input className={input} value={edit.pollster} onChange={(e) => setEdit({ ...edit, pollster: e.target.value })} />
            </div>
            <div>
              <label className={label}>Fieldwork ended</label>
              <input type="date" className={input} value={edit.fieldwork_end} onChange={(e) => setEdit({ ...edit, fieldwork_end: e.target.value })} />
            </div>
            <div>
              <label className={label}>Sample size</label>
              <input className={input} inputMode="numeric" value={edit.sample} onChange={(e) => setEdit({ ...edit, sample: e.target.value.replace(/\D/g, '') })} />
            </div>
            <div className="sm:col-span-2">
              <label className={label}>Method</label>
              <input className={input} placeholder="Phone, nationwide, adults 18+" value={edit.method} onChange={(e) => setEdit({ ...edit, method: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className={label}>Link to the pollster’s release</label>
              <input className={input} placeholder="https://" value={edit.source_url} onChange={(e) => setEdit({ ...edit, source_url: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <span className={label}>Results</span>
            {edit.results.map((r: any, i: number) => (
              <div key={i} className="flex gap-2">
                <input className={input} placeholder="Candidate or party" value={r.name} onChange={(e) => setEdit({ ...edit, results: edit.results.map((y: any, j: number) => (j === i ? { ...y, name: e.target.value } : y)) })} />
                <input className={input + ' w-24'} placeholder="%" inputMode="decimal" value={r.pct} onChange={(e) => setEdit({ ...edit, results: edit.results.map((y: any, j: number) => (j === i ? { ...y, pct: e.target.value } : y)) })} />
              </div>
            ))}
            <button type="button" onClick={() => setEdit({ ...edit, results: [...edit.results, { name: '', pct: '' }] })} className="text-sm font-bold text-blue-600">
              + Add line
            </button>
          </div>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={!!edit.published} onChange={(e) => setEdit({ ...edit, published: e.target.checked })} />
            Show on the country page
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={async () => (await run({ action: 'save_poll', slug, ...edit }, 'Poll saved.')) && setEdit(null)} className={`${btn} bg-blue-600 text-white`}>
              Save poll
            </button>
            <button type="button" onClick={() => setEdit(null)} className={`${btn} text-gray-500`}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
