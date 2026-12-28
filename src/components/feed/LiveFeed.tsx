'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BentoFeedLayout from '@/components/bento/BentoFeedLayout';
import { createClient } from '@/lib/supabase/client';
import { CountryConfig, getCountryByCode, getCountrySlug } from '@/config/countries';
import { ArticleData } from '@/lib/news';

type Feed = { country: CountryConfig; articles: ArticleData[] };

interface LiveFeedProps {
  mode: 'home' | 'country';
  initialCountryCode: string;
  initialArticles: ArticleData[];
  worldArticles: ArticleData[];
  featuredArticles?: ArticleData[];
  heading: string;
  intro?: string;
}

function groupByCountry(list: ArticleData[], max = 4): Feed[] {
  const map = new Map<string, ArticleData[]>();
  list.forEach((a) => {
    const arr = map.get(a.country_code) || [];
    arr.push(a);
    map.set(a.country_code, arr);
  });
  return Array.from(map, ([code, articles]) => ({ country: getCountryByCode(code), articles })).slice(0, max);
}

function rememberCountry(code: string) {
  try {
    document.cookie = `voxpolis_country=${code}; path=/; max-age=31536000; samesite=lax`;
    localStorage.setItem('voxpolis_primary_country', code);
  } catch {}
}

/**
 * Feed page shell. The server already rendered the articles (good for Google);
 * this only adds the signed-in member's name on top. Everyone sees the same sections.
 */
export default function LiveFeed({ mode, initialCountryCode, initialArticles, worldArticles, featuredArticles = [], heading, intro }: LiveFeedProps) {
  const router = useRouter();
  const country = getCountryByCode(initialCountryCode);
  const articles = initialArticles;
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const supabase = createClient();
    let sub: { unsubscribe: () => void } | undefined;

    async function load(sessionUser: any) {
      if (!sessionUser) {
        setUser(null);
        return;
      }
      const meta = sessionUser.user_metadata || {};
      const u = {
        id: sessionUser.id,
        email: sessionUser.email,
        fullName: meta.full_name || sessionUser.email?.split('@')[0] || 'Member',
      };
      // Same Voxpolis mix for every visitor and member: no per-country homepages any more.
      setUser(u);
    }

    supabase.auth.getSession().then(({ data }) => load(data?.session?.user));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => load(session?.user));
    sub = data?.subscription;
    return () => sub?.unsubscribe();
  }, [mode, initialCountryCode]);

  const handleSelect = (c: CountryConfig) => {
    rememberCountry(c.code);
    router.push(`/${getCountrySlug(c)}`);
  };

  // "More political news": one full row per section (3 stories; the 3rd is hidden on 2-column screens), to keep the page short.
  const secondary = groupByCountry(worldArticles.filter((a) => a.country_code !== country.code))
    .filter((f) => f.articles.length >= 3)
    .map((f) => ({ ...f, articles: f.articles.slice(0, 3) }));

  return (
    <BentoFeedLayout
      selectedCountry={country}
      articles={articles}
      featuredArticles={featuredArticles}
      loading={false}
      user={user}
      onSelectCountry={handleSelect}
      secondaryFeeds={secondary}
      secondaryTitle="More political news"
      heading={heading}
      intro={intro}
      isHome={mode === 'home'}
    />
  );
}
