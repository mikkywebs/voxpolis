import type { Metadata } from 'next';
import { viewsLabel } from '@/lib/views';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import ArticleChrome from '@/components/article/ArticleChrome';
import ArticleInteractions from '@/components/article/ArticleInteractions';
import AlertsPrompt from '@/components/push/AlertsPrompt';
import AdSlot from '@/components/article/AdSlot';
import AdSpace, { HeaderAd } from '@/components/ads/AdSpace';
import BookPromo from '@/components/book/BookPromo';
import BookInline from '@/components/book/BookInline';
import { isMineralStory } from '@/lib/book/topics';
import { getBookSettings, naira as bookNaira, salesAllowed } from '@/lib/book';
import ElectionsWidget from '@/components/elections/ElectionsWidget';
import { AdvertiseCard, AdvertiseStrip } from '@/components/ads/AdvertiseCard';
import MostRead from '@/components/article/MostRead';
import StoryBody, { Para, readAlsoCount } from '@/components/article/StoryBody';
import Footer from '@/components/layout/Footer';
import { getCountryByCode, getCountrySlug } from '@/config/countries';
import { getArticleBySlug, getArticleByPreviousSlug, getMostRead, getRelated } from '@/lib/articles';
import { articlePath } from '@/lib/paths';
import { get301Redirect } from '@/lib/pipeline/redirects';
import { ArticleData } from '@/lib/news';
import { SITE_NAME, SITE_URL, absoluteUrl, truncate } from '@/lib/site';

export const revalidate = 600;

// Stories are built on their first visit, then served from cache (refreshed every 10 minutes,
// or at once when the editor saves). Returning no paths here is what allows that.
export function generateStaticParams() {
  return [];
}

interface Props {
  params: { countrySlug: string; slug: string };
}

function paragraphs(text?: string): string[] {
  return (text || '')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/^[•\-*]\s*/, '').trim())
    .filter((p) => p.length > 0);
}

/** Old rows stored a canned template in ai_analysis; only show real analysis. */
function realAnalysis(a: ArticleData): string[] {
  if (a.analysis) return paragraphs(a.analysis);
  if (a.ai_analysis && !/^\s*•/.test(a.ai_analysis) && !/Verified Governance Report|Civic Overview/i.test(a.ai_analysis)) {
    return paragraphs(a.ai_analysis);
  }
  return [];
}

function description(a: ArticleData): string {
  return truncate(a.meta_description || a.dek || a.snippet || paragraphs(a.content)[0] || '', 158);
}

/** Licensed photo if we have one, otherwise our generated Voxpolis story card. */
function shareImage(a: ArticleData): string {
  return a.original_image_url && !a.original_image_url.startsWith('data:') ? a.original_image_url : `/card/${encodeURIComponent(a.slug)}`;
}

/** Focus keyword, additional keywords and tags, without duplicates (used in the page's keyword data). */
function keywordList(a: ArticleData): string[] {
  const seen = new Set<string>();
  return [a.focus_keyword, ...(a.secondary_keywords || []), ...(a.tags || [])]
    .filter((k): k is string => !!k && !!k.trim())
    .filter((k) => !seen.has(k.toLowerCase()) && !!seen.add(k.toLowerCase()));
}

