import type { Metadata } from 'next';
import Link from 'next/link';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import { Reminder, ReaderPaywall } from '@/components/book/ReaderPaywall';
import { BOOK, getBookSettings, naira, salesAllowed } from '@/lib/book';
import { SITE_URL } from '@/lib/site';
import { SAMPLE_CHUNKS } from './sample-content';

export const revalidate = 3600;

const TITLE = "Free Chapters: Who Holds Africa's Critical Minerals, and Why It Matters";
const DESC =
  "Read the summary and first two chapters of The New Scramble for Africa free: Africa's share of cobalt, platinum and bauxite, the US-China race, and 20 key numbers.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | Voxpolis` },
  description: DESC,
  alternates: { canonical: `${BOOK.slug}/read` },
  openGraph: { type: 'article', url: `${BOOK.slug}/read`, title: TITLE, description: DESC, images: [{ url: BOOK.shareImage, width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC, images: [BOOK.shareImage] },
};

const REMINDERS: Record<string, string> = {
  summary: 'That was the whole guide in ten points. The full version explains each one, country by country.',
  numbers: 'Every number here is explained, with sources, in the full guide.',
  ch1a: 'Prices, deals and rivals are covered in depth for 20 countries.',
  ch1b: 'Chapter 4 profiles 20 countries, each with what to watch in 2027.',
  ch2a: 'Next: ten minerals explained, from cobalt to rare earths.',
};

export default async function ReadPage() {
  const s = await getBookSettings();
  const p = {
    open: salesAllowed(s) && !!s.file_path,
    ngn: naira(s.price_naira),
    usd: s.usd_rate > 0 ? `$${Math.max(1, Math.round(s.price_naira / s.usd_rate))}` : null,
    pages: BOOK.pages,
  };
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: TITLE,
    description: DESC,
    image: `${SITE_URL}${BOOK.shareImage}`,
    datePublished: '2027-01-01',
    author: { '@type': 'Organization', name: 'Voxpolis', url: SITE_URL },
    publisher: { '@type': 'Organization', name: 'Voxpolis', url: SITE_URL },
    isPartOf: { '@type': 'Book', name: BOOK.title, url: `${SITE_URL}${BOOK.slug}` },
    isAccessibleForFree: true,
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ArticleChrome countryCode="AFRICA" />
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 pb-28">
        <header className="flex gap-4 sm:gap-6 items-center mb-6 font-sans">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BOOK.coverSmall} alt="" width={90} height={127} className="w-20 sm:w-24 h-auto rounded shadow-lg shrink-0" />
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-red-600">Free preview · {BOOK.edition}</p>
            <h1 className="text-xl sm:text-2xl font-black leading-tight text-[#0f1e3d] dark:text-white">The New Scramble for Africa: Minerals, Money and the Fight Between the US and China</h1>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              The summary and first two chapters, free to read. <Link href={BOOK.slug} className="underline font-bold">About the guide</Link>
            </p>
          </div>
        </header>

        <Reminder p={p} text="Read the first two chapters free, or skip ahead:" />

        <article className="vx-book">
          {SAMPLE_CHUNKS.map((c, i) => (
            <div key={c.id}>
              <div dangerouslySetInnerHTML={{ __html: c.html }} className={i ? 'mt-10' : ''} />
              {REMINDERS[c.id] && <Reminder p={p} text={REMINDERS[c.id]} />}
            </div>
          ))}
        </article>

        <div className="mt-10">
          <ReaderPaywall p={p} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
