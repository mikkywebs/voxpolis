import type { Metadata } from 'next';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import Recover from './Recover';

export const metadata: Metadata = { title: 'Get a new download link', robots: { index: false, follow: true } };

export default function Page() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="AFRICA" />
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-12 space-y-5">
        <h1 className="text-3xl font-black">Lost your download link?</h1>
        <p>Enter the email you used and the payment reference from your Paystack receipt. It starts with VXB-.</p>
        <Recover />
      </main>
      <Footer />
    </div>
  );
}
