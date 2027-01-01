import type { Metadata } from 'next';
import Link from 'next/link';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import { daysUntil, Election, getElections } from '@/lib/elections';
import TrackerFilter from '@/components/elections/TrackerFilter';
import ElectionPageFrame, { EndAd, InContentAd } from '@/components/elections/ElectionPageFrame';
import { flagFor } from '@/lib/flags';
import { publishedRaceSummaries, RaceSummary } from '@/lib/election-results';

export const revalidate = 300;

export const metadata: Metadata = {
  title: '2027 Global Elections Tracker: Nigeria, Africa and the World',
  description: 'Every major 2027 election in Nigeria, Africa, Europe, Asia, the Americas and Oceania: confirmed and provisional dates, what is at stake, results and Voxpolis coverage.',
  alternates: { canonical: '/elections' },
};

const SECTION: Record<string, { name: string; cls: string }> = {
  NG: { name: 'Nigeria', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
  AFRICA: { name: 'Africa', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  WORLD: { name: 'World', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300' },
};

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

interface Tile {
  country: string;
  slug: string | null;
  region: string;
  flag: string | null;
  live: boolean;
}

/** One tile per country: flag and name only; the country page has the details. */
function tilesFrom(list: Election[], liveIds: Set<string>): Tile[] {
  const seen = new Map<string, Tile>();
  list.forEach((e) => {
    const t = seen.get(e.country);
    if (t) {
      t.live = t.live || liveIds.has(e.id);
      return;
    }
    seen.set(e.country, {
      country: e.country,
      slug: e.country_slug || null,
      region: e.region || (e.section === 'WORLD' ? 'world' : 'africa'),
      flag: flagFor(e.country),
      live: liveIds.has(e.id),
    });
  });
  return Array.from(seen.values());
}

function FlagGrid({ tiles }: { tiles: Tile[] }) {
  return (
    <ul className="grid grid-cols-3 min-[480px]:grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 gap-3">
      {tiles.map((t) => {
        const inner = (
          <>
            {t.flag ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.flag} alt="" width={96} height={64} className="w-full aspect-[3/2] object-cover rounded-md ring-1 ring-black/10 dark:ring-white/10 group-hover:scale-[1.04] transition-transform" />
            ) : (
              <span className="w-full aspect-[3/2] rounded-md bg-gray-200 dark:bg-gray-800 flex items-center justify-center text-lg font-black text-gray-500">{t.country.slice(0, 2).toUpperCase()}</span>
            )}
            <span className="mt-2 block text-[13px] font-bold leading-tight text-gray-900 dark:text-white group-hover:underline">{t.country}</span>
            {t.live && <span className="absolute top-1.5 right-1.5 px-1.5 py-px rounded bg-red-600 text-white text-[10px] font-black uppercase">Live</span>}
          </>
        );
        return (
          <li key={t.country} data-region={t.region} data-country={t.slug || ''} data-name={t.country.toLowerCase()}>
            {t.slug ? (
              <Link href={`/elections/${t.slug}`} className="group relative block rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-2.5 text-center hover:border-blue-500 hover:shadow-sm">
                {inner}
              </Link>
            ) : (
              <span className="group relative block rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-2.5 text-center">{inner}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default async function ElectionsPage() {
  const all = await getElections();
  const upcoming = all.filter((e) => e.status !== 'held' && (daysUntil(e.election_date) ?? 1) >= 0);
  const past = all
    .filter((e) => !upcoming.includes(e))
    .sort((a, b) => (b.election_date || '').localeCompare(a.election_date || ''))
    .slice(0, 12);
  const races = await publishedRaceSummaries(60);
  const liveIds = new Set(races.filter((r) => r.status === 'counting').map((r) => r.electionId));
  // Soonest first, undated last
  const byDate = (a: Election, b: Election) => (a.election_date || '9999').localeCompare(b.election_date || '9999');
  const upTiles = tilesFrom([...upcoming].sort(byDate), liveIds);
  const pastTiles = tilesFrom(past, liveIds).filter((t) => !upTiles.some((u) => u.country === t.country));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Voxpolis 2027 Global Elections Tracker',
    itemListElement: upTiles.slice(0, 50).map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: `${t.country} elections 2027`,
      url: `https://www.voxpolis.app/elections/${t.slug || ''}`,
    })),
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="NG" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ElectionPageFrame section="ALL">
        <div className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-blue-700 dark:text-blue-400">Voxpolis project</p>
          <h1 className="text-3xl sm:text-4xl font-black">2027 Global Elections Tracker</h1>
          <p className="text-lg text-gray-600 dark:text-gray-300">
            Every major election in Nigeria, across Africa and around the world: when they are, what is at stake, results and our coverage.
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {upTiles.length} countries with elections coming up. Tap a flag for dates, candidates, polls and our coverage.
          </p>
          <TrackerFilter />
        </header>

        {races.some((r) => r.status === 'counting') && (
          <section className="space-y-3 rounded-2xl border-2 border-red-200 dark:border-red-900 bg-white dark:bg-gray-900 p-4">
            <h2 className="text-sm font-black uppercase tracking-[0.15em] text-red-600">Counting now</h2>
            <RaceLinks races={races.filter((r) => r.status === 'counting')} />
          </section>
        )}

        {upTiles.length === 0 ? (
          <p className="text-gray-500">No upcoming elections listed yet.</p>
        ) : (
          <section data-group className="space-y-3">
            <h2 className="text-sm font-black uppercase tracking-[0.15em] text-gray-500">Upcoming</h2>
            <FlagGrid tiles={upTiles} />
          </section>
        )}

        <InContentAd />

        {pastTiles.length > 0 && (
          <section data-group className="space-y-3 pt-4 border-t border-gray-200 dark:border-gray-800">
            <h2 className="text-sm font-black uppercase tracking-[0.15em] text-gray-500">Recent elections</h2>
            <FlagGrid tiles={pastTiles} />
          </section>
        )}

        <p id="tracker-empty" hidden className="text-gray-500">
          No country found. Try another name or region.
        </p>

        <p className="text-xs text-gray-500">
          Dates can change. We check each one against the electoral commission or official announcements, and against IFES ElectionGuide, NDI, OSCE/ODIHR and Futurelect. Spotted an error?{' '}
          <Link href="/corrections" className="underline">
            Tell us
          </Link>
          .
        </p>
          <EndAd />
        </div>
      </ElectionPageFrame>
      <Footer />
    </div>
  );
}
