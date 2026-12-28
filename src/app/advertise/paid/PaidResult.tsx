'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

/** Paystack sends the customer back here with ?reference=... We confirm the payment with Paystack on the server. */
export default function PaidResult() {
  const [state, setState] = useState<{ status: 'checking' | 'paid' | 'failed'; ref?: string }>({ status: 'checking' });
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get('reference') || '';
    if (!ref) return setState({ status: 'failed' });
    let tries = 0;
    const check = () =>
      fetch(`/api/ads/pay?reference=${encodeURIComponent(ref)}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.ok) setState({ status: 'paid', ref: d.booking_ref });
          else if (++tries < 4) setTimeout(check, 2500); // bank transfers can take a few seconds
          else setState({ status: 'failed', ref: d.booking_ref });
        })
        .catch(() => (++tries < 4 ? setTimeout(check, 2500) : setState({ status: 'failed' })));
    check();
  }, []);

  if (state.status === 'checking')
    return (
      <div className="text-center space-y-3">
        <div className="mx-auto w-12 h-12 rounded-full border-4 border-blue-200 border-t-blue-700 animate-spin" />
        <p className="font-bold">Confirming your payment…</p>
      </div>
    );

  if (state.status === 'paid')
    return (
      <div className="vx-step-in rounded-3xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-8 text-center space-y-3">
        <div className="mx-auto w-16 h-16 rounded-full bg-blue-700 text-white flex items-center justify-center text-3xl">✓</div>
        <h1 className="text-2xl font-black">Payment received. Thank you!</h1>
        {state.ref && (
          <p>
            Your booking reference is <strong>{state.ref}</strong>.
          </p>
        )}
        <p className="text-gray-600 dark:text-gray-300">Our editor will check your ad, usually within 24 hours, and let you know when it goes live. Paystack has emailed your receipt.</p>
        <Link href="/" className="inline-block mt-2 font-bold text-blue-700 hover:underline">Back to Voxpolis →</Link>
      </div>
    );

  return (
    <div className="rounded-3xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-8 text-center space-y-3">
      <h1 className="text-2xl font-black">We couldn’t confirm the payment yet</h1>
      <p className="text-gray-600 dark:text-gray-300">
        If money left your account, don’t pay again. Bank transfers can take a few minutes. We will confirm it and contact you.
        {state.ref && (
          <>
            {' '}Your reference is <strong>{state.ref}</strong>.
          </>
        )}
      </p>
      <div className="flex justify-center gap-4 pt-1">
        <Link href="/advertise/book" className="font-bold text-blue-700 hover:underline">Try again</Link>
        <Link href="/contact" className="font-bold text-blue-700 hover:underline">Contact us</Link>
      </div>
    </div>
  );
}
