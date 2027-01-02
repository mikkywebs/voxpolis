'use client';

import { useState } from 'react';
import { useBookPrice } from './useBookPrice';

/** Email + Buy Now. The server sets the price and opens Paystack (charged in naira). */
export default function BuyBox({ open: open0, ngn, usd, pages, id = 'buy', compact = false }: { open: boolean; ngn: string; usd: string | null; pages: number; id?: string; compact?: boolean }) {
  const p = useBookPrice({ open: open0, ngn, usd });
  const open = p.open;
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const abroad = p.local === 'usd' && !!p.usd;

  async function buy(e: React.FormEvent) {
    e.preventDefault();
    if (!open || busy) return;
    setErr('');
    setBusy(true);
    try {
      const r = await fetch('/api/book/buy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.url) throw new Error(d.error || 'Could not open the payment page. Please try again.');
      window.location.href = d.url;
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <form id={id} onSubmit={buy} className={`scroll-mt-24 rounded-2xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 shadow-xl ${compact ? 'p-4' : 'p-5 sm:p-6'} space-y-3 font-sans text-gray-900 dark:text-white`}>
      <div>
        <span className="text-4xl font-black">{abroad ? p.usd : p.ngn}</span>
        {abroad ? (
          <span className="block text-sm font-semibold text-gray-500 mt-0.5">Charged as {p.ngn}; your bank converts it</span>
        ) : (
          p.usd && p.local === null && <span className="block text-sm font-semibold text-gray-500 mt-0.5">about {p.usd}</span>
        )}
      </div>
      {!compact && <p className="text-sm text-gray-600 dark:text-gray-400">{pages}-page PDF · instant download · facts as of 1 January 2027</p>}
      <label className="block">
        <span className="text-sm font-bold text-gray-800 dark:text-gray-200">Your email</span>
        <input
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={!open}
          className="mt-1 w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3.5 py-3 text-base focus:outline-none focus:ring-2 focus:ring-red-600 disabled:opacity-60"
        />
      </label>
      <button
        type="submit"
        disabled={!open || busy}
        className="w-full rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed px-5 py-3.5 text-lg font-black text-white shadow-md transition"
      >
        {!open ? 'Coming soon' : busy ? 'Opening secure payment…' : 'Buy Now'}
      </button>
      {err && <p className="text-sm font-semibold text-red-700 dark:text-red-400">{err}</p>}
      <p className="text-xs text-gray-500 leading-relaxed">
        <strong className="text-gray-700 dark:text-gray-300">Secure payment by Paystack:</strong> Visa, Mastercard, Verve, bank transfer or USSD. Cards from any country work. The PDF downloads straight after payment.
      </p>
    </form>
  );
}
