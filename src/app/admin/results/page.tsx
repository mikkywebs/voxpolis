'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import Scoreboard from '@/components/elections/Scoreboard';
import type { Area, AreaVote, Contender, Race, RaceSummary } from '@/lib/election-results';

const input = 'w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-2.5 py-1.5 text-sm';
const label = 'block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1';
const btn = 'px-3 py-1.5 rounded-lg text-sm font-bold disabled:opacity-50';
const fmt = (n: number) => n.toLocaleString('en-GB');
const num = (s: string) => Number(String(s).replace(/[,\s]/g, '')) || 0;
const sumOf = (o: Record<string, string>) => Object.keys(o).reduce((t, k) => t + num(o[k]), 0);

interface Detail {
  race: Race;
  contenders: Contender[];
  areas: Area[];
  votes: AreaVote[];
  summary: RaceSummary;
  changes: { at: string; note: string }[];
}

export default function ResultsAdmin() {
  const [token, setToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [races, setRaces] = useState<Race[]>([]);
  const [elections, setElections] = useState<any[]>([]);
  const [raceId, setRaceId] = useState('');
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }: any) => {
        setToken(data?.session?.access_token || null);
        setChecked(true);
      });
    const q = new URLSearchParams(window.location.search).get('race');
    if (q) setRaceId(q);
  }, []);

  const api = useCallback(
    async (body?: any, query = '') => {
      const res = await fetch(`/api/admin/election-results${query}`, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Something went wrong');
      return j;
    },
    [token]
  );

  const loadList = useCallback(async () => {
    if (!token) return;
    const j = await api();
    setRaces(j.races);
    setElections(j.elections);
    if (!raceId && j.races[0]) setRaceId(j.races[0].id);
  }, [api, token, raceId]);

  const loadRace = useCallback(async () => {
    if (!token || !raceId) return;
    try {
      setD(await api(undefined, `?race=${raceId}`));
    } catch (e: any) {
      setErr(e.message);
    }
  }, [api, token, raceId]);

  useEffect(() => {
    loadList().catch((e) => setErr(e.message));
  }, [loadList]);
  useEffect(() => {
    setD(null);
    loadRace();
    if (raceId) window.history.replaceState(null, '', `/admin/results?race=${raceId}`);
  }, [loadRace, raceId]);

  const run = async (key: string, body: any, okMsg: string) => {
    setErr('');
    setMsg('');
    setBusy(key);
    try {
      await api({ race_id: raceId, ...body });
      setMsg(okMsg);
      await loadRace();
      await loadList();
      return true;
    } catch (e: any) {
      setErr(e.message);
      return false;
    } finally {
      setBusy('');
    }
  };

  if (!checked) return <p className="p-8 text-sm text-gray-500">Loading…</p>;
  if (!token)
    return (
      <p className="p-8">
        Please{' '}
        <Link href="/login?redirect=/admin/results" className="text-blue-600 underline">
          sign in
        </Link>{' '}
        as admin.
      </p>
    );

  const electionName = (id: string) => {
    const e = elections.find((x) => x.id === id);
    return e ? `${e.country}: ${e.election_type}` : '';
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="text-sm text-blue-600 hover:underline">
              ← Admin
            </Link>
            <h1 className="text-xl font-black">Election results</h1>
          </div>
          <div className="flex gap-2">
            <Link href="/admin/elections" className={`${btn} border border-gray-300 dark:border-gray-700`}>
              Elections calendar
            </Link>
            <button type="button" onClick={() => setCreating((v) => !v)} className={`${btn} bg-blue-600 text-white`}>
              + New results page
            </button>
          </div>
        </header>

        <p className="text-xs text-gray-500">
          Enter only official declarations (for Nigeria: INEC returning officers at the collation centres). Each state shows on the site as soon as
          you tick &quot;Declared&quot; and save. Every change is logged.
        </p>

        {err && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2">{err}</div>}
        {msg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-2" role="status">
            {msg}
          </div>
        )}

        {creating && (
          <NewRace
            elections={elections}
            onCreate={async (body) => {
              setErr('');
              try {
                const j = await api({ action: 'race_create', ...body });
                setCreating(false);
                await loadList();
                setRaceId(j.race.id);
                setMsg('Results page created. Add the candidates or parties next.');
              } catch (e: any) {
                setErr(e.message);
              }
            }}
          />
        )}

        <nav className="flex flex-wrap gap-2">
          {races.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRaceId(r.id)}
              className={`${btn} ${r.id === raceId ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800'}`}
            >
              {r.name}
              {r.status === 'counting' && <span className="ml-1.5 text-red-500">●</span>}
              {!r.published && <span className="ml-1.5 text-[10px] font-bold uppercase text-amber-600">hidden</span>}
            </button>
          ))}
        </nav>

        {raceId && !d && <p className="text-sm text-gray-500">Loading…</p>}
        {d && (
          <>
            <Settings d={d} electionName={electionName(d.race.election_id)} busy={busy} run={run} />
            <Contenders d={d} busy={busy} run={run} />
            {d.race.mode === 'votes' ? <AreasEntry d={d} busy={busy} run={run} /> : <SeatsEntry d={d} busy={busy} run={run} />}
            <section className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 space-y-3">
              <h2 className="font-black">Preview (what readers see)</h2>
              <Scoreboard key={JSON.stringify(d.summary).length + d.summary.updatedAt} initial={d.summary} />
            </section>
            <section className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4">
              <h2 className="font-black mb-2">Change log</h2>
              {d.changes.length === 0 ? (
                <p className="text-sm text-gray-500">No changes yet.</p>
              ) : (
                <ul className="text-sm space-y-1">
                  {d.changes.map((c, i) => (
                    <li key={i}>
                      <span className="text-gray-500 tabular-nums">{new Date(c.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span> · {c.note}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

type Run = (key: string, body: any, okMsg: string) => Promise<boolean>;

function Settings({ d, electionName, busy, run }: { d: Detail; electionName: string; busy: string; run: Run }) {
  const r = d.race;
  const [finalNote, setFinalNote] = useState(r.final_note || '');
  const [sourceName, setSourceName] = useState(r.source_name || '');
  const [sourceUrl, setSourceUrl] = useState(r.source_url || '');
  const [seats, setSeats] = useState(String(r.total_seats ?? ''));
  return (
    <section className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0">
          <h2 className="font-black text-lg">{r.name}</h2>
          <p className="text-xs text-gray-500">
            {electionName} · {r.mode === 'votes' ? `Votes by ${r.area_label.toLowerCase()} (${d.areas.length})` : `Seats by party (${r.total_seats ?? '?'} seats)`}
          </p>
        </div>
        <a href={`/elections/${r.slug}`} target="_blank" rel="noopener" className="ml-auto text-sm font-bold text-blue-600 hover:underline">
          Public page ↗
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className={label + ' mb-0 mr-1'}>Status</span>
        {(
          [
            ['none', 'Not started'],
            ['counting', 'Counting (live)'],
            ['final', 'Final result'],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            disabled={!!busy}
            onClick={() => run('status', { action: 'race', status: v, final_note: finalNote }, v === 'counting' ? 'Live. The site now refreshes results every 30 seconds.' : 'Status updated.')}
            className={`${btn} ${r.status === v ? (v === 'counting' ? 'bg-red-600 text-white' : 'bg-gray-900 text-white dark:bg-white dark:text-gray-900') : 'border border-gray-300 dark:border-gray-700'}`}
          >
            {l}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={r.published}
            disabled={!!busy}
            onChange={(e) =>
              run('pub', { action: 'race', published: e.target.checked }, e.target.checked ? 'The results page is now public and linked from the elections calendar.' : 'The results page is hidden.')
            }
          />
          Show on the site
        </label>
      </div>
      {!r.published && <p className="text-xs text-amber-700">Hidden: readers cannot see this page yet. Check the candidates first, then tick &quot;Show on the site&quot;.</p>}

      <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <label className={label}>Official declaration (needed for &quot;Final result&quot;)</label>
          <input className={input} placeholder="e.g. INEC declared … winner on 18 January 2027." value={finalNote} onChange={(e) => setFinalNote(e.target.value)} />
        </div>
        <div>
          <label className={label}>Source name</label>
          <input className={input} value={sourceName} onChange={(e) => setSourceName(e.target.value)} />
        </div>
        <div>
          <label className={label}>Source link</label>
          <input className={input} placeholder="https://" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {r.mode === 'seats' && (
          <div className="w-32">
            <label className={label}>Total seats</label>
            <input className={input} inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value)} />
          </div>
        )}
        <button
          type="button"
          disabled={!!busy}
          onClick={() => run('settings', { action: 'race', final_note: finalNote, source_name: sourceName, source_url: sourceUrl, ...(r.mode === 'seats' ? { total_seats: seats } : {}) }, 'Saved.')}
          className={`${btn} bg-blue-600 text-white`}
        >
          Save details
        </button>
      </div>
    </section>
  );
}

function Contenders({ d, busy, run }: { d: Detail; busy: string; run: Run }) {
  const list = [...d.contenders].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const [adding, setAdding] = useState(false);
  const who = d.race.mode === 'seats' ? 'parties' : 'candidates';
  return (
    <section className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-black">
          {d.race.mode === 'seats' ? 'Parties' : 'Candidates'} ({list.length})
        </h2>
        <button type="button" onClick={() => setAdding(true)} className={`${btn} bg-gray-100 dark:bg-gray-800`}>
          + Add
        </button>
      </div>
      {d.race.mode === 'votes' && list.length > 0 && (
        <p className="text-xs text-gray-500">Check every name and party against the official list before showing the page. The order here is the order on the ballot (Order number).</p>
      )}
      <div className="space-y-2">
        {adding && <ContenderRow c={null} who={who} busy={busy} run={run} onDone={() => setAdding(false)} />}
        {list.map((c) => (
          <ContenderRow key={c.id} c={c} who={who} busy={busy} run={run} />
        ))}
      </div>
    </section>
  );
}

function ContenderRow({ c, who, busy, run, onDone }: { c: Contender | null; who: string; busy: string; run: Run; onDone?: () => void }) {
  const [x, setX] = useState({
    name: c?.name || '',
    party: c?.party || '',
    party_short: c?.party_short || '',
    color: c?.color || '#64748b',
    photo_url: c?.photo_url || '',
    sort: String(c?.sort ?? 99),
  });
  const set = (p: Partial<typeof x>) => setX((v) => ({ ...v, ...p }));
  const key = `c-${c?.id || 'new'}`;
  return (
    <div className="grid gap-2 items-end grid-cols-2 md:grid-cols-[60px_minmax(0,2fr)_minmax(0,2fr)_90px_60px_minmax(0,2fr)_auto] rounded-xl border border-gray-200 dark:border-gray-800 p-2">
      <div>
        <label className={label}>Order</label>
        <input className={input} inputMode="numeric" value={x.sort} onChange={(e) => set({ sort: e.target.value })} />
      </div>
      <div>
        <label className={label}>{who === 'parties' ? 'Party name' : 'Candidate'}</label>
        <input className={input} value={x.name} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div>
        <label className={label}>Party (full)</label>
        <input className={input} value={x.party} onChange={(e) => set({ party: e.target.value })} />
      </div>
      <div>
        <label className={label}>Short</label>
        <input className={input} maxLength={12} value={x.party_short} onChange={(e) => set({ party_short: e.target.value.toUpperCase() })} />
      </div>
      <div>
        <label className={label}>Colour</label>
        <input type="color" className="h-9 w-full rounded-lg border border-gray-300 dark:border-gray-700" value={x.color} onChange={(e) => set({ color: e.target.value })} />
      </div>
      <div>
        <label className={label}>Photo link (optional)</label>
        <input className={input} placeholder="https://" value={x.photo_url} onChange={(e) => set({ photo_url: e.target.value })} />
      </div>
      <div className="flex gap-2 col-span-2 md:col-span-1">
        <button
          type="button"
          disabled={!!busy}
          onClick={async () => (await run(key, { action: 'contender_save', contender: { ...x, id: c?.id } }, 'Saved.')) && onDone?.()}
          className={`${btn} bg-blue-600 text-white`}
        >
          Save
        </button>
        {c ? (
          <button
            type="button"
            disabled={!!busy}
            onClick={() => window.confirm(`Remove ${c.name} and all votes entered for them?`) && run(key + 'd', { action: 'contender_delete', id: c.id }, 'Removed.')}
            className={`${btn} text-red-600`}
          >
            Remove
          </button>
        ) : (
          <button type="button" onClick={onDone} className={`${btn} text-gray-500`}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

function AreasEntry({ d, busy, run }: { d: Detail; busy: string; run: Run }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const areas = [...d.areas].sort((a, b) => a.name.localeCompare(b.name)).filter((a) => !q || a.name.toLowerCase().includes(q.toLowerCase()));
  const declared = d.areas.filter((a) => a.declared).length;
  return (
    <section className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-black">
          Enter results · {declared} of {d.areas.length} {d.race.area_label.toLowerCase()} declared
        </h2>
        <input className={input + ' max-w-[220px] ml-auto'} placeholder="Find a state…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {d.contenders.length === 0 && <p className="text-sm text-amber-700">Add the candidates first.</p>}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {areas.map((a) => (
          <button
            key={a.code}
            type="button"
            onClick={() => setOpen(open === a.code ? null : a.code)}
            className={`text-left rounded-xl border px-3 py-2 text-sm font-bold flex items-center justify-between ${open === a.code ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200 dark:border-gray-800'}`}
          >
            <span>{a.name}</span>
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${a.declared ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500 dark:bg-gray-800'}`}>{a.declared ? 'Declared' : 'Awaiting'}</span>
          </button>
        ))}
      </div>
      {open && d.contenders.length > 0 && <AreaForm key={open + d.summary.updatedAt} d={d} code={open} busy={busy} run={run} onSaved={() => setOpen(null)} />}
    </section>
  );
}

function AreaForm({ d, code, busy, run, onSaved }: { d: Detail; code: string; busy: string; run: Run; onSaved: () => void }) {
  const area = d.areas.find((a) => a.code === code)!;
  const cs = [...d.contenders].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const [votes, setVotes] = useState<Record<string, string>>(() =>
    Object.fromEntries(cs.map((c) => [c.id, String(d.votes.find((v) => v.area_code === code && v.contender_id === c.id)?.votes ?? '')]))
  );
  const [reg, setReg] = useState(String(area.registered ?? ''));
  const [acc, setAcc] = useState(String(area.accredited ?? ''));
  const [rej, setRej] = useState(String(area.rejected ?? ''));
  const [note, setNote] = useState(area.note || '');
  const [declared, setDeclared] = useState(area.declared);
  const total = useMemo(() => sumOf(votes), [votes]);
  const leader = cs.map((c) => ({ c, n: num(votes[c.id]) })).sort((a, b) => b.n - a.n)[0];
  const tooMany = num(acc) > 0 && total + num(rej) > num(acc);

  return (
    <div className="rounded-2xl border-2 border-blue-500 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-black text-lg">{area.name}</h3>
        <span className="text-sm">
          Valid votes: <strong className="tabular-nums">{fmt(total)}</strong>
          {leader && leader.n > 0 && (
            <>
              {' '}
              · Leading: <strong>{leader.c.party_short || leader.c.name}</strong>
            </>
          )}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {cs.map((c) => (
          <label key={c.id} className="flex items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-800 px-2 py-1.5">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c.color || '#64748b' }} />
            <span className="text-sm font-bold w-14 shrink-0 truncate">{c.party_short || '—'}</span>
            <span className="text-xs text-gray-500 flex-1 truncate">{c.name}</span>
            <input
              className={input + ' w-28 text-right tabular-nums'}
              inputMode="numeric"
              value={votes[c.id]}
              onChange={(e) => setVotes((v) => ({ ...v, [c.id]: e.target.value.replace(/[^\d,]/g, '') }))}
            />
          </label>
        ))}
      </div>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <div>
          <label className={label}>Registered voters</label>
          <input className={input} inputMode="numeric" value={reg} onChange={(e) => setReg(e.target.value.replace(/[^\d,]/g, ''))} />
        </div>
        <div>
          <label className={label}>Accredited voters</label>
          <input className={input} inputMode="numeric" value={acc} onChange={(e) => setAcc(e.target.value.replace(/[^\d,]/g, ''))} />
        </div>
        <div>
          <label className={label}>Rejected votes</label>
          <input className={input} inputMode="numeric" value={rej} onChange={(e) => setRej(e.target.value.replace(/[^\d,]/g, ''))} />
        </div>
        <div>
          <label className={label}>Private note</label>
          <input className={input} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      {tooMany && <p className="text-sm text-red-600">Valid plus rejected votes are more than accredited voters. Check the figures.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={declared} onChange={(e) => setDeclared(e.target.checked)} />
          Officially declared (show on the site)
        </label>
        <button
          type="button"
          disabled={!!busy}
          onClick={async () =>
            (await run(
              'area',
              { action: 'area_save', code, votes, registered: reg, accredited: acc, rejected: rej, note, declared },
              declared ? `${area.name} saved and shown on the site.` : `${area.name} saved (not shown until declared).`
            )) && onSaved()
          }
          className={`${btn} bg-blue-600 text-white ml-auto`}
        >
          {busy === 'area' ? 'Saving…' : `Save ${area.name}`}
        </button>
      </div>
    </div>
  );
}

function SeatsEntry({ d, busy, run }: { d: Detail; busy: string; run: Run }) {
  const cs = [...d.contenders].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const [seats, setSeats] = useState<Record<string, string>>(() => Object.fromEntries(cs.map((c) => [c.id, String(c.seats || '')])));
  useEffect(() => setSeats(Object.fromEntries(cs.map((c) => [c.id, String(c.seats || '')]))), [d.summary.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const sum = sumOf(seats);
  return (
    <section className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 space-y-3">
      <h2 className="font-black">
        Seats won · {sum} of {d.race.total_seats ?? '?'} declared
      </h2>
      {cs.length === 0 && <p className="text-sm text-amber-700">Add the parties first.</p>}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {cs.map((c) => (
          <label key={c.id} className="flex items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-800 px-2 py-1.5">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c.color || '#64748b' }} />
            <span className="text-sm font-bold flex-1 truncate">{c.party_short || c.name}</span>
            <input
              className={input + ' w-24 text-right tabular-nums'}
              inputMode="numeric"
              value={seats[c.id] ?? ''}
              onChange={(e) => setSeats((v) => ({ ...v, [c.id]: e.target.value.replace(/\D/g, '') }))}
            />
          </label>
        ))}
      </div>
      {d.race.total_seats != null && sum > d.race.total_seats && <p className="text-sm text-red-600">That is more than the {d.race.total_seats} seats.</p>}
      <button type="button" disabled={!!busy || cs.length === 0} onClick={() => run('seats', { action: 'seats_save', seats }, 'Seats saved and shown on the site.')} className={`${btn} bg-blue-600 text-white`}>
        Save seats
      </button>
    </section>
  );
}

function NewRace({ elections, onCreate }: { elections: any[]; onCreate: (b: any) => void }) {
  const [x, setX] = useState({ election_id: elections[0]?.id || '', name: '', mode: 'votes', total_seats: '', area_label: 'States', areas: '', source_name: '', source_url: '' });
  const set = (p: Partial<typeof x>) => setX((v) => ({ ...v, ...p }));
  return (
    <section className="rounded-2xl bg-white dark:bg-gray-900 border-2 border-blue-500 p-4 space-y-3">
      <h2 className="font-black">New results page</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className={label}>Election (from the calendar)</label>
          <select className={input} value={x.election_id} onChange={(e) => set({ election_id: e.target.value })}>
            {elections.map((e) => (
              <option key={e.id} value={e.id}>
                {e.country}: {e.election_type} {e.election_date ? `(${e.election_date})` : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={label}>Page title</label>
          <input className={input} placeholder="e.g. Kenya 2027 Presidential Election" value={x.name} onChange={(e) => set({ name: e.target.value })} />
        </div>
        <div>
          <label className={label}>Type of results</label>
          <select className={input} value={x.mode} onChange={(e) => set({ mode: e.target.value })}>
            <option value="votes">Votes for each candidate, area by area (presidential, governorship)</option>
            <option value="seats">Seats won by each party (parliament)</option>
          </select>
        </div>
        {x.mode === 'seats' ? (
          <div>
            <label className={label}>Total seats</label>
            <input className={input} inputMode="numeric" value={x.total_seats} onChange={(e) => set({ total_seats: e.target.value })} />
          </div>
        ) : (
          <div>
            <label className={label}>Areas are called</label>
            <input className={input} placeholder="States, Counties, Regions…" value={x.area_label} onChange={(e) => set({ area_label: e.target.value })} />
          </div>
        )}
      </div>
      {x.mode === 'votes' && (
        <div>
          <label className={label}>Areas, one per line</label>
          <textarea rows={5} className={input} placeholder={'Nairobi\nMombasa\nKisumu'} value={x.areas} onChange={(e) => set({ areas: e.target.value })} />
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className={label}>Official source name</label>
          <input className={input} placeholder="e.g. IEBC" value={x.source_name} onChange={(e) => set({ source_name: e.target.value })} />
        </div>
        <div>
          <label className={label}>Official source link</label>
          <input className={input} placeholder="https://" value={x.source_url} onChange={(e) => set({ source_url: e.target.value })} />
        </div>
      </div>
      <button type="button" onClick={() => onCreate(x)} className={`${btn} bg-blue-600 text-white`}>
        Create (hidden until you show it)
      </button>
    </section>
  );
}
