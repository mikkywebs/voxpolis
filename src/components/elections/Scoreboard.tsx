'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import type { RaceSummary } from '@/lib/election-results';

const fmt = (n: number) => n.toLocaleString('en-GB');
const timeOf = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) + ' WAT';

function StatusPill({ s }: { s: RaceSummary }) {
  if (s.status === 'counting')
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-600 text-white text-xs font-black uppercase tracking-wider">
        <span className="w-2 h-2 rounded-full bg-white animate-pulse" aria-hidden="true" /> Live · Counting
      </span>
    );
  if (s.status === 'final') return <span className="px-2.5 py-1 rounded-full bg-gray-900 text-white dark:bg-white dark:text-gray-900 text-xs font-black uppercase tracking-wider">Final result</span>;
  return <span className="px-2.5 py-1 rounded-full bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300 text-xs font-black uppercase tracking-wider">Results not started</span>;
}

function Tile({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-3">
      <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{k}</div>
      <div className="text-2xl font-black tabular-nums leading-tight">{v}</div>
      {sub && <div className="text-xs text-gray-500">{sub}</div>}
    </div>
  );
}

export default function Scoreboard({ initial, compact = false, midAd }: { initial: RaceSummary; compact?: boolean; midAd?: ReactNode }) {
  const [s, setS] = useState(initial);
  const [showAll, setShowAll] = useState(false);

  // While counting, refresh every 30 seconds (and when the reader comes back to the tab).
  useEffect(() => {
    if (s.status !== 'counting') return;
    let alive = true;
    const load = () =>
      fetch(`/api/elections/results?race=${encodeURIComponent(s.slug)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => alive && d?.summary && setS(d.summary))
        .catch(() => {});
    const t = setInterval(load, 30_000);
    const vis = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', vis);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [s.slug, s.status]);

  const started = s.status !== 'none' && (s.mode === 'seats' ? s.declaredSeats > 0 : s.declaredAreas > 0);
  const lead = s.contenders[0];
  const second = s.contenders[1];
  const list = compact ? s.contenders.slice(0, 3) : showAll ? s.contenders : s.contenders.slice(0, 6);

  return (
    <section aria-label={`${s.name} results`} className="space-y-5 font-sans">
      <div className="flex flex-wrap items-center gap-3">
        <StatusPill s={s} />
        {started && <span className="text-sm text-gray-600 dark:text-gray-400">Last updated {timeOf(s.updatedAt)}</span>}
      </div>

      {s.status === 'final' && s.finalNote && (
        <p className="rounded-xl bg-gray-900 text-white dark:bg-white dark:text-gray-900 px-4 py-3 font-bold">{s.finalNote}</p>
      )}

      {/* ---------- Headline numbers ---------- */}
      {!compact && started && s.mode === 'votes' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Tile k={`${s.areaLabel} declared`} v={`${s.declaredAreas} of ${s.totalAreas}`} />
          <Tile k="Valid votes counted" v={fmt(s.totalVotes)} />
          <Tile k="Turnout" v={s.turnout != null ? `${s.turnout}%` : '—'} sub={s.accredited ? `${fmt(s.accredited)} accredited` : undefined} />
          <Tile k="Lead" v={lead && second ? fmt(lead.votes - second.votes) : '—'} sub={lead && second ? `${lead.short || lead.name} over ${second.short || second.name}` : undefined} />
        </div>
      )}
      {!compact && started && s.mode === 'seats' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Tile k="Seats declared" v={`${s.declaredSeats} of ${s.totalSeats ?? '—'}`} />
          <Tile k="Majority" v={s.majority != null ? `${s.majority} seats` : '—'} />
          <Tile k="Largest party" v={lead && lead.seats > 0 ? `${lead.short || lead.name}` : '—'} sub={lead && lead.seats > 0 ? `${lead.seats} seats` : undefined} />
        </div>
      )}

      {/* ---------- Seats bar ---------- */}
      {s.mode === 'seats' && s.totalSeats ? (
        <div>
          <div className="relative h-8 rounded-lg overflow-hidden bg-gray-200 dark:bg-gray-800 flex" role="img" aria-label="Seats won by each party">
            {s.contenders
              .filter((c) => c.seats > 0)
              .map((c) => (
                <div key={c.id} style={{ width: `${(c.seats / s.totalSeats!) * 100}%`, background: c.color }} title={`${c.short || c.name}: ${c.seats}`} />
              ))}
            {s.majority && <div className="absolute top-0 bottom-0 w-0.5 bg-gray-900 dark:bg-white" style={{ left: `${(s.majority / s.totalSeats) * 100}%` }} aria-hidden="true" />}
          </div>
          <p className="text-xs text-gray-500 mt-1">Line marks a majority ({s.majority} seats).</p>
        </div>
      ) : null}

      {/* ---------- Leaderboard ---------- */}
      <ol className="space-y-2">
        {list.map((c, i) => {
          const val = s.mode === 'seats' ? c.seats : c.votes;
          const width = s.mode === 'seats' ? (s.totalSeats ? (c.seats / s.totalSeats) * 100 : 0) : c.pct;
          return (
            <li key={c.id} className="rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-3">
              <div className="flex items-center gap-3">
                <span className="w-6 text-center font-black text-gray-400 tabular-nums">{started ? i + 1 : ''}</span>
                {c.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.photo} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" style={{ boxShadow: `0 0 0 2px ${c.color}` }} />
                ) : (
                  <span className="w-10 h-10 rounded-full shrink-0 grid place-items-center text-white text-[11px] font-black" style={{ background: c.color }}>
                    {(c.short || c.name).slice(0, 4)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold leading-tight truncate">{c.name}</div>
                  <div className="text-xs text-gray-500 truncate">{[c.short, c.party].filter(Boolean).join(' · ')}</div>
                </div>
                {started && (
                  <div className="text-right">
                    <div className="text-lg font-black tabular-nums leading-tight">{s.mode === 'seats' ? `${val} seats` : fmt(val)}</div>
                    {s.mode === 'votes' && <div className="text-sm font-bold tabular-nums" style={{ color: c.color }}>{c.pct}%</div>}
                  </div>
                )}
              </div>
              {started && (
                <>
                  <div className="mt-2 h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, width)}%`, background: c.color }} />
                  </div>
                  {s.mode === 'votes' && !compact && (
                    <div className="mt-1.5 flex flex-wrap gap-x-4 text-xs text-gray-600 dark:text-gray-400">
                      <span>
                        Won <strong>{c.areasWon}</strong> {s.areaLabel.toLowerCase()}
                      </span>
                      {s.showQuarterRule && (
                        <span>
                          25%+ in <strong>{c.quarterAreas}</strong> of {s.totalAreas}
                        </span>
                      )}
                    </div>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
      {!compact && s.contenders.length > 6 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="text-sm font-bold text-blue-700 dark:text-blue-400 hover:underline">
          {showAll ? 'Show fewer' : `Show all ${s.contenders.length} ${s.mode === 'seats' ? 'parties' : 'candidates'}`}
        </button>
      )}

      {/* Ad between the leaderboard and the state-by-state results */}
      {!compact && midAd}

      {/* ---------- State by state ---------- */}
      {!compact && s.mode === 'votes' && s.areas.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-black">{s.areaLabel} by {s.areaLabel === 'States' ? 'state' : 'area'}</h2>
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5" role="list" aria-label="Winner in each area">
            {s.areas.map((a) => (
              <div
                key={a.code}
                role="listitem"
                title={a.winner ? `${a.name}: ${a.winner.short || a.winner.name} ${a.winner.pct}%` : `${a.name}: awaiting result`}
                className={`rounded-md px-1.5 py-2 text-center text-[11px] font-bold leading-tight ${a.winner ? 'text-white' : 'bg-gray-200 text-gray-500 dark:bg-gray-800 dark:text-gray-400'}`}
                style={a.winner ? { background: a.winner.color } : undefined}
              >
                {a.name}
              </div>
            ))}
          </div>
          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-900 text-left text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-3 py-2">{s.areaLabel === 'States' ? 'State' : 'Area'}</th>
                  <th className="px-3 py-2">Winner</th>
                  <th className="px-3 py-2 text-right">Share</th>
                  <th className="px-3 py-2 text-right">Margin</th>
                  <th className="px-3 py-2 text-right">Valid votes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-950">
                {s.areas.map((a) => (
                  <tr key={a.code}>
                    <td className="px-3 py-2 font-semibold">{a.name}</td>
                    {a.declared && a.winner ? (
                      <>
                        <td className="px-3 py-2">
                          <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle" style={{ background: a.winner.color }} />
                          {a.winner.short || a.winner.name}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{a.winner.pct}%</td>
                        <td className="px-3 py-2 text-right tabular-nums">{a.margin != null ? `${a.margin} pts` : '—'}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(a.total)}</td>
                      </>
                    ) : (
                      <td colSpan={4} className="px-3 py-2 text-gray-500">
                        {a.declared ? 'Tied' : 'Awaiting result'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!compact && (
        <div className="text-xs text-gray-500 space-y-1.5 border-t border-gray-200 dark:border-gray-800 pt-3">
          <p>
            Figures are entered by the Voxpolis editor from official declarations
            {s.sourceName ? ` by ${s.sourceName}` : ''}. They are provisional until the official final result is announced. We do not project winners.
            {s.sourceUrl && (
              <>
                {' '}
                <a href={s.sourceUrl} target="_blank" rel="noopener" className="underline">
                  Official source
                </a>
                .
              </>
            )}
          </p>
          {s.showQuarterRule && (
            <p>
              &quot;25%+&quot; counts the states (and the FCT) where a candidate won at least a quarter of the valid votes. Under section 134(2) of
              Nigeria&apos;s Constitution, a candidate is declared elected with the highest number of votes and at least one-quarter of the votes in
              each of at least two-thirds of all the states and the Federal Capital Territory, Abuja.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
