import type { Metadata } from 'next';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import PaidResult from './PaidResult';

export const metadata: Metadata = { title: 'Payment · Voxpolis', robots: { index: false, follow: false } };

export default function PaidPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="NG" />
      <main className="flex-1 max-w-xl mx-auto w-full px-4 sm:px-6 py-12">
        <PaidResult />
      </main>
      <Footer />
    </div>
  );
}
