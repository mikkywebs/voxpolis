import type { Metadata } from 'next';
import Link from 'next/link';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import { getAdSettings } from '@/lib/ads/store';
import { paystackReady } from '@/lib/paystack';
import BookingWizard from './BookingWizard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Book your ad · Voxpolis',
  description: 'Choose your ad space on Voxpolis, see the exact price and pay securely online.',
  alternates: { canonical: '/advertise/book' },
  robots: { index: false, follow: true },
};

export default async function BookAdPage() {
  const s = await getAdSettings();
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="NG" />
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
        <header className="space-y-2">
          <Link href="/advertise" className="text-sm font-bold text-blue-700 hover:underline">← Advertise with Voxpolis</Link>
          <h1 className="text-3xl font-black">Book your ad</h1>
          <p className="text-gray-600 dark:text-gray-300">A few quick questions. You see the exact price before you pay.</p>
        </header>
        {s.booking_open ? (
          <BookingWizard settings={s} online={paystackReady()} />
        ) : (
          <p className="rounded-2xl bg-white dark:bg-gray-900 p-6">Online booking is closed for now. Please <Link href="/contact" className="underline font-bold">contact us</Link>.</p>
        )}
      </main>
      <Footer />
    </div>
  );
}
