'use client';

import { useEffect, useState } from 'react';
import { currentSubscription, iosNeedsHomeScreen, pushSupported, savedTopics, Topic, TOPIC_NAMES, turnOffAlerts, turnOnAlerts } from '@/components/push/pushClient';

export default function AlertsSettings() {
  const [ready, setReady] = useState(false);
  const [on, setOn] = useState(false);
  const [topics, setTopics] = useState<Topic[]>(['NG']);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [support, setSupport] = useState<'ok' | 'none' | 'ios' | 'blocked'>('ok');

  useEffect(() => {
    (async () => {
      if (!pushSupported()) setSupport('none');
      else if (iosNeedsHomeScreen()) setSupport('ios');
      else if (Notification.permission === 'denied') setSupport('blocked');
      const sub = await currentSubscription().catch(() => null);
      setOn(!!sub);
      const t = savedTopics();
      if (t.length) setTopics(t);
      setReady(true);
    })();
  }, []);

  const toggle = (t: Topic) => setTopics((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]));
  const save = async () => {
    if (!topics.length) return setMsg('Choose at least one section, or turn alerts off.');
    setBusy(true);
    setMsg('');
    const r = await turnOnAlerts(topics);
    setBusy(false);
    if (r.ok) {
      setOn(true);
      setMsg('Saved. You will get alerts for the sections ticked.');
    } else setMsg(r.error || 'Something went wrong.');
  };
  const off = async () => {
    setBusy(true);
    await turnOffAlerts();
    setBusy(false);
    setOn(false);
    setMsg('Alerts are off.');
  };

  if (!ready) return <p className="text-sm text-gray-500">Loading…</p>;
  if (support === 'none') return <p className="text-sm text-gray-600">This browser does not support news alerts. Follow our WhatsApp Channel instead.</p>;
  if (support === 'ios')
    return (
      <p className="text-sm text-gray-600 dark:text-gray-300">
        On iPhone and iPad, alerts work only from the Home Screen: tap <strong>Share</strong> → <strong>Add to Home Screen</strong>, open Voxpolis from there, and come back to this page. Or follow our WhatsApp Channel.
      </p>
    );

  return (
    <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-4">
      <p className="text-sm font-bold">{on ? '✓ Alerts are on in this browser' : 'Alerts are off in this browser'}</p>
      {support === 'blocked' && <p className="text-sm text-amber-700">Your browser is blocking alerts for voxpolis.app. Allow notifications in the browser settings, then come back.</p>}
      <div className="space-y-2">
        {(Object.keys(TOPIC_NAMES) as Topic[]).map((t) => (
          <label key={t} className="flex items-center gap-2 text-[15px] cursor-pointer">
            <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={topics.includes(t)} onChange={() => toggle(t)} />
            {TOPIC_NAMES[t]}
          </label>
        ))}
      </div>
      {msg && <p className="text-sm text-gray-700 dark:text-gray-300">{msg}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || support === 'blocked'} onClick={save} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold disabled:opacity-50">
          {on ? 'Save changes' : 'Turn on alerts'}
        </button>
        {on && (
          <button type="button" disabled={busy} onClick={off} className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-bold">
            Turn off alerts
          </button>
        )}
      </div>
    </div>
  );
}
