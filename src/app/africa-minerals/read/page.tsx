import type { Metadata } from 'next';
import Link from 'next/link';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import { BookAnimator, Reminder, ReaderPaywall } from '@/components/book/ReaderPaywall';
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

const REMINDERS: Record<string, { hook: string; text: string; cta: string }> = {
  summary: { hook: 'Did you know?', text: 'Each of these ten points has its own chapter, with leaders, deals and data.', cta: 'Unlock the chapters' },
  numbers: { hook: 'Behind every number', text: 'Who signed the deal, who gained, who lost: the full report tells the story behind each figure.', cta: 'See the full story' },
  ch1a: { hook: 'Did you know?', text: 'Zambia said no to a US$2 billion aid-for-minerals offer in 2026. Find out why in the Zambia profile.', cta: 'Read the Zambia profile' },
  ch1b: { hook: '20 countries, one race', text: 'From Kinshasa to Abuja and Conakry: what each government is doing with its minerals, and what to watch in 2027.', cta: 'Get all 20 profiles' },
  ch2a: { hook: 'Coming up in the full report', text: 'Ten minerals explained, from cobalt to rare earths, and the deal checklist that tells a good contract from a bad one.', cta: 'Keep reading' },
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

        <Reminder p={p} showPrice hook="You are reading the free preview" text="Read the first two chapters free, or skip ahead." cta="Buy Now" />

        <article className="vx-book">
          {SAMPLE_CHUNKS.map((c, i) => (
            <div key={c.id}>
              <div dangerouslySetInnerHTML={{ __html: c.html }} className={i ? 'mt-10' : ''} />
              {REMINDERS[c.id] && <Reminder p={p} {...REMINDERS[c.id]} />}
            </div>
          ))}
        </article>

        <BookAnimator />
        <div className="mt-10">
          <ReaderPaywall p={p} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
