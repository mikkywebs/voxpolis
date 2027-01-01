import type { Metadata } from 'next';
import Link from 'next/link';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';

export const metadata: Metadata = {
  title: 'Refund Policy',
  description: 'Refunds for Voxpolis digital products, such as PDF guides: when we refund, how to ask, and how long it takes.',
  alternates: { canonical: '/refunds' },
};

export default function RefundsPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="NG" />
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-10 space-y-6 text-[16px] leading-relaxed">
        <header className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-black">Refund policy</h1>
          <p className="text-sm text-gray-500">Last updated: 1 January 2027</p>
          <p>This policy covers digital products sold on voxpolis.app, such as PDF guides. Advertising bookings have their own terms on the booking page.</p>
        </header>
        <section className="space-y-2">
          <h2 className="text-xl font-black">When we refund you</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>You paid but could not download the file, and we cannot fix it within 7 days of your message.</li>
            <li>The file is damaged or will not open, and a replacement does not solve it.</li>
            <li>You were charged twice for the same order. We refund the extra payment.</li>
          </ul>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-black">When we do not refund</h2>
          <p>Because a PDF can be kept once downloaded, we do not refund a guide that downloaded and opened correctly simply because you changed your mind. Please read the free sample before you buy.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-black">How to ask</h2>
          <p>
            Email <a href="mailto:contact@voxpolis.app" className="underline">contact@voxpolis.app</a> within 14 days of payment with your email address and your Paystack payment reference (it starts with VXB-). We reply within 3 working days. Approved refunds go back to the original payment method through Paystack; your bank may take 5 to 10 working days to show them.
          </p>
          <p>
            Lost your download? You do not need a refund: get a fresh link on the <Link href="/africa-minerals/recover" className="underline">Lost your link?</Link> page.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
