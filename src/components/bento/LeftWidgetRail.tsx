'use client';

import { AdvertiseCard } from '@/components/ads/AdvertiseCard';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { CountryConfig } from '@/config/countries';
import { AqiLevel, WeatherData } from '@/lib/weather';
import { ArticleData } from '@/lib/news';
import BookRailCard from '@/components/book/BookRailCard';
import ReaderPoll, { ReaderPollData } from '@/components/poll/ReaderPoll';
import AdSpace from '@/components/ads/AdSpace';
import ElectionsWidget from '@/components/elections/ElectionsWidget';
import { SOCIAL } from '@/lib/site';
import { articlePath } from '@/lib/paths';
import {
  Wind,
  Droplets,
  Gauge,
  Vote,
  ExternalLink,
  CheckCircle2,
  Sparkles,
  MapPin,
  Radio,
} from 'lucide-react';

interface LeftWidgetRailProps {
  country: CountryConfig;
  trendingArticles?: ArticleData[];
  initialPoll?: {
    id: string;
    question: string;
    agree_count: number;
    disagree_count: number;
  };
  variant?: 'rail' | 'mobile_strip';
}

// US AQI colours (EPA): green, yellow, orange, red, purple, maroon.
const AQI_TEXT: Record<AqiLevel, string> = {
  good: 'text-emerald-600 dark:text-emerald-400',
  moderate: 'text-yellow-600 dark:text-yellow-400',
  sensitive: 'text-orange-600 dark:text-orange-400',
  unhealthy: 'text-red-600 dark:text-red-400',
  very_unhealthy: 'text-purple-600 dark:text-purple-400',
  hazardous: 'text-rose-800 dark:text-rose-400',
};
const AQI_PILL: Record<AqiLevel, string> = {
  good: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  moderate: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300',
  sensitive: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
  unhealthy: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  very_unhealthy: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
  hazardous: 'bg-rose-200 text-rose-900 dark:bg-rose-900/50 dark:text-rose-200',
};

