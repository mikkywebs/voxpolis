'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { currentSubscription, iosNeedsHomeScreen, pushSupported, Topic, TOPIC_NAMES, turnOnAlerts } from './pushClient';

/**
 * Polite alerts invitation on story pages: shows after the reader has spent ~25s or scrolled half the story,
 * never on first page load, and not again for 14 days after "Not now".
 */
export default function AlertsPrompt({ section }: { section: string }) {
  const [show, setShow] = useState(false);
  const [topics, setTopics] = useState<Topic[]>(['NG', 'AFRICA', 'WORLD'].includes(section) ? [section as Topic] : ['NG']);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!pushSupported() || iosNeedsHomeScreen() || Notification.permission === 'denied') return;
    try {
      const until = Number(localStorage.getItem('voxpolis_alerts_snooze') || 0);
      if (until > Date.now()) return;
    } catch {}
    let done = false;
    const open = async () => {
      if (done) return;
      done = true;
      if (await currentSubscription()) return; // already getting alerts
      setShow(true);
    };
    const t = setTimeout(open, 25000);
    const onScroll = () => {
      const h = document.documentElement;
      if (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight) > 0.5) open();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  if (!show) return null;

  const toggle = (t: Topic) => setTopics((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]));
  const notNow = () => {
    try {
      localStorage.setItem('voxpolis_alerts_snooze', String(Date.now() + 14 * 86400000));
    } catch {}
    setShow(false);
  };
  const turnOn = async () => {
    if (!topics.length) return setMsg('Choose at least one section.');
    setBusy(true);
    setMsg('');
    const r = await turnOnAlerts(topics);
    setBusy(false);
    if (r.ok) {
      setMsg('Alerts are on. You can change them any time on the Alerts page.');
      setTimeout(() => setShow(false), 3000);
    } else setMsg(r.error || 'Something went wrong.');
  };

  return (
    <div role="dialog" aria-label="Get Voxpolis news alerts" className="fixed bottom-4 left-4 right-4 sm:right-auto sm:w-[360px] z-50 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-2xl p-4 font-sans">
      <p className="font-black text-gray-900 dark:text-white">Get alerts when big political news breaks</p>
      <p className="text-xs text-gray-500 mt-0.5">At most 3 alerts a day. Choose what you want:</p>
      <div className="mt-3 space-y-1.5">
        {(Object.keys(TOPIC_NAMES) as Topic[]).map((t) => (
          <label key={t} className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={topics.includes(t)} onChange={() => toggle(t)} />
            {TOPIC_NAMES[t]}
          </label>
        ))}
      </div>
      {msg && <p className="mt-2 text-xs text-gray-700 dark:text-gray-300">{msg}</p>}
      <div className="mt-3 flex items-center gap-2">
        <button type="button" disabled={busy} onClick={turnOn} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold disabled:opacity-50">
          {busy ? 'Turning on…' : 'Turn on alerts'}
        </button>
        <button type="button" onClick={notNow} className="px-3 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
          Not now
        </button>
        <Link href="/alerts" className="ml-auto text-xs text-blue-600 hover:underline">
          More
        </Link>
      </div>
    </div>
  );
}
