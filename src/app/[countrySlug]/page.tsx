import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import LiveFeed from '@/components/feed/LiveFeed';
import { articlePath } from '@/lib/paths';
import { ALL_COUNTRIES, CountryConfig, findCountryBySlug, getCountrySlug, formerCountryTarget, sectionOrderFor } from '@/config/countries';
import { getLatestForCountry, toCard } from '@/lib/articles';
import { SITE_NAME, SITE_URL, absoluteUrl, DEFAULT_OG_IMAGE } from '@/lib/site';

export const revalidate = 300;

// Built once per section (Nigeria, Africa, World), then served from cache and refreshed every 5 minutes
// or at once when the editor publishes. Other addresses (old country pages) are handled on request.
export function generateStaticParams() {
  return ALL_COUNTRIES.map((c) => ({ countrySlug: getCountrySlug(c) }));
}

interface Props {
  params: { countrySlug: string };
}

function resolve(slug: string): CountryConfig {
  const country = findCountryBySlug(slug);
  if (country) return country;
  // Old links like /ng → /nigeria
  const byCode = ALL_COUNTRIES.find((c) => c.code.toLowerCase() === slug.toLowerCase());
  if (byCode) permanentRedirect(`/${getCountrySlug(byCode)}`);
  // Countries without their own section any more → Africa or World page.
  const moved = formerCountryTarget(slug);
  if (moved) permanentRedirect(moved);
  return notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const country = findCountryBySlug(params.countrySlug);
  if (!country) return { title: 'Not found', robots: { index: false } };
  const articles = await getLatestForCountry(country.code, 12);
  const path = `/${getCountrySlug(country)}`;
  const title = `${country.name} Political News Today: Latest Updates & Analysis`;
  // Google shows about 160 characters: keep the description whole, add the latest headline only if it fits.
  const base = `Original reporting on ${country.name} politics: government, elections, parties and policy, and what each story means.`;
  const latest = articles[0]?.title ? ` Latest: ${articles[0].title}.` : '';
  const description = (base + latest).length <= 160 ? base + latest : base;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: `${title} | ${SITE_NAME}`, description, url: absoluteUrl(path), type: 'website', images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'Voxpolis' }] },
    twitter: { card: 'summary_large_image', images: [DEFAULT_OG_IMAGE] },
    // Keep a country page out of Google until it lists at least one editor-approved story.
    robots: articles.some((a) => a.review_status === 'approved') ? undefined : { index: false, follow: true },
  };
}

export default async function CountryPage({ params }: Props) {
  const country = resolve(params.countrySlug);
  const [, second, third] = sectionOrderFor(country.code);
  const [articles, more2, more3] = await Promise.all([getLatestForCountry(country.code, 40), getLatestForCountry(second, 8), getLatestForCountry(third, 8)]);
  const world = [...more2, ...more3];
  const path = `/${getCountrySlug(country)}`;

  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: `${country.name} political news`,
        url: absoluteUrl(path),
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: articles.slice(0, 20).map((a, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: absoluteUrl(articlePath(a)),
            name: a.title,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: country.name, item: absoluteUrl(path) },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <LiveFeed
        mode="country"
        initialCountryCode={country.code}
        initialArticles={articles.map(toCard)}
        worldArticles={world.map(toCard)}
        heading={`${country.name} political news`}
        intro={`The latest on ${country.name}'s government, elections, parties and policy, written in plain English with analysis of what each development means.`}
      />
    </>
  );
}
