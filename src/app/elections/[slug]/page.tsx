import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import Scoreboard from '@/components/elections/Scoreboard';
import { getRaceSummary, publishedRaceSummaries } from '@/lib/election-results';
import { getCountryPage, storiesForWords } from '@/lib/elections';
import { DEFAULT_OG_IMAGE } from '@/lib/site';
import CountryElections from '@/components/elections/CountryElections';
import ElectionPageFrame, { EndAd, InContentAd } from '@/components/elections/ElectionPageFrame';

// Rebuilt at most every 30 seconds; saving a result in the admin refreshes it at once.
export const revalidate = 30;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const s = await getRaceSummary(params.slug, 30);
  if (!s) {
    // Not a results page: maybe a country page (/elections/kenya)
    const c = await getCountryPage(params.slug);
    if (!c) return { title: 'Elections' };
    const next = c.elections.find((e) => e.status === 'upcoming');
    const title = `${c.country.name} elections 2027: dates, candidates and results`;
    const desc = `${c.country.name} elections in 2027${next ? `: ${next.election_type}, ${next.election_date || next.date_note || 'date to be confirmed'}` : ''}. Dates, candidates, polls, official sources and Voxpolis coverage.`;
    return {
      title,
      description: desc.slice(0, 158),
      alternates: { canonical: `/elections/${c.country.slug}` },
      // Short pages (no write-up yet) stay out of Google until you switch on the full page for that country.
      robots: c.country.full_page ? undefined : { index: false, follow: true },
      openGraph: { title, description: desc.slice(0, 158), url: `/elections/${c.country.slug}`, images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }] },
    };
  }
  const what = s.status === 'final' ? 'Final results' : s.status === 'counting' ? 'Live results' : 'Results';
  const desc =
    s.mode === 'votes'
      ? `${what}: ${s.name}. Votes for every candidate, state-by-state winners, turnout and the latest official declarations.`
      : `${what}: ${s.name}. Seats won by each party, as officially declared.`;
  return {
    title: `${s.name}: ${what}`,
    description: desc.slice(0, 158),
    alternates: { canonical: `/elections/${s.slug}` },
    openGraph: { title: `${s.name}: ${what}`, description: desc.slice(0, 158), url: `/elections/${s.slug}`, images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }] },
  };
}

export default async function RaceResultsPage({ params }: { params: { slug: string } }) {
  const found = await getRaceSummary(params.slug, 30);
  if (!found) return CountryPage({ slug: params.slug });
  const s = found!;
  const siblings = (await publishedRaceSummaries(30)).filter((r) => r.electionId === s.electionId && r.slug !== s.slug);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="NG" />
      <ElectionPageFrame section="NG" wide>
        <div className="space-y-6">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500">
          <Link href="/elections" className="hover:underline">
            Elections
          </Link>{' '}
          › Results
        </nav>
        <h1 className="text-3xl sm:text-4xl font-black leading-tight">{s.name}</h1>
        {siblings.length > 0 && (
          <nav aria-label="Other results" className="flex flex-wrap gap-2">
            <span className="px-3 py-1.5 rounded-full text-sm font-bold bg-gray-900 text-white dark:bg-white dark:text-gray-900">{s.name.replace(/^.*?\d{4}\s*/, '') || s.name}</span>
            {siblings.map((r) => (
              <Link key={r.slug} href={`/elections/${r.slug}`} className="px-3 py-1.5 rounded-full text-sm font-bold bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-blue-500">
                {r.name.replace(/^.*?\d{4}\s*/, '') || r.name}
              </Link>
            ))}
          </nav>
        )}
        <Scoreboard initial={s} midAd={<InContentAd section="NG" />} />
        <EndAd section="NG" />
        </div>
      </ElectionPageFrame>
      <Footer />
    </div>
  );
}

async function CountryPage({ slug }: { slug: string }) {
  const c = await getCountryPage(slug);
  if (!c) notFound();
  const { country, elections, polls } = c!;
  const ids = new Set(elections.map((e) => e.id));
  const [races, stories] = await Promise.all([publishedRaceSummaries(30), storiesForWords(country.keywords?.length ? country.keywords : [country.name], 8)]);
  const mine = races.filter((r) => ids.has(r.electionId));
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '2027 Global Elections Tracker', item: 'https://www.voxpolis.app/elections' },
      { '@type': 'ListItem', position: 2, name: `${country.name} elections 2027`, item: `https://www.voxpolis.app/elections/${country.slug}` },
    ],
  };
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="NG" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ElectionPageFrame section={country.section}>
        <CountryElections country={country} elections={elections} polls={polls} races={mine} stories={stories} midAd={<InContentAd section={country.section} />} />
        <EndAd section={country.section} />
      </ElectionPageFrame>
      <Footer />
    </div>
  );
}
