import type { Metadata } from 'next';
import { Suspense } from 'react';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import ThankYou from './ThankYou';

export const metadata: Metadata = { title: 'Your download', robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="AFRICA" />
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-12">
        <Suspense fallback={<p>Checking your payment…</p>}>
          <ThankYou />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
