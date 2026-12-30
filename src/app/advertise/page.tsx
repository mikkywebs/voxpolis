import type { Metadata } from 'next';
import Link from 'next/link';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import { getAdSettings } from '@/lib/ads/store';
import { PLACEMENTS, naira } from '@/lib/ads/pricing';
import { SOCIAL } from '@/lib/site';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Advertise with Voxpolis',
  description: 'Reach readers who follow politics in Nigeria, Africa and the world. Sponsored placements on Voxpolis, with prices and online booking.',
  alternates: { canonical: '/advertise' },
};

function Preview({ kind }: { kind: string }) {
  // Small drawings of where each space appears (grey = stories, amber = your ad).
  const story = 'bg-gray-200 dark:bg-gray-700 rounded';
  const ad = 'bg-amber-300/80 dark:bg-amber-600/70 rounded';
  if (kind === 'feed_banner')
    return (
      <div className="space-y-1.5 w-full">
        <div className={`${story} h-1.5 w-full`} />
        <div className={`${story} h-1.5 w-11/12`} />
        <div className={`${story} h-1.5 w-full`} />
        <div className={`${ad} h-3 w-10/12 mx-auto`} />
      </div>
    );
  if (kind === 'header')
    return (
      <div className="space-y-1.5 w-full">
        <div className="bg-gray-400 dark:bg-gray-600 rounded h-2 w-full" />
        <div className={`${ad} h-3 w-10/12 mx-auto`} />
        <div className={`${story} h-1.5 w-full`} />
        <div className={`${story} h-1.5 w-11/12`} />
        <div className={`${story} h-1.5 w-full`} />
      </div>
    );
  if (kind === 'home_side')
    return (
      <div className="flex gap-1.5 w-full">
        <div className="bg-gray-400 dark:bg-gray-600 rounded h-12 flex-[2]" />
        <div className={`${ad} h-12 flex-1`} />
      </div>
    );
  if (kind === 'story_inline')
    return (
      <div className="space-y-1.5 w-full">
        <div className={`${story} h-1.5 w-full`} />
        <div className={`${story} h-1.5 w-11/12`} />
        <div className={`${ad} h-5 w-full`} />
        <div className={`${story} h-1.5 w-full`} />
        <div className={`${story} h-1.5 w-10/12`} />
      </div>
    );
  if (kind === 'grid_card')
    return (
      <div className="grid grid-cols-3 gap-1 w-full">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`${i === 4 ? ad : story} h-5`} />
        ))}
      </div>
    );
  if (kind === 'story_end')
    return (
      <div className="space-y-1.5 w-full">
        <div className={`${story} h-1.5 w-full`} />
        <div className={`${story} h-1.5 w-9/12`} />
        <div className={`${ad} h-5 w-full`} />
        <div className="grid grid-cols-2 gap-1">
          <div className={`${story} h-3`} />
          <div className={`${story} h-3`} />
        </div>
      </div>
    );
  if (kind === 'rail')
    return (
      <div className="flex gap-1.5 w-full">
        <div className={`${ad} w-4 h-12`} />
        <div className="flex-1 space-y-1.5">
          <div className={`${story} h-1.5`} />
          <div className={`${story} h-1.5 w-11/12`} />
          <div className={`${story} h-1.5`} />
          <div className={`${story} h-1.5 w-10/12`} />
        </div>
      </div>
    );
  return (
    <div className="grid grid-cols-3 gap-1 w-full">
      {[0, 1, 2].map((i) => (
        <div key={i} className={`${i === 1 ? ad : story} h-5`} />
      ))}
    </div>
  );
}

