'use client';

import { Fragment, useState } from 'react';
import { useRouter } from 'next/navigation';
import BentoHeader from './BentoHeader';
import BreakingTicker from './BreakingTicker';
import AdSpace, { HeaderAd, NativeAdCard, useBookedAd } from '@/components/ads/AdSpace';
import { AdvertiseBanner, AdvertiseCard, AdvertiseStrip } from '@/components/ads/AdvertiseCard';
import LeftWidgetRail from './LeftWidgetRail';
import HeroPopularitySlider from './HeroPopularitySlider';
import { pickFeatured } from '@/lib/featured';
import StoryCard from './StoryCard';
import Footer from '@/components/layout/Footer';
import RegionalCountrySelectorModal from '@/components/layout/RegionalCountrySelectorModal';
import { CountryConfig, getCountrySlug } from '@/config/countries';
import { ArticleData } from '@/lib/news';
import { Newspaper, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import Link from 'next/link';

interface BentoFeedLayoutProps {
  selectedCountry: CountryConfig;
  articles: ArticleData[];
  featuredArticles?: ArticleData[];
  loading?: boolean;
  user?: {
    id: string;
    email?: string;
    fullName?: string;
  } | null;
  onSelectCountry?: (country: CountryConfig) => void;
  // Followed feeds for logged in users or guest exploration
  secondaryFeeds?: Array<{ country: CountryConfig; articles: ArticleData[] }>;
  // SEO: visible page heading + intro (rendered on the server)
  heading?: string;
  intro?: string;
  topAds?: boolean; // homepage and section pages: header banner beside the title, side banner beside the slider
  secondaryTitle?: string;
}

export default function BentoFeedLayout({
  selectedCountry,
  articles,
  featuredArticles = [],
  loading = false,
  user,
  onSelectCountry,
  secondaryFeeds = [],
  heading,
  intro,
  topAds: isHome = false,
  secondaryTitle,
}: BentoFeedLayoutProps) {
  const router = useRouter();
  const [isCountryModalOpen, setIsCountryModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const handleCountryChange = (c: CountryConfig) => {
    setIsCountryModalOpen(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('voxpolis_primary_country', c.code);
      if (c.languages?.length > 0) {
        localStorage.setItem('voxpolis_preferred_language', c.languages[0].code);
      }
    }
    if (onSelectCountry) {
      onSelectCountry(c);
    }
    const slug = getCountrySlug(c);
    router.push(`/${slug}`);
  };

  // Distinct slots for Bento layout:
  // Row 1: Hero Slider (2 cols, uses articles 0-4) + Adjacent Card (1 col, uses article 5 or 1)
  // Slider stories are chosen first; every other story appears exactly once below.
  const heroStories = pickFeatured(featuredArticles, articles);
  const heroIds = new Set(heroStories.map((a) => a.id));
  const rest = articles.filter((a) => !heroIds.has(a.id));
  // On computers the space beside the slider is an ad space (homepage side banner); the story that used to
  // sit there joins the grid below, so no story is lost. On phones that space is not used.
  const adjacentStory = rest[0];

  // Grid below Row 1: Definite limit with clean pagination (6 cards per page, max 10 pages)
  // A booked sponsored card takes one of the 6 places on each page (5 stories + 1 ad), so the grid stays even.
  const gridAd = useBookedAd('grid_card', selectedCountry.code);
  const CARDS_PER_PAGE = gridAd.ad ? 5 : 6;
  const MAX_PAGES = 10;
  const feedPool = isHome ? rest : rest.slice(1);
  const totalPages = Math.min(MAX_PAGES, Math.max(1, Math.ceil(feedPool.length / CARDS_PER_PAGE)));
  const startIndex = (currentPage - 1) * CARDS_PER_PAGE;
  const currentGridCards = feedPool.slice(startIndex, startIndex + CARDS_PER_PAGE);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 200, behavior: 'smooth' });
    }
  };

  const secondaryBlock = secondaryFeeds.length > 0 && (
                <div className="pt-8 mt-8 border-t border-gray-200 dark:border-neutral-800 space-y-8">
                  {secondaryTitle && (
                    <h2 className="text-lg font-black text-gray-900 dark:text-white">{secondaryTitle}</h2>
                  )}
                  {secondaryFeeds.map((feed) => (
                    <div key={feed.country.code} className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{feed.country.flag}</span>
                          <h4 className="text-sm font-extrabold text-gray-900 dark:text-white">
                            {feed.country.name}
                          </h4>
                        </div>
                        <Link
                          href={`/${getCountrySlug(feed.country)}`}
                          className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          View all in {feed.country.name} →
                        </Link>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {feed.articles.slice(0, 6).map((art, idx) => (
                          // With 3 stories, the 3rd is hidden on 2-column screens so no card sits alone.
                          <div key={art.id || art.slug || idx} className={`h-full ${feed.articles.length === 3 && idx === 2 ? 'md:max-lg:hidden' : ''}`}>
                            <StoryCard article={art} index={idx} countryCode={feed.country.code} variant="standard" />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              );

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-gray-900 dark:text-gray-100 flex flex-col transition-colors duration-200">
      {/* 1. Header Bar with Greeting, Country Selector Trigger, Centered Logo & Theme Toggle */}
      <BentoHeader
        user={user}
        selectedCountry={selectedCountry}
        onOpenCountryModal={() => setIsCountryModalOpen(true)}
      />

      {/* 2. Breaking News Ticker Bar */}
      <BreakingTicker articles={articles} countryCode={selectedCountry.code} />

      {/* Header banner (booked banner, otherwise AdSense, otherwise nothing). On the homepage it sits beside the title instead. */}
      {!(isHome && heading) && <HeaderAd section={selectedCountry.code} />}

      {/* 3. Main Bento Feed Area */}
      <main className="flex-1 max-w-[1440px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
        {heading && (
          <div className={isHome ? 'mb-5 flex flex-col lg:flex-row lg:items-center gap-4' : 'mb-5'}>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">{heading}</h1>
              {intro && <p className="mt-1 text-sm text-gray-600 dark:text-gray-400 max-w-3xl">{intro}</p>}
            </div>
            {/* Header banner space (728 × 90), beside the title on computers, under it on phones. */}
            {isHome && <HeaderAd section={selectedCountry.code} wrapClassName="w-full lg:w-[600px] xl:w-[728px] shrink-0" fallback={<AdvertiseBanner />} />}
          </div>
        )}
        {!loading && articles.length === 0 ? (
          <div className="w-full rounded-3xl bg-white dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 p-10 text-center space-y-3">
            <Newspaper className="w-10 h-10 text-gray-400 mx-auto" />
            <p className="text-base font-bold text-gray-800 dark:text-gray-200">
              Our {selectedCountry.name} desk has no new stories yet.
            </p>
            <p className="text-sm text-gray-500">
              {secondaryFeeds.length > 0
                ? 'New reports are added through the day. Meanwhile, here is what is happening elsewhere.'
                : 'New stories are on the way. Please check back soon.'}
            </p>
          </div>
        ) : null}
        {!loading && articles.length === 0 ? (
          secondaryBlock
        ) : loading ? (
          <div className="w-full h-96 rounded-3xl bg-white dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 flex flex-col items-center justify-center gap-4">
            <img
              src="/voxpolis-loader-logo.png"
              alt="Voxpolis"
              className="w-16 h-16 object-contain animate-pulse"
            />
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row lg:items-start gap-6 relative">
            {/* Desktop Left Rail (~280px-300px): STATIC / STICKY in view even when scrolling */}
            {/* Left column: scrolls with the page; only the ad at its bottom stays in view (sticky). */}
            <div className="hidden lg:block shrink-0 self-stretch w-[280px] xl:w-[300px]">
              <LeftWidgetRail country={selectedCountry} trendingArticles={articles} />
            </div>

            {/* Main Bento Feed Grid */}
            <div className="w-full lg:w-auto flex-1 space-y-6 min-w-0">
              {/* Row 1: Hero Popularity Slider (2 cols) + Adjacent Story Card (1 col) */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <HeroPopularitySlider
                  articles={heroStories}
                  countryCode={selectedCountry.code}
                />

                {isHome ? (
                  // Homepage side banner (600 × 750 image), computers and large tablets only.
                  <div className="hidden lg:flex items-center justify-center">
                    <div className="w-full max-w-[340px]">
                      <AdSpace placement="home_side" section={selectedCountry.code} adsense="sidebar" look="rail" fallback={<AdvertiseCard />} />
                    </div>
                  </div>
                ) : (
                  adjacentStory && (
                    <StoryCard
                      article={adjacentStory}
                      index={5}
                      countryCode={selectedCountry.code}
                      variant="adjacent"
                    />
                  )
                )}
              </div>

              {/* Top side banner on phones and small tablets: same booking and image, just under the slider. */}
              {isHome && (
                <div className="lg:hidden">
                  <AdSpace
                    placement="home_side"
                    section={selectedCountry.code}
                    adsense="sidebar"
                    look="rail"
                    wrapClassName="w-full max-w-[360px] mx-auto"
                    fallback={<AdvertiseStrip />}
                  />
                </div>
              )}

              {/* Mobile Interleaved Strip: Weather + Civic Poll rendered right after Hero Slider on mobile */}
              <LeftWidgetRail country={selectedCountry} trendingArticles={articles} variant="mobile_strip" />

              {/* Verified National Reports (6 Cards Per Page with No Endless Scrolling) */}
              {currentGridCards.length > 0 && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-neutral-800">
                    <h3 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                      <Newspaper className="w-4 h-4 text-blue-500" />
                      <span>National News · {selectedCountry.name}</span>
                    </h3>
                    <span className="text-xs text-gray-400 font-semibold">
                      Showing {startIndex + 1}–{Math.min(startIndex + CARDS_PER_PAGE, feedPool.length)} of {feedPool.length}
                    </span>
                  </div>

                  {/* Uniform 3-Column Photo Cards Grid (No empty spaces, no snippet text under title) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {currentGridCards.map((art, idx) => (
                      <Fragment key={art.id || art.slug || idx}>
                        <StoryCard article={art} index={startIndex + idx + 6} countryCode={selectedCountry.code} variant="standard" />
                        {gridAd.ad && idx === Math.min(3, currentGridCards.length - 1) && <NativeAdCard ad={gridAd.ad} look="card" />}
                      </Fragment>
                    ))}
                  </div>

                  {/* Definite Pagination Controls: Prev, Next, and Page Numbers */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between gap-2 pt-6 border-t border-gray-200 dark:border-neutral-800">
                      <button
                        type="button"
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                          currentPage === 1
                            ? 'opacity-40 cursor-not-allowed text-gray-400 bg-gray-100 dark:bg-neutral-900'
                            : 'bg-white dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-neutral-800 shadow-xs'
                        }`}
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Previous</span>
                      </button>

                      {/* Phones: short "Page 2 of 9" so the row never runs off the screen. */}
                      <span className="sm:hidden text-xs font-bold text-gray-600 dark:text-neutral-400">
                        Page {currentPage} of {totalPages}
                      </span>
                      <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold">
                        {Array.from({ length: totalPages }).map((_, idx) => {
                          const pageNum = idx + 1;
                          const isActive = pageNum === currentPage;
                          // Show the first, last and nearby pages; "…" for the rest.
                          const near = pageNum === 1 || pageNum === totalPages || Math.abs(pageNum - currentPage) <= 2;
                          if (!near) {
                            return Math.abs(pageNum - currentPage) === 3 ? (
                              <span key={pageNum} className="px-1 text-gray-400">
                                …
                              </span>
                            ) : null;
                          }
                          return (
                            <button
                              key={pageNum}
                              type="button"
                              onClick={() => handlePageChange(pageNum)}
                              className={`w-8 h-8 rounded-xl font-bold transition flex items-center justify-center ${
                                isActive
                                  ? 'bg-blue-600 text-white shadow-xs'
                                  : 'text-gray-600 dark:text-neutral-400 hover:bg-gray-100 dark:hover:bg-neutral-800'
                              }`}
                            >
                              {pageNum}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                          currentPage === totalPages
                            ? 'opacity-40 cursor-not-allowed text-gray-400 bg-gray-100 dark:bg-neutral-900'
                            : 'bg-white dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-neutral-800 shadow-xs'
                        }`}
                      >
                        <span>Next</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}


              {/* Lower banner (replaces "More political news"): a booked banner, otherwise AdSense, otherwise our own house banner. */}
              <AdSpace
                placement="feed_banner"
                section={selectedCountry.code}
                adsense="leaderboard"
                look="banner"
                wrapClassName="pt-8 mt-8 border-t border-gray-200 dark:border-neutral-800"
                fallback={<AdvertiseBanner />}
              />
            </div>
          </div>
        )}
      </main>

      {/* Regional Country Selector Modal */}
      <RegionalCountrySelectorModal
        isOpen={isCountryModalOpen}
        onClose={() => setIsCountryModalOpen(false)}
        selectedCountry={selectedCountry}
        onSelectCountry={handleCountryChange}
      />

      {/* Footer */}
      <Footer />
    </div>
  );
}
