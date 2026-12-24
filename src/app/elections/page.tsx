import type { Metadata } from 'next';
import Link from 'next/link';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import { articlePath } from '@/lib/paths';
import { daysUntil, Election, ElectionStory, formatElectionDate, getElections, storiesFor } from '@/lib/elections';
import { publishedRaceSummaries, RaceSummary } from '@/lib/election-results';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Elections Calendar: Nigeria, Africa and the World',
  description: 'Upcoming elections in Nigeria, across Africa and around the world: dates, what is at stake, and Voxpolis coverage. Updated by our editor.',
  alternates: { canonical: '/elections' },
};

const SECTION: Record<string, { name: string; cls: string }> = {
  NG: { name: 'Nigeria', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
  AFRICA: { name: 'Africa', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  WORLD: { name: 'World', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300' },
};

function Countdown({ days }: { days: number | null }) {
  if (days == null) return null;
  if (days === 0) return <span className="font-bold text-red-600">Today</span>;
  if (days < 0) return null;
  return (
    <span className="font-bold text-gray-900 dark:text-white tabular-nums">
      {days} day{days === 1 ? '' : 's'} to go
    </span>
  );
}

function RaceLinks({ races }: { races: RaceSummary[] }) {
  if (!races.length) return null;
  return (
    <div className="space-y-2">
      {races.map((r) => {
        const lead = r.contenders[0];
        const started = r.status !== 'none' && (r.mode === 'seats' ? r.declaredSeats > 0 : r.declaredAreas > 0);
        return (
          <Link
            key={r.slug}
            href={`/elections/${r.slug}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-gray-200 dark:border-gray-800 px-3 py-2 hover:border-blue-500"
          >
            {r.status === 'counting' ? (
              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-black uppercase">Live</span>
            ) : r.status === 'final' ? (
              <span className="px-2 py-0.5 rounded-full bg-gray-900 text-white dark:bg-white dark:text-gray-900 text-[11px] font-black uppercase">Final</span>
            ) : null}
            <span className="font-bold text-sm">{r.name.replace(/^.*?\d{4}\s*/, '') || r.name}</span>
            {started && lead && (
              <span className="text-sm text-gray-600 dark:text-gray-400">
                <span className="inline-block w-2 h-2 rounded-full mr-1 align-middle" style={{ background: lead.color }} />
                {lead.short || lead.name} {r.mode === 'seats' ? `${lead.seats} seats` : `${lead.pct}%`} ·{' '}
                {r.mode === 'seats' ? `${r.declaredSeats} of ${r.totalSeats} seats declared` : `${r.declaredAreas} of ${r.totalAreas} ${r.areaLabel.toLowerCase()}`}
              </span>
            )}
            <span className="ml-auto text-sm font-bold text-blue-700 dark:text-blue-400">{started ? 'Results →' : 'Results page →'}</span>
          </Link>
        );
      })}
    </div>
  );
}

function Card({ e, stories, races = [] }: { e: Election; stories: ElectionStory[]; races?: RaceSummary[] }) {
  const days = daysUntil(e.election_date);
  const s = SECTION[e.section] || SECTION.WORLD;
  return (
    <li id={e.id} className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-3 scroll-mt-24">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`px-2 py-0.5 rounded-full font-bold ${s.cls}`}>{s.name}</span>
        {e.status === 'postponed' && <span className="px-2 py-0.5 rounded-full font-bold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300">Postponed</span>}
        {e.status === 'held' && <span className="px-2 py-0.5 rounded-full font-bold bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">Held</span>}
        <span className="ml-auto text-sm">
          <Countdown days={e.status === 'upcoming' ? days : null} />
        </span>
      </div>
      <div>
        <h2 className="text-xl font-black leading-snug text-gray-900 dark:text-white">
          {e.country}: {e.election_type}
        </h2>
        <p className="text-sm font-semibold text-gray-600 dark:text-gray-400 mt-0.5">{formatElectionDate(e)}</p>
      </div>
      {e.stakes && <p className="text-[15px] leading-relaxed text-gray-800 dark:text-gray-200">{e.stakes}</p>}
      <RaceLinks races={races} />
      {e.result && (
        <p className="text-[15px] leading-relaxed text-gray-800 dark:text-gray-200">
          <strong>Result: </strong>
          {e.result}
        </p>
      )}
      {stories.length > 0 && (
        <div className="border-t border-gray-100 dark:border-gray-800 pt-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">Our coverage</p>
          <ul className="space-y-1">
            {stories.map((st) => (
              <li key={st.slug}>
                <Link href={articlePath(st)} className="text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline">
                  {st.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {e.source_url && (
        <p className="text-xs text-gray-500">
          Date source:{' '}
          <a href={e.source_url} target="_blank" rel="noopener" className="underline">
            {e.source_name || new URL(e.source_url).hostname.replace(/^www\./, '')}
          </a>
        </p>
      )}
    </li>
  );
}

export default async function ElectionsPage({ searchParams }: { searchParams?: { section?: string } }) {
  const sp = searchParams || {};
  const filter = ['NG', 'AFRICA', 'WORLD'].includes(sp.section || '') ? sp.section : '';
  const all = (await getElections()).filter((e) => !filter || e.section === filter);
  const upcoming = all.filter((e) => e.status !== 'held' && (daysUntil(e.election_date) ?? 1) >= 0);
  const past = all
    .filter((e) => !upcoming.includes(e))
    .sort((a, b) => (b.election_date || '').localeCompare(a.election_date || ''))
    .slice(0, 12);
  const stories = await Promise.all([...upcoming, ...past].map((e) => storiesFor(e)));
  const storyOf = new Map([...upcoming, ...past].map((e, i) => [e.id, stories[i]]));
  const races = await publishedRaceSummaries(60);
  const racesOf = (id: string) => races.filter((r) => r.electionId === id);

  // Group upcoming by month
  const groups = new Map<string, Election[]>();
  upcoming.forEach((e) => {
    const key = e.election_date ? new Date(`${e.election_date}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'Date to be announced';
    groups.set(key, [...(groups.get(key) || []), e]);
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Voxpolis elections calendar',
    itemListElement: upcoming.slice(0, 30).map((e, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: `${e.country}: ${e.election_type}${e.election_date ? ` (${e.election_date})` : ''}`,
      url: `https://www.voxpolis.app/elections#${e.id}`,
    })),
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="NG" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-10 space-y-8">
        <header className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-black">Elections calendar</h1>
          <p className="text-lg text-gray-600 dark:text-gray-300">
            Upcoming elections in Nigeria, across Africa and around the world: when they are, what is at stake, and our latest coverage.
          </p>
          <nav aria-label="Filter elections" className="flex flex-wrap gap-2 pt-1">
            {[['', 'All'], ['NG', 'Nigeria'], ['AFRICA', 'Africa'], ['WORLD', 'World']].map(([v, l]) => (
              <Link
                key={l}
                href={v ? `/elections?section=${v}` : '/elections'}
                className={`px-3 py-1.5 rounded-full text-sm font-bold border ${filter === v ? 'bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-gray-900' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-blue-500'}`}
              >
                {l}
              </Link>
            ))}
          </nav>
        </header>

        {races.some((r) => r.status === 'counting') && (
          <section className="space-y-3 rounded-2xl border-2 border-red-200 dark:border-red-900 bg-white dark:bg-gray-900 p-4">
            <h2 className="text-sm font-black uppercase tracking-[0.15em] text-red-600">Counting now</h2>
            <RaceLinks races={races.filter((r) => r.status === 'counting')} />
          </section>
        )}

        {upcoming.length === 0 ? (
          <p className="text-gray-500">No upcoming elections listed yet.</p>
        ) : (
          Array.from(groups.entries()).map(([month, list]) => (
            <section key={month} className="space-y-3">
              <h2 className="text-sm font-black uppercase tracking-[0.15em] text-gray-500">{month}</h2>
              <ul className="space-y-4">
                {list.map((e) => (
                  <Card key={e.id} e={e} stories={storyOf.get(e.id) || []} races={racesOf(e.id)} />
                ))}
              </ul>
            </section>
          ))
        )}

        {past.length > 0 && (
          <section className="space-y-3 pt-4 border-t border-gray-200 dark:border-gray-800">
            <h2 className="text-sm font-black uppercase tracking-[0.15em] text-gray-500">Recent elections</h2>
            <ul className="space-y-4">
              {past.map((e) => (
                <Card key={e.id} e={e} stories={storyOf.get(e.id) || []} races={racesOf(e.id)} />
              ))}
            </ul>
          </section>
        )}

        <p className="text-xs text-gray-500">
          Dates can change. We check them against electoral commissions and official announcements. Spotted an error?{' '}
          <Link href="/corrections" className="underline">
            Tell us
          </Link>
          .
        </p>
      </main>
      <Footer />
    </div>
  );
}
