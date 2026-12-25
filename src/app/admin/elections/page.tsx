'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import type { Election } from '@/lib/elections';

/** Admin: add and update the public elections calendar (/elections). */

const EMPTY = {
  id: '',
  country: '',
  section: 'AFRICA',
  election_type: '',
  election_date: '',
  date_note: '',
  status: 'upcoming',
  stakes: '',
  result: '',
  keywords: '',
  source_name: '',
  source_url: '',
  date_status: 'confirmed',
  region: 'africa',
  priority: '2',
  country_slug: '',
};
type Form = typeof EMPTY;

const input =
  'w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';
const label = 'block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1';

export default function AdminElectionsPage() {
  const [token, setToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [list, setList] = useState<Election[]>([]);
  const [f, setF] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [show, setShow] = useState('');
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));

  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        setToken(data?.session?.access_token || null);
        setChecked(true);
      });
  }, []);

  const load = useCallback(async () => {
    if (!token) return;
    const res = await fetch('/api/admin/elections', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    const d = await res.json().catch(() => ({}));
    if (res.ok) setList(d.elections || []);
    else setErr(d.error || 'Could not load elections');
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const call = async (body: any) => {
    const res = await fetch('/api/admin/elections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'Something went wrong');
    return d;
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      await call({ ...f, keywords: f.keywords.split(',').map((k) => k.trim()).filter(Boolean) });
      setMsg(f.id ? 'Election updated.' : 'Election added.');
      setF(EMPTY);
      load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const edit = (e: Election) => {
    setF({
      id: e.id,
      country: e.country,
      section: e.section,
      election_type: e.election_type,
      election_date: e.election_date || '',
      date_note: e.date_note || '',
      status: e.status,
      stakes: e.stakes || '',
      result: e.result || '',
      keywords: (e.keywords || []).join(', '),
      source_name: e.source_name || '',
      source_url: e.source_url || '',
      date_status: e.date_status || 'confirmed',
      region: e.region || 'africa',
      priority: String(e.priority || 2),
      country_slug: e.country_slug || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const publish = async (e: Election, on: boolean) => {
    try {
      await call({ action: 'publish', id: e.id, published: on });
      await load();
    } catch (x: any) {
      setErr(x.message);
    }
  };

  const remove = async (e: Election) => {
    if (!window.confirm(`Remove "${e.country}: ${e.election_type}" from the calendar?`)) return;
    try {
      await call({ action: 'delete', id: e.id });
      load();
    } catch (x: any) {
      setErr(x.message);
    }
  };

  if (checked && !token) {
    return (
      <main className="max-w-md mx-auto p-8 text-center space-y-4">
        <h1 className="text-xl font-black">Elections calendar</h1>
        <Link href="/login?redirect=/admin/elections" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">
          Sign in
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">Elections calendar</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">Changes show on the public page within a minute.</p>
          </div>
          <div className="flex gap-3 text-sm">
            <Link href="/admin" className="text-blue-600 hover:underline">Admin home</Link>
            <Link href="/admin/results" className="text-blue-600 hover:underline font-bold">Live results →</Link>
            <Link href="/admin/countries" className="text-blue-600 hover:underline font-bold">Country pages →</Link>
            <Link href="/elections" target="_blank" className="text-blue-600 hover:underline">View page ↗</Link>
          </div>
        </header>

        {err && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2">{err}</div>}
        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-2">{msg}</div>}

        <form onSubmit={save} className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 grid gap-4 sm:grid-cols-2">
          <h2 className="sm:col-span-2 font-black">{f.id ? 'Edit election' : 'Add an election'}</h2>
          <div>
            <label className={label} htmlFor="country">Country</label>
            <input id="country" className={input} placeholder="Gambia" value={f.country} onChange={(e) => set({ country: e.target.value })} required />
          </div>
          <div>
            <label className={label} htmlFor="type">Election</label>
            <input id="type" className={input} placeholder="Presidential election" value={f.election_type} onChange={(e) => set({ election_type: e.target.value })} required />
          </div>
          <div>
            <span className={label}>Section</span>
            <div className="flex gap-1.5">
              {[['NG', 'Nigeria'], ['AFRICA', 'Africa'], ['WORLD', 'World']].map(([v, l]) => (
                <button key={v} type="button" onClick={() => set({ section: v })} className={`flex-1 px-2 py-2 rounded-lg text-sm font-bold ${f.section === v ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-gray-100 dark:bg-gray-800'}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={label}>Status</span>
            <div className="flex gap-1.5">
              {[['upcoming', 'Upcoming'], ['postponed', 'Postponed'], ['held', 'Held']].map(([v, l]) => (
                <button key={v} type="button" onClick={() => set({ status: v })} className={`flex-1 px-2 py-2 rounded-lg text-sm font-bold ${f.status === v ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-gray-100 dark:bg-gray-800'}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={label} htmlFor="date">Date (leave empty if not announced)</label>
            <input id="date" type="date" className={input} value={f.election_date} onChange={(e) => set({ election_date: e.target.value })} />
          </div>
          <div>
            <label className={label} htmlFor="dstatus">Date status</label>
            <select id="dstatus" className={input} value={f.date_status} onChange={(e) => set({ date_status: e.target.value })}>
              <option value="confirmed">Confirmed: set by the commission or by law</option>
              <option value="provisional">Provisional: expected date or month</option>
              <option value="awaiting">Awaiting date: due, no date announced</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className={label} htmlFor="region">Region</label>
              <select id="region" className={input} value={f.region} onChange={(e) => set({ region: e.target.value })}>
                <option value="africa">Africa</option>
                <option value="europe">Europe</option>
                <option value="asia">Asia & Middle East</option>
                <option value="americas">Americas</option>
                <option value="oceania">Oceania</option>
              </select>
            </div>
            <div>
              <label className={label} htmlFor="prio">Priority</label>
              <select id="prio" className={input} value={f.priority} onChange={(e) => set({ priority: e.target.value })} title="For your planning only; readers never see it">
                <option value="1">1 · Major</option>
                <option value="2">2 · Regular</option>
                <option value="3">3 · Watch</option>
              </select>
            </div>
          </div>
          <div>
            <label className={label} htmlFor="cslug">Country page address (optional)</label>
            <input id="cslug" className={input} placeholder="kenya → voxpolis.app/elections/kenya" value={f.country_slug} onChange={(e) => set({ country_slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} />
          </div>
          <div>
            <label className={label} htmlFor="note">Date note (optional)</label>
            <input id="note" className={input} placeholder="Expected / To be confirmed / Run-off if needed" value={f.date_note} onChange={(e) => set({ date_note: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className={label} htmlFor="stakes">What is at stake (1-3 sentences)</label>
            <textarea id="stakes" rows={3} className={input} placeholder="President Barrow seeks a third term against a divided opposition…" value={f.stakes} onChange={(e) => set({ stakes: e.target.value })} />
          </div>
          {f.status === 'held' && (
            <div className="sm:col-span-2">
              <label className={label} htmlFor="result">Result</label>
              <textarea id="result" rows={2} className={input} placeholder="Who won, with the official figures, and who announced them." value={f.result} onChange={(e) => set({ result: e.target.value })} />
            </div>
          )}
          <div className="sm:col-span-2">
            <label className={label} htmlFor="kw">Keywords for linking your stories (comma separated)</label>
            <input id="kw" className={input} placeholder="Gambia, Barrow, Darboe" value={f.keywords} onChange={(e) => set({ keywords: e.target.value })} />
            <p className="text-[11px] text-gray-500 mt-1">Your 3 newest stories with one of these words in the headline appear under the election.</p>
          </div>
          <div>
            <label className={label} htmlFor="sname">Date source name</label>
            <input id="sname" className={input} placeholder="Independent Electoral Commission" value={f.source_name} onChange={(e) => set({ source_name: e.target.value })} />
          </div>
          <div>
            <label className={label} htmlFor="surl">Date source link</label>
            <input id="surl" className={input} placeholder="https://…" value={f.source_url} onChange={(e) => set({ source_url: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex gap-2">
            <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm disabled:opacity-50">
              {busy ? 'Saving…' : f.id ? 'Save changes' : 'Add election'}
            </button>
            {f.id && (
              <button type="button" onClick={() => setF(EMPTY)} className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 font-bold text-sm">
                Cancel
              </button>
            )}
          </div>
        </form>

        <ul className="divide-y divide-gray-200 dark:divide-gray-800 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
          {list.length === 0 && <li className="p-4 text-sm text-gray-500">No elections yet.</li>}
          <li className="flex flex-wrap items-center gap-2 p-3 bg-gray-50 dark:bg-gray-950 text-xs">
            <span className="font-bold text-gray-500 mr-1">Show:</span>
            {[['', 'All'], ['1', 'Priority 1'], ['2', 'Priority 2'], ['3', 'Priority 3'], ['draft', 'Drafts']].map(([v, l]) => (
              <button key={l} type="button" onClick={() => setShow(v)} className={`px-2.5 py-1 rounded-lg font-bold ${show === v ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800'}`}>
                {l}
              </button>
            ))}
            <span className="ml-auto text-gray-500">
              {list.length} in total · {list.filter((e) => (e as any).published === false).length} drafts
            </span>
          </li>
          {list.filter((e) => !show || (show === 'draft' ? (e as any).published === false : String(e.priority || 2) === show)).map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
              <span className="w-28 shrink-0 text-gray-500 tabular-nums">{e.election_date || 'TBA'}</span>
              <span className="flex-1 min-w-0 font-semibold">
                {e.country}: {e.election_type}
                {e.status !== 'upcoming' && <span className="ml-2 text-xs text-gray-500">({e.status})</span>}
              </span>
              <span className="text-xs text-gray-500">{e.section === 'NG' ? 'Nigeria' : e.section === 'AFRICA' ? 'Africa' : 'World'}</span>
              <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${e.date_status === 'awaiting' ? 'bg-gray-200 text-gray-700' : e.date_status === 'provisional' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                {e.date_status === 'awaiting' ? 'Awaiting' : e.date_status === 'provisional' ? 'Provisional' : 'Confirmed'}
              </span>
              <span className="text-[11px] font-black text-gray-500" title="Priority (only you see this)">P{e.priority || 2}</span>
              {(e as any).published === false ? (
                <button
                  type="button"
                  onClick={() => publish(e, true)}
                  className="px-3 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold text-xs"
                  title="Draft: not on the public calendar yet. Check the date and source, then press to show it."
                >
                  Draft · Show on site
                </button>
              ) : (
                <button type="button" onClick={() => publish(e, false)} className="px-2 py-1 text-xs font-bold text-gray-500" title="Hide from the public calendar">
                  Hide
                </button>
              )}
              <button type="button" onClick={() => edit(e)} className="px-3 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 font-bold text-xs">Edit</button>
              <button type="button" onClick={() => remove(e)} className="px-2 py-1 text-xs font-bold text-red-600">Remove</button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