function formatDate(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

async function load(countrySlug: string, slug: string): Promise<ArticleData> {
  const article = await getArticleBySlug(slug);
  if (article) {
    // Wrong country in the address → send to the one true address.
    if (articlePath(article) !== `/${countrySlug}/${slug}`) permanentRedirect(articlePath(article));
    return article;
  }
  const moved = await getArticleByPreviousSlug(slug);
  if (moved) permanentRedirect(articlePath(moved));
  const legacy = get301Redirect(slug);
  if (legacy && legacy !== slug) permanentRedirect(`/news/${legacy}`);
  return notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getArticleBySlug(params.slug);
  if (!a) return { title: 'Story not found', robots: { index: false } };
  const country = getCountryByCode(a.country_code);
  const image = shareImage(a);
  const title = a.seo_title || a.title;
  return {
    title,
    description: description(a),
    keywords: keywordList(a),
    alternates: { canonical: articlePath(a) },
    robots: a.review_status === 'archived'
      ? { index: false, follow: true }
      : { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    openGraph: {
      type: 'article',
      title: a.title,
      description: description(a),
      url: absoluteUrl(articlePath(a)),
      siteName: SITE_NAME,
      publishedTime: a.created_at,
      modifiedTime: a.edited_at || a.created_at,
      section: `${country.name} politics`,
      tags: a.tags,
      images: [{ url: absoluteUrl(image), alt: a.title, width: 1200, height: 630 }],
    },
    twitter: { card: 'summary_large_image', title: a.title, description: description(a), images: [absoluteUrl(image)] },
  };
}

export default async function ArticlePage({ params }: Props) {
  const a = await load(params.countrySlug, params.slug);
  const country = getCountryByCode(a.country_code);
  const countryPath = `/${getCountrySlug(country)}`;
  // The most related stories go inline as "Read also" (1 to 3, by story length); the next two go in "Read next" at the end.
  const raCount = readAlsoCount(a);
  const [relatedAll, mostRead] = await Promise.all([getRelated(a, raCount + 2), getMostRead(5, a.slug)]);
  const readAlso = relatedAll.slice(0, raCount).map((r) => ({ title: r.title, href: articlePath(r) }));
  const related = relatedAll.slice(raCount, raCount + 2);

  const body = paragraphs(a.content);
  const analysis = realAnalysis(a);
  const keyPoints = (a.key_points || []).filter(Boolean);
  const mid = Math.min(3, Math.ceil(body.length / 2));
  const words = (a.sections?.length
    ? [a.lead, ...a.sections.flatMap((x) => x.paragraphs), a.what_to_watch]
    : [a.content, a.analysis, a.background, a.what_next]
  )
    .filter(Boolean)
    .join(' ')
    .split(/\s+/).length;
  const minutes = Math.max(1, Math.round(words / 220));
  const url = absoluteUrl(articlePath(a));
  const image = absoluteUrl(shareImage(a));
  const approved = a.review_status === 'approved';
  const bookSettings = await getBookSettings().catch(() => null);
  const bookOpen = !!bookSettings && salesAllowed(bookSettings) && !!bookSettings.file_path;
  const bookPrice = bookSettings ? bookNaira(bookSettings.price_naira) : undefined;
  const bookUsd = bookSettings && bookSettings.usd_rate > 0 ? `$${Math.max(1, Math.round(bookSettings.price_naira / bookSettings.usd_rate))}` : null;

  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'NewsArticle',
        '@id': `${url}#article`,
        mainEntityOfPage: url,
        headline: truncate(a.title, 110),
        description: description(a),
        image: [image],
        datePublished: a.created_at,
        dateModified: a.edited_at || a.created_at,
        articleSection: `${country.name} politics`,
        keywords: keywordList(a).join(', ') || undefined,
        wordCount: words,
        inLanguage: 'en',
        contentLocation: { '@type': 'Country', name: country.name },
        author: { '@type': 'Organization', name: `${SITE_NAME} Politics Desk`, url: `${SITE_URL}/how-we-report` },
        publisher: { '@id': `${SITE_URL}/#org`, '@type': 'NewsMediaOrganization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: `${SITE_URL}/voxpolis-icon.png` } },
        isBasedOn: a.source_url?.startsWith('http') ? a.source_url : undefined,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: country.name, item: absoluteUrl(countryPath) },
          { '@type': 'ListItem', position: 3, name: truncate(a.title, 80), item: url },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <ArticleChrome countryCode={country.code} />

      {/* Header banner, just under the menu (booked banner, otherwise AdSense, otherwise nothing). */}
      <HeaderAd section={a.country_code} isAllowed={approved} />

      {/*
        Three columns on computers:
        - left (1280px+): elections widget, then a side ad that stays in view
        - story
        - right (1024px+): side ad that stays in view
        Both side columns start level with the story and keep their width, so the page does not jump when an ad loads.
      */}
      <div className="relative flex justify-center gap-8 w-full max-w-[1500px] mx-auto px-4 sm:px-6">
        <aside className="hidden xl:block shrink-0 w-[300px] pt-8" aria-label="Elections and sponsored">
          <ElectionsWidget section={a.country_code} />
          <div className="sticky top-20 mt-6">
            <AdSpace placement="rail" pos={2} section={a.country_code} adsense="sidebar" isAllowed={approved} fallback={<AdvertiseCard />} />
          </div>
        </aside>

        <main className="flex-1 max-w-3xl w-full min-w-0 py-8">
          <article className="space-y-6">
            <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex items-center gap-1.5 flex-wrap">
              <Link href="/" className="hover:underline">Home</Link>
              <span>›</span>
              <Link href={countryPath} className="hover:underline font-semibold text-blue-600 dark:text-blue-400">
                {country.flag} {country.name} politics
              </Link>
            </nav>

            <header className="space-y-3">
              <h1 className="font-serif text-3xl sm:text-[44px] font-semibold leading-[1.1] text-gray-900 dark:text-white">{a.title}</h1>
              {(a.dek || a.snippet) && (
                <p className="font-serif text-lg sm:text-xl text-gray-600 dark:text-gray-300 leading-relaxed">{a.dek || a.snippet}</p>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 border-y border-gray-200 dark:border-gray-800 py-2.5">
                <span className="font-semibold text-gray-700 dark:text-gray-300">Voxpolis Politics Desk</span>
                <time dateTime={a.created_at}>{formatDate(a.created_at)}</time>
                {a.edited_at && a.edited_at.slice(0, 10) !== a.created_at.slice(0, 10) && (
                  <span>Updated <time dateTime={a.edited_at}>{formatDate(a.edited_at)}</time></span>
                )}
                <span>{minutes} min read</span>
                {viewsLabel(a.views_count) && <span>{viewsLabel(a.views_count)}</span>}
              </div>
            </header>

            <ArticleInteractions part="top" articleId={a.id} slug={a.slug} title={a.title} dek={a.dek || a.snippet} countryCode={a.country_code} />

            {a.original_image_url && (
              <figure className="rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.original_image_url} alt={a.image_alt || a.title} className="w-full max-h-[460px] object-cover object-top" loading="eager" />
                <figcaption className="px-3 py-2 text-[11px] text-gray-500 bg-gray-100 dark:bg-gray-900">
                  {a.image_credit ? <span className="font-semibold">File photo. </span> : <span>Photo: Voxpolis</span>}
                  {a.image_page_url ? (
                    <a href={a.image_page_url} target="_blank" rel="noopener license" className="hover:underline">
                      {a.image_credit}
                    </a>
                  ) : (
                    a.image_credit
                  )}
                </figcaption>
              </figure>
            )}

            {approved && <AlertsPrompt section={a.country_code} />}

            {a.sections && a.sections.length + (a.lead ? 1 : 0) > 0 ? (
              <StoryBody
                a={a}
                adsAllowed={approved}
                readAlso={readAlso}
                afterEarlySection={approved && bookOpen && isMineralStory(a) ? <BookInline /> : undefined}
              />
            ) : (
              <>
            {keyPoints.length > 0 && (
              <section aria-labelledby="short-version" className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 p-5">
                <h2 id="short-version" className="text-sm font-black uppercase tracking-wider text-blue-700 dark:text-blue-300 mb-3">
                  At a glance
                </h2>
                <ul className="space-y-2 list-disc pl-5 text-[15px] leading-relaxed text-gray-800 dark:text-gray-200">
                  {keyPoints.map((k, i) => (
                    <li key={i}>{k}</li>
                  ))}
                </ul>
              </section>
            )}

            <AdSlot slotLocation="below_dek" isAllowed={approved} />

            <div className="text-base sm:text-[17px] leading-relaxed sm:leading-8 text-gray-800 dark:text-gray-200 space-y-5">
              {body.slice(0, mid).map((p, i) => (
                <Para key={i} text={p} title={a.title} className="" />
              ))}
            </div>

            {body.length > mid && <AdSlot slotLocation="mid_article" isAllowed={approved} />}

            <div className="text-base sm:text-[17px] leading-relaxed sm:leading-8 text-gray-800 dark:text-gray-200 space-y-5">
              {body.slice(mid).map((p, i) => (
                <Para key={i} text={p} title={a.title} className="" />
              ))}
            </div>

            {analysis.length > 0 && (
              <section aria-labelledby="what-it-means" className="space-y-4 pt-2">
                <h2 id="what-it-means" className="text-xl font-black text-gray-900 dark:text-white">What it means</h2>
                <div className="text-base sm:text-[17px] leading-relaxed sm:leading-8 text-gray-800 dark:text-gray-200 space-y-4">
                  {analysis.map((p, i) => (
                    <Para key={i} text={p} title={a.title} className="" />
                  ))}
                </div>
              </section>
            )}

            {a.background && (
              <section aria-labelledby="background" className="space-y-3">
                <h2 id="background" className="text-xl font-black text-gray-900 dark:text-white">Background</h2>
                <p className="text-base sm:text-[17px] leading-relaxed sm:leading-8 text-gray-800 dark:text-gray-200">{a.background}</p>
              </section>
            )}

            {a.what_next && (
              <section aria-labelledby="what-next" className="space-y-3">
                <h2 id="what-next" className="text-xl font-black text-gray-900 dark:text-white">What happens next</h2>
                <p className="text-base sm:text-[17px] leading-relaxed sm:leading-8 text-gray-800 dark:text-gray-200">{a.what_next}</p>
              </section>
            )}

              </>
            )}

            {/* The Voxpolis book, as a 300 × 250 box at the end of the story text (our own promo, not an ad unit). */}
            {approved && bookOpen && <BookPromo ngn={bookPrice} usd={bookUsd} />}

            {(a.sources?.length || a.source_url?.startsWith('http')) && (
              <p className="text-sm text-gray-600 dark:text-gray-400 border-t border-gray-200 dark:border-gray-800 pt-4">
                <span className="font-semibold text-gray-900 dark:text-white">Sources: </span>
                {(a.sources?.length ? a.sources : [{ name: a.source_name, url: a.source_url }]).map((src, i, all) => (
                  <span key={src.url}>
                    <a href={src.url} target="_blank" rel="noopener" className="font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                      {src.name}
                    </a>
                    {i < all.length - 1 ? ', ' : ''}
                  </span>
                ))}
                . Spotted an error? <Link href="/corrections" className="underline">Tell us</Link>.
              </p>
            )}

            {a.tags?.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Topics">
                {a.tags.slice(0, 8).map((t) => (
                  <li key={t} className="px-2.5 py-1 rounded-full bg-gray-200/70 dark:bg-gray-800 text-xs text-gray-700 dark:text-gray-300">
                    {t}
                  </li>
                ))}
              </ul>
            )}
          </article>

          {/* End of story, before "Read next": a booked sponsored card, otherwise AdSense, otherwise nothing. */}
          <div className="mt-8">
            <AdSpace placement="story_end" section={a.country_code} adsense="below_sources" isAllowed={approved} look="inline" fallback={<AdvertiseStrip className="xl:hidden" />} />
          </div>

          <div className="mt-8" id="comments">
            <ArticleInteractions
              part="bottom"
              articleId={a.id}
              slug={a.slug}
              title={a.title}
              dek={a.dek || a.snippet}
              countryCode={a.country_code}
              poll={a.poll}
            />
          </div>

          {related.length > 0 && (
            <section aria-labelledby="more" className="mt-10 border-t border-gray-200 dark:border-gray-800 pt-6">
              <h2 id="more" className="text-lg font-black mb-4">
                Read next
              </h2>
              <ul className="grid sm:grid-cols-2 gap-5">
                {related.map((r) => (
                  <li key={r.slug}>
                    <Link
                      href={articlePath(r)}
                      className="group block h-full overflow-hidden rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-blue-500 hover:shadow-lg transition"
                    >
                      <div className="aspect-[16/9] overflow-hidden bg-gray-100 dark:bg-gray-800">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={shareImage(r)}
                          alt={r.image_alt || r.title}
                          loading="lazy"
                          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-4">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">{getCountryByCode(r.country_code).name}</span>
                        <span className="mt-1 block text-base font-black leading-snug text-gray-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-300">
                          {r.title}
                        </span>
                        {r.snippet && <span className="block mt-1.5 text-sm text-gray-500 line-clamp-2">{r.snippet}</span>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href={countryPath} className="inline-block mt-4 text-sm font-bold text-blue-600 dark:text-blue-400 hover:underline">
                All {country.name} political news →
              </Link>
            </section>
          )}
          {/* Phones and tablets have no left column, so the elections box comes after the story. */}
          <div className="xl:hidden mt-10">
            <ElectionsWidget section={a.country_code} limit={4} />
          </div>
        </main>

        <aside className="hidden lg:block shrink-0 w-[300px] pt-8" aria-label="Most read and sponsored">
          <MostRead items={mostRead} />
          <div className="sticky top-20 mt-6">
            <AdSpace placement="rail" section={a.country_code} adsense="sidebar" isAllowed={approved} fallback={<AdvertiseCard />} />
          </div>
        </aside>
      </div>

      <Footer />
    </div>
  );
}
