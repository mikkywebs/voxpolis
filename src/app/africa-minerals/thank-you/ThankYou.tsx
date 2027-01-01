'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

type State = { kind: 'checking' } | { kind: 'paid'; link: string | null; expires?: string } | { kind: 'unpaid' } | { kind: 'problem'; reason: string };

export default function ThankYou() {
  const params = useSearchParams();
  const reference = params.get('reference') || params.get('trxref') || '';
  const [state, setState] = useState<State>({ kind: 'checking' });

  useEffect(() => {
    if (!reference) return setState({ kind: 'problem', reason: 'no_reference' });
    let tries = 0;
    let stop = false;
    async function check() {
      try {
        const r = await fetch(`/api/book/verify?reference=${encodeURIComponent(reference)}`, { cache: 'no-store' });
        const d = await r.json();
        if (stop) return;
        if (d.ok && d.paid) return setState({ kind: 'paid', link: d.link, expires: d.expires });
        // Paystack can take a few seconds to settle a bank transfer: check again a few times.
        if (d.reason === 'not_paid' && tries++ < 4) return void setTimeout(check, 3000);
        if (d.reason === 'not_paid') return setState({ kind: 'unpaid' });
        setState({ kind: 'problem', reason: d.reason || 'error' });
      } catch {
        if (!stop && tries++ < 4) setTimeout(check, 3000);
        else if (!stop) setState({ kind: 'problem', reason: 'error' });
      }
    }
    check();
    return () => {
      stop = true;
    };
  }, [reference]);

  if (state.kind === 'checking')
    return (
      <div className="text-center space-y-3">
        <div className="mx-auto h-10 w-10 rounded-full border-4 border-gray-300 border-t-red-600 animate-spin" />
        <p className="font-bold">Checking your payment with Paystack…</p>
      </div>
    );

  if (state.kind === 'paid')
    return (
      <div className="space-y-5">
        <h1 className="text-3xl font-black">Thank you. Your book is ready.</h1>
        {state.link ? (
          <a href={state.link} className="block text-center rounded-xl bg-red-600 hover:bg-red-700 px-5 py-4 text-lg font-black text-white shadow-md">
            Download the PDF
          </a>
        ) : (
          <p className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm">Your payment is confirmed. Write to contact@voxpolis.app with your reference and we will send your download link.</p>
        )}
        <div className="rounded-xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 p-4 text-sm space-y-2">
          <p>
            <strong>Save the file as soon as it downloads.</strong> This link works for 24 hours and up to 5 downloads.
          </p>
          <p>
            Your payment reference: <strong className="font-mono">{reference}</strong>. Keep it (it is also on your Paystack receipt). If you lose the file, get a new link at{' '}
            <Link href="/africa-minerals/recover" className="underline font-bold">Lost your link?</Link>
          </p>
        </div>
      </div>
    );

  if (state.kind === 'unpaid')
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-black">Payment not completed</h1>
        <p>Paystack has not confirmed a payment for this order. If you cancelled or the payment failed, no money was taken.</p>
        <p className="text-sm text-gray-600">If money left your account, it may take a few minutes to confirm. Check again shortly at <Link href="/africa-minerals/recover" className="underline">Lost your link?</Link> using reference <span className="font-mono">{reference}</span>.</p>
        <Link href="/africa-minerals#buy" className="inline-block rounded-xl bg-red-600 px-5 py-3 font-black text-white">Try again</Link>
      </div>
    );

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-black">We could not confirm this payment</h1>
      <p>
        {state.reason === 'amount' || state.reason === 'currency'
          ? 'The amount paid does not match the price of the book. Please write to contact@voxpolis.app with your reference and we will sort it out.'
          : 'Something went wrong while checking. If you paid, your money is safe: write to contact@voxpolis.app with your Paystack reference and we will send your link.'}
      </p>
      {reference && <p className="text-sm">Reference: <span className="font-mono">{reference}</span></p>}
    </div>
  );
}
