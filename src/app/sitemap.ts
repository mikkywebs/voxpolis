import type { MetadataRoute } from 'next';
import { getCountryByCode, getCountrySlug } from '@/config/countries';
import { getCountriesWithArticles, getSitemapEntries } from '@/lib/articles';
import { SITE_URL } from '@/lib/site';
import { articlePath } from '@/lib/paths';
import { getPublicCountries } from '@/lib/elections';
import { publishedRaceSummaries } from '@/lib/election-results';

export const revalidate = 900;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, countries, electionCountries, races] = await Promise.all([
    getSitemapEntries(),
    getCountriesWithArticles(),
    getPublicCountries(),
    publishedRaceSummaries(300).catch(() => []),
  ]);

  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: 'hourly', priority: 1 },
    { url: `${SITE_URL}/elections`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/africa-minerals`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/africa-minerals/read`, changeFrequency: 'monthly', priority: 0.7 },
    ...['about', 'contact', 'advertise', 'corrections', 'privacy', 'terms', 'refunds'].map((p) => ({
      url: `${SITE_URL}/${p}`,
      changeFrequency: 'monthly' as const,
      priority: 0.3,
    })),
  ];

  const countryPages: MetadataRoute.Sitemap = countries.map((c) => ({
    url: `${SITE_URL}/${getCountrySlug(getCountryByCode(c.code))}`,
    lastModified: new Date(c.latest),
    changeFrequency: 'hourly',
    priority: 0.9,
  }));

  const articlePages: MetadataRoute.Sitemap = articles.map((a) => ({
    url: `${SITE_URL}${articlePath(a)}`,
    lastModified: new Date(a.updated_at || a.created_at),
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  // 2027 Global Elections Tracker: country pages and results pages
  const electionPages: MetadataRoute.Sitemap = [
    ...electionCountries.map((c) => ({ url: `${SITE_URL}/elections/${c.slug}`, lastModified: new Date(c.updated_at), changeFrequency: 'daily' as const, priority: 0.7 })),
    ...races.map((r) => ({ url: `${SITE_URL}/elections/${r.slug}`, lastModified: new Date(r.updatedAt), changeFrequency: (r.status === 'counting' ? 'always' : 'daily') as 'always' | 'daily', priority: 0.8 })),
  ];

  return [...staticPages, ...electionPages, ...countryPages, ...articlePages];
}
