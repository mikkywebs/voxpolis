import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import Scoreboard from '@/components/elections/Scoreboard';
import { getRaceSummary, publishedRaceSummaries } from '@/lib/election-results';

// Rebuilt at most every 30 seconds; saving a result in the admin refreshes it at once.
export const revalidate = 30;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const s = await getRaceSummary(params.slug, 30);
  if (!s) return { title: 'Election results' };
  const what = s.status === 'final' ? 'Final results' : s.status === 'counting' ? 'Live results' : 'Results';
  const desc =
    s.mode === 'votes'
      ? `${what}: ${s.name}. Votes for every candidate, state-by-state winners, turnout and the latest official declarations.`
      : `${what}: ${s.name}. Seats won by each party, as officially declared.`;
  return {
    title: `${s.name}: ${what}`,
    description: desc.slice(0, 158),
    alternates: { canonical: `/elections/${s.slug}` },
    openGraph: { title: `${s.name}: ${what}`, description: desc.slice(0, 158), url: `/elections/${s.slug}` },
  };
}

export default async function RaceResultsPage({ params }: { params: { slug: string } }) {
  const found = await getRaceSummary(params.slug, 30);
  if (!found) notFound();
  const s = found!;
  const siblings = (await publishedRaceSummaries(30)).filter((r) => r.electionId === s.electionId && r.slug !== s.slug);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="NG" />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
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
        <Scoreboard initial={s} />
      </main>
      <Footer />
    </div>
  );
}