export default async function AdvertisePage() {
  const s = await getAdSettings();
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <ArticleChrome countryCode="NG" />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-10 space-y-10 text-[16px] leading-relaxed">
        <header className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-black">Advertise with Voxpolis</h1>
          <p className="text-lg text-gray-700 dark:text-gray-300">
            Reach readers who follow politics, policy and public affairs in Nigeria, across Africa and around the world.
          </p>
          <p className="text-gray-600 dark:text-gray-400">
            Choose where your ad appears, or let us place it for you. You see the price before you book, and our team checks every ad before it
            goes live.
          </p>
          {s.booking_open && (
            <Link href="/advertise/book" className="inline-block px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-black shadow-md">
              Book your ad now →
            </Link>
          )}
        </header>

        <section className="space-y-4" aria-labelledby="spaces">
          <h2 id="spaces" className="text-2xl font-black">Where your ad can appear</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {PLACEMENTS.map((p) => (
              <div key={p.key} className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 flex gap-4">
                <div className="w-20 shrink-0 pt-1">
                  <Preview kind={p.key} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold">{p.name}</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{p.where}</p>
                  <p className="text-xs text-gray-500 mt-1">{p.devices}</p>
                  <p className="text-sm font-bold text-blue-700 dark:text-blue-400 mt-2">From {naira(s.daily[p.key] * s.shared_factor * Math.min(...Object.values(s.section_factor)))} a day</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Each ad is your image, linking to your website, with a small &quot;Sponsored&quot; tag. Put your message, logo and call to action on the
            image itself. Without an image we show your headline, a short line of text and a button instead. Most of our readers use phones, so
            spaces that appear on phones reach the most people.
          </p>
        </section>

        <section className="space-y-3" aria-labelledby="how-priced">
          <h2 id="how-priced" className="text-2xl font-black">How the price is worked out</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-gray-700 dark:text-gray-300">
            <li>
              <strong>Space:</strong> each space has a daily rate.
            </li>
            <li>
              <strong>Section:</strong> the whole site costs the most; Nigeria, Africa or World only costs less.
            </li>
            <li>
              <strong>Exclusive or shared:</strong> exclusive means your ad is the only one in that space. Shared means it rotates with up to{' '}
              {s.max_shared - 1} other advertisers, for {Math.round(s.shared_factor * 100)}% of the price.
            </li>
            <li>
              <strong>Length:</strong> the minimum booking is {s.min_days} days.{' '}
              {s.discounts
                .slice()
                .sort((a, b) => a.min_days - b.min_days)
                .map((d) => `${d.pct}% off for ${d.min_days} days or more`)
                .join(', ')}
              .
            </li>
            <li>
              <strong>Several spaces:</strong> book as many spaces as you like in one order and pay once.{' '}
              {s.bundle_pct > 0 && `Book ${s.bundle_min} or more and get ${s.bundle_pct}% off every space.`}
            </li>
            <li>
              <strong>No design yet?</strong> We can design your ad for {naira(s.design_fee ?? 10000)}, plus {naira(s.design_extra_fee ?? 5000)} for each extra size. Send your logo, colours and what you want to say; allow 1 extra day.
            </li>
            <li>
              <strong>Paying from abroad:</strong> prices are in naira. Visa and Mastercard cards from any country work, and your bank converts the amount.
            </li>
          </ul>
        </section>

        <section className="space-y-4" aria-labelledby="book">
          <h2 id="book" className="text-2xl font-black">Get a price and book</h2>
          {s.booking_open ? (
            <div className="rounded-2xl bg-gradient-to-br from-[#0f172a] via-blue-900 to-blue-700 text-white p-6 sm:p-8 space-y-3">
              <p className="text-lg font-bold">Pick your space, see the exact price and pay online in about 3 minutes.</p>
              <p className="text-white/80 text-[15px]">Secure payment by Paystack: card, bank transfer or USSD. Full refund if we can’t run your ad.</p>
              <Link href="/advertise/book" className="inline-block mt-1 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 font-black shadow-lg">
                Book your ad →
              </Link>
            </div>
          ) : (
            <p>Online booking is closed for now. Please contact us below.</p>
          )}
        </section>

        <section className="space-y-3" aria-labelledby="rules">
          <h2 id="rules" className="text-2xl font-black">Our advertising rules</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-gray-700 dark:text-gray-300">
            <li>
              <strong>Our reporting is independent.</strong> Advertisers have no say over what we cover or how. Ads never appear inside the text of a
              story about the advertiser.
            </li>
            <li>Every ad is clearly labelled &quot;Sponsored&quot; and checked by our team before it goes live.</li>
            <li>
              <strong>Political ads</strong> are labelled &quot;Paid political advertisement&quot; with the name of who paid for them, and must follow
              Nigerian law on campaign advertising. We may ask for proof of who is paying.
            </li>
            <li>We do not accept ads that are false or misleading, hateful, violent, adult, for gambling, or that imitate news stories.</li>
            <li>We may decline or remove any ad. If we remove an ad before it starts, you get a full refund.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-2">
          <h2 className="text-xl font-black">Talk to us</h2>
          <p className="text-gray-700 dark:text-gray-300">
            For packages, current readership figures or a custom campaign, email{' '}
            <a href="mailto:contact@voxpolis.app" className="text-blue-600 font-bold hover:underline">
              contact@voxpolis.app
            </a>{' '}
            or see our <Link href="/contact" className="text-blue-600 font-bold hover:underline">contact page</Link>. You can also follow us on{' '}
            <a href={SOCIAL.whatsapp.url} target="_blank" rel="noopener" className="text-blue-600 font-bold hover:underline">
              WhatsApp
            </a>
            .
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