export default function LeftWidgetRail({
  country,
  trendingArticles = [],
  initialPoll,
  variant = 'rail',
}: LeftWidgetRailProps) {
  // --- 1. Weather State ---
  const [weather, setWeather] = useState<(WeatherData & { capital?: string; countryName?: string }) | null>(null);
  const [tempUnit, setTempUnit] = useState<'C' | 'F'>('C');
  const [weatherFailed, setWeatherFailed] = useState(false);
  const placeLabel = weather ? [weather.capital, weather.countryName].filter((x, i, all) => x && all.indexOf(x) === i).join(', ') : 'Your area';

  useEffect(() => {
    let isMounted = true;
    if (country.code !== 'NG') return; // weather only for Nigeria (Abuja); Africa and World are regions
    async function loadWeather() {
      try {
        const res = await fetch('/api/weather');
        if (!res.ok) throw new Error(`weather ${res.status}`);
        const data = await res.json();
        if (isMounted) setWeather(data);
      } catch (e) {
        console.warn('Weather fetch error:', e);
        if (isMounted) setWeatherFailed(true);
      }
    }
    loadWeather();
    return () => {
      isMounted = false;
    };
  }, [country.code, country.lat, country.lon]);

  // --- 2. Reader poll: the question from the newest published story in this country (real votes only) ---
  const [cpoll, setCpoll] = useState<ReaderPollData | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/polls/country?country=${country.code}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setCpoll(d?.poll || null))
      .catch(() => alive && setCpoll(null));
    return () => {
      alive = false;
    };
  }, [country.code]);

  // --- 3. Next election (from the elections calendar) ---
  const [nextElection, setNextElection] = useState<{ name: string; date: string; days: number | null } | null>(null);
  const [liveRace, setLiveRace] = useState<{
    slug: string;
    name: string;
    status: string;
    mode: string;
    progress: string;
    top: { name: string; short: string | null; color: string; pct: number; seats: number }[];
  } | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(`/api/elections/next?section=${country.code}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!alive) return;
          setNextElection(d?.election || null);
          setLiveRace(d?.live || null);
        })
        .catch(() => {});
    load();
    const t = setInterval(load, 60_000); // keeps the live results box fresh on election night
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [country.code]);

  // --- 4. Most read: the most-viewed stories of the last 7 days on this page (falls back to all shown) ---
  const weekAgo = Date.now() - 7 * 86400_000;
  const recent = trendingArticles.filter((a) => new Date(a.created_at).getTime() >= weekAgo);
  const mostRead = [...(recent.length >= 5 ? recent : trendingArticles)]
    .filter((a) => (a.views_count || 0) > 0)
    .sort((a, b) => (b.views_count || 0) - (a.views_count || 0))
    .slice(0, 5);

  const whatsappBox = (
    <a
      href={SOCIAL.whatsapp.url}
      target="_blank"
      rel="noopener"
      className="flex items-center gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition"
    >
      <span aria-hidden="true" className="w-9 h-9 shrink-0 rounded-full bg-[#25D366] text-white grid place-items-center">
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3Z" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-extrabold text-gray-900 dark:text-white">Follow Voxpolis on WhatsApp</span>
        <span className="block text-xs text-gray-600 dark:text-gray-400">Top political stories, straight to your phone.</span>
      </span>
    </a>
  );

  // Render for mobile interleaved strip
  // Live results (while counting, and 3 days after the final result), otherwise the next election.
  const liveBox = liveRace && (
        <Link
          href={`/elections/${liveRace.slug}`}
          className="block rounded-2xl border-2 border-red-200 dark:border-red-900 bg-white dark:bg-neutral-900 p-4 hover:border-red-400 transition"
        >
          <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-red-600 mb-1">
            {liveRace.status === 'counting' && <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" aria-hidden="true" />}
            {liveRace.status === 'counting' ? 'Live results' : 'Final result'}
          </span>
          <span className="block text-sm font-extrabold text-gray-900 dark:text-white">{liveRace.name}</span>
          <span className="block text-xs text-gray-500 mt-0.5">{liveRace.progress}</span>
          <ul className="mt-2 space-y-1.5">
            {liveRace.top.map((c) => (
              <li key={c.name}>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="truncate text-gray-800 dark:text-gray-200">{c.short || c.name}</span>
                  <span className="tabular-nums">{liveRace.mode === 'seats' ? `${c.seats} seats` : `${c.pct}%`}</span>
                </div>
                {liveRace.mode !== 'seats' && (
                  <div className="h-1.5 rounded-full bg-gray-100 dark:bg-neutral-800 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, c.pct)}%`, background: c.color }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
          <span className="block mt-2 text-xs font-bold text-blue-600 dark:text-blue-400">Full results →</span>
        </Link>
      );
  const electionBox = nextElection && !liveRace && (
        <Link
          href="/elections"
          className="block rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 hover:border-blue-400 transition"
        >
          <span className="block text-xs font-black uppercase tracking-wider text-gray-500 mb-1">Next election</span>
          <span className="block text-sm font-extrabold text-gray-900 dark:text-white">{nextElection.name}</span>
          <span className="block text-xs text-gray-600 dark:text-gray-400 mt-0.5">{nextElection.date}</span>
          {nextElection.days != null && (
            <span className="inline-block mt-2 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-bold">
              {nextElection.days === 0 ? 'Today' : `In ${nextElection.days} day${nextElection.days === 1 ? '' : 's'}`}
            </span>
          )}
          <span className="block mt-2 text-xs font-bold text-blue-600 dark:text-blue-400">Elections calendar →</span>
        </Link>
      );

  if (variant === 'mobile_strip') {
    return (
      <div className="w-full space-y-3 lg:hidden my-4">
        {country.code === 'NG' && !weatherFailed && (
          <>
        {/* Compact Weather Bar */}
        <div className="rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3.5 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{weather?.icon || ''}</span>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-white">
                <span>{placeLabel}</span>
              </div>
              <span className="text-[11px] text-gray-500 dark:text-neutral-400">
                {weather ? (
                  <>
                    {weather.condition}
                    {weather.aqi != null && (
                      <>
                        {' • '}AQI {weather.aqi} <span className={`font-semibold ${AQI_TEXT[weather.aqiLevel || 'good']}`}>{weather.aqiLabel}</span>
                      </>
                    )}
                  </>
                ) : (
                  'Loading weather…'
                )}
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-lg font-extrabold text-gray-900 dark:text-white tabular-nums">
              {weather ? (tempUnit === 'C' ? `${weather.tempC}°C` : `${weather.tempF}°F`) : '–'}
            </span>
            <button
              onClick={() => setTempUnit(tempUnit === 'C' ? 'F' : 'C')}
              className="block text-[10px] text-blue-600 dark:text-blue-400 font-semibold"
            >
              °{tempUnit === 'C' ? 'F' : 'C'}
            </button>
          </div>
        </div>
          </>
        )}

        {liveBox}
        {electionBox}
        {whatsappBox}
        {cpoll && <ReaderPoll poll={cpoll} variant="rail" label={`Reader poll · ${country.name}`} />}
      </div>
    );
  }

  // Desktop Left Widget Rail
  return (
    <aside className="w-full h-full space-y-4">
      {country.code === 'NG' && !weatherFailed && (
        <>
      {/* Widget 1: Local Weather & Air Quality Card */}
      <section className="rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 sm:p-5 shadow-xs transition-colors">
        <div className="flex items-center justify-between text-xs mb-3">
          <div className="flex items-center gap-1.5 text-gray-500 dark:text-neutral-400 font-semibold truncate">
            <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span className="truncate">{placeLabel}</span>
          </div>
          <button
            onClick={() => setTempUnit(tempUnit === 'C' ? 'F' : 'C')}
            className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline px-1 py-0.5"
            title="Toggle Celsius / Fahrenheit"
          >
            Switch to °{tempUnit === 'C' ? 'F' : 'C'}
          </button>
        </div>

        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-3xl font-black text-gray-900 dark:text-white tabular-nums tracking-tight">
              {weather ? (tempUnit === 'C' ? `${weather.tempC}°C` : `${weather.tempF}°F`) : '–'}
            </div>
            <div className="text-xs font-medium text-gray-600 dark:text-neutral-300 capitalize mt-0.5">
              {weather?.condition || ''}
            </div>
          </div>
          <div className="text-4xl select-none" role="img" aria-label="Weather icon">
            {weather?.icon || ''}
          </div>
        </div>

        {/* Air quality on its own line (its labels can be long), then humidity and wind */}
        {weather?.aqi != null && (
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-gray-100 dark:border-neutral-800 text-[11px]">
            <span className="text-gray-500 dark:text-neutral-400 flex items-center gap-1">
              <Gauge className="w-3 h-3" />
              Air quality (AQI)
            </span>
            <span className={`px-2 py-0.5 rounded-full font-bold ${AQI_PILL[weather.aqiLevel || 'good']}`}>
              {weather.aqi} · {weather.aqiLabel}
            </span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 pt-3 mt-3 border-t border-gray-100 dark:border-neutral-800 text-[11px]">
          <div className="flex flex-col">
            <span className="text-gray-400 dark:text-neutral-500 flex items-center gap-1">
              <Droplets className="w-3 h-3 text-blue-500" />
              <span>Humidity</span>
            </span>
            <span className="font-bold text-gray-800 dark:text-gray-200 mt-0.5">{weather?.humidity != null ? `${weather.humidity}%` : '–'}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-gray-400 dark:text-neutral-500 flex items-center gap-1">
              <Wind className="w-3 h-3 text-cyan-500" />
              <span>Wind</span>
            </span>
            <span className="font-bold text-gray-800 dark:text-gray-200 mt-0.5">{weather?.windSpeed != null ? `${weather.windSpeed} km/h` : '–'}</span>
          </div>
        </div>
        {weather?.observedAt && (
          <p className="mt-3 text-[10px] text-gray-400 dark:text-neutral-500">
            Updated {weather.observedAt} local time · Data:{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noopener" className="underline">
              Open-Meteo
            </a>
          </p>
        )}
      </section>
        </>
      )}

      {/* Widget 2: Most read */}
      {mostRead.length >= 3 && (
        <section aria-labelledby="most-read" className="rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
          <h2 id="most-read" className="text-xs font-black uppercase tracking-wider text-gray-500 mb-3">
            Most read
          </h2>
          <ol className="space-y-3">
            {mostRead.map((a, i) => (
              <li key={a.id || a.slug} className="flex gap-3">
                <span className="text-lg font-black text-blue-600 dark:text-blue-400 tabular-nums leading-none w-4 shrink-0">{i + 1}</span>
                <Link href={articlePath(a)} className="text-[13px] font-bold leading-snug text-gray-900 dark:text-gray-100 hover:text-blue-700 hover:underline line-clamp-3">
                  {a.title}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Elections: live results while counting, then the upcoming calendar with tabs */}
      <ElectionsWidget section={country.code} limit={5} />

      {/* Voxpolis's book (only while it is on sale) */}
      <BookRailCard />

      {/* Widget 4: WhatsApp channel */}
      {whatsappBox}

      {/* Widget 5: Reader poll (hidden when there is no question from a published story) */}
      {cpoll && <ReaderPoll poll={cpoll} variant="rail" label={`Reader poll · ${country.name}`} />}

      {/* Widget 6: Ad. Stays in view while the reader scrolls. Booked ad → AdSense → nothing. */}
      <div className="sticky top-20">
        <AdSpace placement="rail" section={country.code} adsense="sidebar" fallback={<AdvertiseCard />} />
      </div>
    </aside>
  );
}
