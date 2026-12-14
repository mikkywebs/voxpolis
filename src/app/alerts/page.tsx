import type { Metadata } from 'next';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import AlertsSettings from './AlertsSettings';

export const metadata: Metadata = {
  title: 'News alerts',
  description: 'Choose Voxpolis alerts for Nigerian, African and world politics. At most three a day; turn them off any time.',
  alternates: { canonical: '/alerts' },
  robots: { index: false, follow: true },
};

export default function AlertsPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="NG" />
      <main className="flex-1 max-w-xl mx-auto w-full px-4 sm:px-6 py-10 space-y-6">
        <header className="space-y-2">
          <h1 className="text-3xl font-black">News alerts</h1>
          <p className="text-gray-600 dark:text-gray-300">
            Get a notification when big political news breaks. Choose the sections you care about. You get at most three alerts a day, and you can turn them off any time.
          </p>
        </header>
        <AlertsSettings />
        <p className="text-xs text-gray-500">We store only the technical address your browser gives us for alerts and the sections you chose. No name or email.</p>
      </main>
      <Footer />
    </div>
  );
}
