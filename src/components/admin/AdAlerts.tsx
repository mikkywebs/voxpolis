'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

/**
 * Alerts for new ad bookings and confirmed payments, inside admin only.
 * - a red badge with the number of orders waiting for review (on the Ads link)
 * - a pop-up when a new booking arrives or a payment is confirmed (checked every minute while admin is open)
 */
interface Order {
  ref: string;
  advertiser: string;
  total: number;
  spaces: number;
  paid: boolean;
  created_at: string;
  paid_at: string | null;
}
interface Alerts {
  waiting: number;
  paidWaiting: number;
}
const Ctx = createContext<Alerts>({ waiting: 0, paidWaiting: 0 });
const SEEN_KEY = 'vx-ad-alerts-seen';
const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;

function readSeen(): Record<string, true> {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}');
  } catch {
    return {};
  }
}
function writeSeen(s: Record<string, true>) {
  try {
    const keys = Object.keys(s).slice(-300); // keep it small
    localStorage.setItem(SEEN_KEY, JSON.stringify(Object.fromEntries(keys.map((k) => [k, true]))));
  } catch {}
}

export function AdAlertsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Alerts>({ waiting: 0, paidWaiting: 0 });
  const [toasts, setToasts] = useState<{ key: string; text: string; paid: boolean }[]>([]);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const { data } = await createClient().auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        const res = await fetch('/api/admin/ad-alerts', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
        if (!res.ok) return;
        const d = await res.json();
        if (!alive) return;
        setState({ waiting: d.waiting || 0, paidWaiting: d.paidWaiting || 0 });
        // Pop-ups for anything not alerted before (in this browser).
        const seen = readSeen();
        const fresh: { key: string; text: string; paid: boolean }[] = [];
        for (const o of (d.orders || []) as Order[]) {
          const space = `${o.spaces} ${o.spaces === 1 ? 'space' : 'spaces'}`;
          if (!seen[`${o.ref}:new`]) {
            seen[`${o.ref}:new`] = true;
            if (!o.paid) fresh.push({ key: `${o.ref}:new`, text: `New ad booking ${o.ref} · ${o.advertiser} · ${space} · ${naira(o.total)}`, paid: false });
          }
          if (o.paid && !seen[`${o.ref}:paid`]) {
            seen[`${o.ref}:paid`] = true;
            fresh.push({ key: `${o.ref}:paid`, text: `Payment confirmed ${o.ref} · ${o.advertiser} · ${naira(o.total)} · ready to review`, paid: true });
          }
        }
        writeSeen(seen);
        if (fresh.length) {
          setToasts((t) => [...fresh, ...t].slice(0, 4));

        }
      } catch {}
    };
    check();
    const t = setInterval(() => document.visibilityState === 'visible' && check(), 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <Ctx.Provider value={state}>
      {children}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[100] space-y-2 w-[min(92vw,380px)] font-sans" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.key} className={`rounded-2xl shadow-2xl border p-4 text-sm text-white ${t.paid ? 'bg-emerald-700 border-emerald-500' : 'bg-slate-900 border-red-500'}`}>
              <p className="font-black">{t.paid ? '✅ Payment confirmed' : '🆕 New ad booking'}</p>
              <p className="mt-1 text-white/90">{t.text}</p>
              <div className="mt-2 flex gap-4">
                <Link href="/admin/ads" className="font-black underline" onClick={() => setToasts((x) => x.filter((y) => y.key !== t.key))}>
                  Open Ads manager
                </Link>
                <button type="button" className="font-bold text-white/70" onClick={() => setToasts((x) => x.filter((y) => y.key !== t.key))}>
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Ctx.Provider>
  );
}

/** Red badge with the number of orders waiting for review. Shows nothing when there are none. */
export function AdsBadge() {
  const { waiting, paidWaiting } = useContext(Ctx);
  if (!waiting) return null;
  return (
    <span
      title={`${waiting} waiting for review${paidWaiting ? `, ${paidWaiting} already paid` : ''}`}
      className="ml-2 inline-flex min-w-[22px] h-[22px] px-1.5 items-center justify-center rounded-full bg-red-600 text-white text-[12px] font-black align-middle animate-pulse"
    >
      {waiting}
    </span>
  );
}
