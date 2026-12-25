import type { ReactNode } from 'react';
import Link from 'next/link';
import { articlePath } from '@/lib/paths';
import { DATE_STATUS, daysUntil, Election, ElectionCountry, ElectionPoll, ElectionStory, formatElectionDate, REGIONS } from '@/lib/elections';
import type { RaceSummary } from '@/lib/election-results';

const fmtDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * One country's election page: dates and status, results, candidates, polls, documents,
 * the electoral commission and Voxpolis coverage. Each section shows only when it has content.
 */
export default function CountryElections({
  country,
  elections,
  polls,
  races,
  stories,
  midAd,
}: {
  country: ElectionCountry;
  elections: Election[];
  polls: ElectionPoll[];
  races: RaceSummary[];
  stories: ElectionStory[];
  midAd?: ReactNode; // ad placed after the election dates
}) {
  const upcoming = elections.filter((e) => e.status !== 'held' && (daysUntil(e.election_date) ?? 1) >= 0);
  const next = upcoming[0];
  const days = next ? daysUntil(next.election_date) : null;
  const region = REGIONS.find((r) => r.key === country.region)?.name;
  const ballot = races.filter((r) => r.mode === 'votes' && r.status === 'none' && r.contenders.length > 0);
  const resultRaces = races.filter((r) => r.status !== 'none');
  const docs = (country.documents || []).filter((d) => d?.url && d?.label);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500">
          <Link href="/elections" className="hover:underline">
            2027 Global Elections Tracker
          </Link>{' '}
          › {region} › {country.name}
        </nav>
        <h1 className="text-3xl sm:text-4xl font-black leading-tight">{country.name} elections 2027</h1>
        {country.intro && <p className="text-lg leading-relaxed text-gray-700 dark:text-gray-300">{country.intro}</p>}
      </header>

      {next && (
        <section aria-label="Next election" className="rounded-2xl bg-gray-900 text-white dark:bg-white dark:text-gray-900 p-5 sm:p-6 flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-[0.15em] opacity-70">Next election</p>
            <p className="text-xl sm:text-2xl font-black leading-snug">{next.election_type}</p>
            <p className="text-sm font-semibold opacity-80 mt-0.5">{formatElectionDate(next)}</p>
          </div>
          {days != null && days >= 0 && (
            <div className="text-center">
              <div className="text-4xl font-black tabular-nums leading-none">{days}</div>
              <div className="text-xs font-bold uppercase tracking-wider opacity-70">day{days === 1 ? '' : 's'} to go</div>
            </div>
          )}
        </section>
      )}

      {resultRaces.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-black">Results</h2>
          <ul className="space-y-2">
            {resultRaces.map((r) => {
              const lead = r.contenders[0];
              return (
                <li key={r.slug}>
                  <Link href={`/elections/${r.slug}`} className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 hover:border-blue-500">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-black uppercase ${r.status === 'counting' ? 'bg-red-600 text-white' : 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'}`}>
                      {r.status === 'counting' ? 'Live' : 'Final'}
                    </span>
                    <span className="font-bold">{r.name}</span>
                    {lead && (
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        <span className="inline-block w-2 h-2 rounded-full mr-1 align-middle" style={{ background: lead.color }} />
                        {lead.short || lead.name} {r.mode === 'seats' ? `${lead.seats} seats` : `${lead.pct}%`}
                      </span>
                    )}
                    <span className="ml-auto text-sm font-bold text-blue-700 dark:text-blue-400">Full results →</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-black">Election dates</h2>
        <ul className="space-y-3">
          {elections.map((e) => (
            <li key={e.id} className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold">{e.election_type}</h3>
                {e.status === 'upcoming' && e.date_status && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${DATE_STATUS[e.date_status].cls}`} title={DATE_STATUS[e.date_status].hint}>
                    {DATE_STATUS[e.date_status].name}
                  </span>
                )}
                {e.status === 'postponed' && <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">Postponed</span>}
                {e.status === 'held' && <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-700">Held</span>}
              </div>
              <p className="text-sm font-semibold text-gray-600 dark:text-gray-400">{formatElectionDate(e)}</p>
              {e.stakes && <p className="text-[15px] leading-relaxed text-gray-800 dark:text-gray-200">{e.stakes}</p>}
              {e.result && (
                <p className="text-[15px]">
                  <strong>Result: </strong>
                  {e.result}
                </p>
              )}
              {e.source_url && (
                <p className="text-xs text-gray-500">
                  Source:{' '}
                  <a href={e.source_url} target="_blank" rel="noopener" className="underline">
                    {e.source_name || new URL(e.source_url).hostname.replace(/^www\./, '')}
                  </a>
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      {midAd}

      {ballot.map((r) => (
        <section key={r.slug} className="space-y-3">
          <h2 className="text-xl font-black">On the ballot: {r.name.replace(/^.*?\d{4}\s*/, '')}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {r.contenders.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-3 py-2">
                <span className="w-9 h-9 rounded-full shrink-0 grid place-items-center text-white text-[10px] font-black" style={{ background: c.color }}>
                  {(c.short || c.name).slice(0, 4)}
                </span>
                <span className="min-w-0">
                  <span className="block font-bold truncate">{c.name}</span>
                  <span className="block text-xs text-gray-500 truncate">{[c.short, c.party].filter(Boolean).join(' · ')}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {polls.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-black">Opinion polls</h2>
          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-900 text-left text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-3 py-2">Pollster</th>
                  <th className="px-3 py-2">Fieldwork to</th>
                  <th className="px-3 py-2 text-right">Sample</th>
                  <th className="px-3 py-2">Results</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-950">
                {polls.map((p) => (
                  <tr key={p.id} className="align-top">
                    <td className="px-3 py-2 font-semibold">
                      {p.source_url ? (
                        <a href={p.source_url} target="_blank" rel="noopener" className="underline">
                          {p.pollster}
                        </a>
                      ) : (
                        p.pollster
                      )}
                      {p.method && <span className="block text-xs font-normal text-gray-500">{p.method}</span>}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(p.fieldwork_end)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.sample ? p.sample.toLocaleString('en-GB') : '—'}</td>
                    <td className="px-3 py-2">
                      {[...(p.results || [])]
                        .sort((a, b) => b.pct - a.pct)
                        .map((x) => `${x.name} ${x.pct}%`)
                        .join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500">Polls are snapshots, not predictions. We list only named pollsters that publish their dates, sample size and method.</p>
        </section>
      )}

      {stories.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-black">Campaign coverage from Voxpolis</h2>
          <ul className="space-y-2">
            {stories.map((st) => (
              <li key={st.slug}>
                <Link href={articlePath(st)} className="font-semibold text-blue-700 dark:text-blue-400 hover:underline">
                  {st.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(docs.length > 0 || country.commission_url || country.commission_name) && (
        <section className="space-y-3">
          <h2 className="text-xl font-black">Official sources</h2>
          <ul className="space-y-1.5 text-[15px]">
            {(country.commission_url || country.commission_name) && (
              <li>
                Electoral commission:{' '}
                {country.commission_url ? (
                  <a href={country.commission_url} target="_blank" rel="noopener" className="font-semibold underline">
                    {country.commission_name || new URL(country.commission_url).hostname}
                  </a>
                ) : (
                  <span className="font-semibold">{country.commission_name}</span>
                )}
              </li>
            )}
            {docs.map((d) => (
              <li key={d.url}>
                <a href={d.url} target="_blank" rel="noopener" className="font-semibold underline">
                  {d.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
