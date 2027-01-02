import type { Metadata } from 'next';
import Link from 'next/link';
import ArticleChrome from '@/components/article/ArticleChrome';
import Footer from '@/components/layout/Footer';
import BuyBox from '@/components/book/BuyBox';
import { Bars, Columns, CountUp, Reveal } from '@/components/book/Motion';
import { BOOK, getBookSettings, naira, salesAllowed } from '@/lib/book';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;

const TITLE = 'The New Scramble for Africa: US, China and Critical Minerals (PDF)';
const DESC =
  "Who is buying Africa's minerals? A 118-page 2027 report on cobalt, copper, lithium and rare earths: the US-China rivalry, history, leaders' records, export bans, country profiles and deals.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  alternates: { canonical: BOOK.slug },
  keywords: [
    'critical minerals Africa',
    'Africa minerals US China',
    'new scramble for Africa',
    'DRC cobalt export ban',
    'Zimbabwe lithium export ban',
    'lithium in Nigeria',
    'rare earths Africa',
    'Lobito Corridor',
    'DRC US minerals deal',
    'African countries with lithium',
  ],
  openGraph: {
    type: 'website',
    url: BOOK.slug,
    title: "Who Is Buying Africa's Future? | The New Scramble for Africa (PDF)",
    description: DESC,
    images: [{ url: BOOK.shareImage, width: 1200, height: 630, alt: 'The New Scramble for Africa, a Voxpolis guide' }],
  },
  twitter: { card: 'summary_large_image', title: "Who Is Buying Africa's Future?", description: DESC, images: [BOOK.shareImage] },
};

const INSIDE = [
  ['150 years of history, from Berlin to Beijing', 'Gold empires, the 1884 Berlin Conference, independence-era nationalisations, the debt years and China’s minerals-for-infrastructure deals, with flowcharts.'],
  ['What each leader did with the mines', 'Mobutu to Tshisekedi, Kaunda to Hichilema, Magufuli’s US$190 billion tax bill, Mugabe’s diamonds, Guinea’s generals, the Sahel juntas, Nigeria from Obasanjo to Tinubu, and Ghana’s GoldBod.'],
  ['Which African countries hold which minerals', 'Cobalt, copper, lithium, manganese, graphite, rare earths, platinum, bauxite, uranium and gold, with Africa’s share of world supply.'],
  ['Major deals involving the US, China, Europe and the Gulf', 'The DRC–US partnership, the Orion–Glencore deal, China’s zero tariffs, the EU’s strategic projects and the UAE’s copper bets.'],
  ['Country profiles, and who gains and who loses', '20 countries from the DR Congo, Zambia and Zimbabwe to Nigeria, Guinea, Ghana, Namibia, Malawi and Angola, each with what to watch in 2027.'],
  ['Scenarios for 2027 to 2030', 'Four ways the race could go, with the signs to watch for each.'],
  ['A chart, tables, a timeline, a deal checklist and sources', 'A ten-question checklist to judge any mineral deal, a 2027 watch calendar, companies to know, a glossary and ${BOOK.sources} linked sources.'],
];

const FOR = [
  ['Students', 'A clear starting point for essays, projects and dissertations, with sources you can cite.'],
  ['Researchers', 'Country-by-country facts, policy tables and a timeline in one place, current to 1 January 2027.'],
  ['Journalists', 'Background for stories on mining, trade and diplomacy, plus questions to ask about any deal.'],
  ['Investors', 'The political and policy picture behind African mining, country by country. Not investment advice.'],
  ['Policy readers', 'What export bans, state stakes and corridors are achieving, and where they fail.'],
];

/** Free answers to the questions people search for, each pointing to the chapter that goes deeper. */
const ANSWERS: { q: string; a: string; ch: string }[] = [
  {
    q: 'What are Africa’s critical minerals?',
    a: 'Critical minerals are materials an economy badly needs and could struggle to replace. Africa supplies several in large amounts: cobalt and copper from the DR Congo and Zambia, platinum and manganese from South Africa, bauxite from Guinea, lithium from Zimbabwe, Mali and Nigeria, graphite from Mozambique, Madagascar and Tanzania, and uranium from Namibia and Niger.',
    ch: 'Chapters 2 and 3',
  },
  {
    q: 'Which African country produces the most cobalt?',
    a: 'The Democratic Republic of the Congo, by far. It mined about 73% of the world’s cobalt in 2025, mostly alongside copper in Haut-Katanga and Lualaba. Most of it is refined in China.',
    ch: 'Chapter 4: DR Congo',
  },
  {
    q: 'Why did the DRC ban cobalt exports?',
    a: 'To support prices. The DRC halted cobalt exports in February 2025, switched to quotas of 96,600 tonnes a year, then announced a new halt from 30 November 2026 after prices fell by about 40% between July and November. It plans to review the halt after four months.',
    ch: 'Chapters 4 and 6',
  },
  {
    q: 'Which African countries have lithium?',
    a: 'Zimbabwe is Africa’s leading producer. Mali (Goulamina) and Nigeria (Nasarawa and other states) are producing, Ghana approved its first lithium mine at Ewoyaa in 2026, and Namibia and the DR Congo (Manono) have major projects.',
    ch: 'Chapter 3: Lithium',
  },
  {
    q: 'Is there lithium in Nigeria?',
    a: 'Yes. In July 2026 Nigeria opened a US$250 million Chinese-built lithium processing plant in Nasarawa State that can handle about 6,000 tonnes of ore a day. The government says licences now go only to investors who process minerals inside Nigeria.',
    ch: 'Chapter 4: Nigeria',
  },
  {
    q: 'What is Zimbabwe’s lithium export ban?',
    a: 'Zimbabwe banned raw lithium ore exports in 2022 and set a ban on lithium concentrate exports from 1 January 2027, so that only processed lithium sulphate may leave the country. Producers asked for a nine-month delay; in December 2026 the government said the ban still stood.',
    ch: 'Chapter 4: Zimbabwe',
  },
  {
    q: 'Where are rare earths found in Africa?',
    a: 'Malawi became a producer when Kangankunde made its first concentrate in December 2026. Angola (Longonjo), Tanzania (Ngualla), South Africa (Phalaborwa) and Namibia (Lofdal) have advanced projects. Benchmark Mineral Intelligence estimates Africa could supply about 9% of world rare earths by 2029.',
    ch: 'Chapter 3: Rare earths',
  },
  {
    q: 'What is the DRC–US minerals deal?',
    a: 'A Strategic Partnership Agreement signed on 4 December 2025. It gives US companies a right of first offer on a list of strategic mining assets and on minerals marketed for export, alongside a US-brokered peace deal between the DRC and Rwanda. DRC lawyers challenged it in court.',
    ch: 'Chapters 4, 5 and 7',
  },
  {
    q: 'What is the Lobito Corridor?',
    a: 'A US- and EU-backed rail route from the Copperbelt of the DRC and Zambia to Angola’s Atlantic port of Lobito. Angola’s line closed a US$753 million financing in July 2026, and a new railway of about 830 km into Zambia is working towards financial close by the end of 2027.',
    ch: 'Chapter 8',
  },
  {
    q: 'How is China involved in African mining?',
    a: 'Chinese companies have invested in African mines since the 1990s and lead in refining most battery minerals. From 1 May 2026 China also removed tariffs on imports from all 53 African countries with which it has diplomatic relations.',
    ch: 'Chapter 5',
  },
  {
    q: 'Which African countries have banned raw mineral exports?',
    a: 'At least 14 African countries restrict raw exports in some way. Examples include the DR Congo (cobalt, concentrates), Zimbabwe (lithium), Namibia (lithium, rare earths and others), Malawi (raw minerals), Guinea (unrefined gold), with Gabon (manganese, 2029) and Ghana (raw ore, 2030) to follow.',
    ch: 'Chapter 6',
  },
];

const HOLDS = [
  ['DR Congo', 'Cobalt (~73% of world), copper, coltan'],
  ['South Africa', 'Platinum (~71%), manganese (~38%), chrome'],
  ['Guinea', 'Bauxite (~34%), iron ore (Simandou)'],
  ['Gabon', 'Manganese (~25%)'],
  ['Zambia', 'Copper, cobalt'],
  ['Zimbabwe', 'Lithium, platinum, chrome'],
  ['Nigeria', 'Lithium, gold, tin'],
  ['Mozambique', 'Graphite'],
  ['Malawi', 'Rare earths'],
  ['Morocco', 'Phosphate'],
  ['Namibia', 'Uranium, lithium, rare earths'],
];

const FAQ = [
  ['How does delivery work?', 'After you pay on Paystack you come straight back to a Voxpolis page with a Download button. The PDF downloads to your phone or computer. The link works for 24 hours and up to 5 downloads, so save the file as soon as it arrives.'],
  ['What format is the book?', `A ${BOOK.pages}-page PDF (about 1.5 MB). It opens in any PDF reader, including your phone’s built-in viewer, Google Drive, Apple Books and Adobe Acrobat. It is in English.`],
  ['Which payment methods can I use?', 'Paystack accepts debit and credit cards (Visa, Mastercard, Verve), bank transfer and USSD. Cards issued outside Nigeria are charged in naira and converted by your bank, which may add a small fee.'],
  ['What if the download fails?', `Try again from the same page; your link allows 5 downloads. If the page closed or the link expired, go to “Lost your link?” and enter your email and the Paystack reference from your receipt (it starts with ${BOOK.refPrefix}). You will get a fresh link at once. Still stuck? Write to contact@voxpolis.app.`],
  ['Will I get updates?', 'This is the 2027 edition, with facts as of 1 January 2027. Voxpolis follows these stories every week at voxpolis.app.'],
  ['Can I get a refund?', 'If the file does not reach you or does not open, we fix it or refund you. See the refund policy for details.'],
];


const BULLETS = [
  `${BOOK.pages} pages, current to 1 January 2027`,
  'History and leaders’ records since 1960',
  '20 country profiles, 10-mineral data book',
  'US, China, EU and Gulf deals in plain English',
  '4 scenarios to 2030 and a deal checklist',
  `${BOOK.sources} linked sources you can check`,
];

const DID_YOU_KNOW = [
  { v: 73, p: '', s: '%', l: 'of the world’s cobalt is mined in one country: the DR Congo' },
  { v: 71, p: '', s: '%', l: 'of the world’s platinum comes from South Africa' },
  { v: 183, p: '', s: 'm t', l: 'of bauxite left Guinea in 2025, and 74% of it went to China' },
  { v: 53, p: '', s: '', l: 'African countries got zero-tariff access to China in May 2026' },
];

const CHAIN = [
  { t: 'Explore', d: 'Find and measure the deposit', who: 'Western and Australian juniors' },
  { t: 'Mine', d: 'Dig out and crush the ore', who: 'Africa is strong here' },
  { t: 'Concentrate', d: 'Remove waste rock', who: 'Often done at African mines' },
  { t: 'Refine', d: 'Battery-grade chemicals or pure metal', who: 'China, by far' },
  { t: 'Manufacture', d: 'Cells, magnets, cables, cars', who: 'China, Korea, Japan, EU, US' },
];

const TIMELINE = [
  { d: 'Feb 2025', e: 'DR Congo halts cobalt exports' },
  { d: 'Dec 2025', e: 'DRC–US strategic minerals pact; Simandou ships first iron ore' },
  { d: 'Jan 2026', e: 'Copper passes US$13,000 a tonne for the first time' },
  { d: 'May 2026', e: 'China removes tariffs for 53 African countries; Zambia says no to US terms' },
  { d: 'Jul 2026', e: 'Nigeria opens a US$250m lithium plant; Lobito railway finance closes' },
  { d: 'Nov 2026', e: 'DR Congo halts cobalt exports again' },
  { d: 'Dec 2026', e: 'Malawi produces its first rare earths' },
  { d: 'Jan 2027', e: 'Zimbabwe’s lithium concentrate export ban begins' },
];

const CONTENTS = [
  'Why this race matters now',
  'Who holds what',
  'Ten minerals explained',
  'Before the scramble: Africa’s mineral past',
  'Independence, nationalisation and the debt years',
  'China arrives: minerals for infrastructure',
  'Who ruled when, 1960–2026 (chart)',
  'Leaders’ records: DR Congo, Zambia, Tanzania, Zimbabwe, Southern Africa, Nigeria, Ghana, Guinea, the Sahel',
  'The scorecard: what the records teach',
  'Country profiles (20 countries)',
  'Special report: Nigeria’s mineral map',
  'Case files: Kamoa-Kakula, Mopani, Balama, Nasarawa',
  'The players: China, the US, the EU, the Gulf, India, Russia',
  'Africa sets new terms: export bans and local processing',
  'Follow the money: royalties, taxes and offtake',
  'Railways, ports and corridors: Lobito, TAZARA, Simandou',
  'Who gains and who loses',
  'Four scenarios to 2030',
  'How to judge a mineral deal',
  'Opportunities for readers',
  'The 2027 watch calendar',
  'Data book: ten minerals in charts',
];

export default async function BookPage() {
  const s = await getBookSettings();
  const open = salesAllowed(s) && !!s.file_path;
  const price = naira(s.price_naira);
  const usd = s.usd_rate > 0 ? `$${Math.max(1, Math.round(s.price_naira / s.usd_rate))}` : null;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': ['Book', 'Product'],
      name: BOOK.title,
      alternateName: "Who Is Buying Africa's Future?",
      description: DESC,
      image: `${SITE_URL}${BOOK.cover}`,
      url: `${SITE_URL}${BOOK.slug}`,
      bookFormat: 'https://schema.org/EBook',
      numberOfPages: BOOK.pages,
      inLanguage: 'en',
      datePublished: '2027-01-01',
      bookEdition: BOOK.edition,
      author: { '@type': 'Organization', name: 'Voxpolis', url: SITE_URL },
      publisher: { '@type': 'Organization', name: 'Voxpolis', url: SITE_URL },
      brand: { '@type': 'Brand', name: 'Voxpolis' },
      about: ['Critical minerals', 'Africa', 'United States–China relations', 'Mining policy'],
      offers: {
        '@type': 'Offer',
        price: s.price_naira,
        priceCurrency: 'NGN',
        availability: open ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
        url: `${SITE_URL}${BOOK.slug}`,
        seller: { '@type': 'Organization', name: 'Voxpolis' },
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [...ANSWERS.map((x) => [x.q, x.a]), ...FAQ].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Voxpolis', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'The New Scramble for Africa', item: `${SITE_URL}${BOOK.slug}` },
      ],
    },
  ];

  const Hook = ({ k, children }: { k: string; children: React.ReactNode }) => (
    <p className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-red-600">{k}{children}</p>
  );
  const Cta = ({ href = '#buy', children, light = false }: { href?: string; children: React.ReactNode; light?: boolean }) => (
    <a
      href={href}
      className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 font-black shadow-md transition hover:-translate-y-0.5 ${light ? 'bg-white text-[#0f1e3d] hover:bg-gray-100' : 'bg-red-600 text-white hover:bg-red-700'}`}
    >
      {children} <span aria-hidden="true">→</span>
    </a>
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ArticleChrome countryCode="AFRICA" />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-[#0f1e3d] text-white">
          <div aria-hidden="true" className="absolute inset-0 opacity-[0.07] bg-[linear-gradient(90deg,#fff_1px,transparent_1px),linear-gradient(#fff_1px,transparent_1px)] bg-[size:48px_48px]" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 grid lg:grid-cols-[1fr_360px] gap-10 items-start">
            <div className="space-y-6">
              <Reveal>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-[#c99a2e]">A Voxpolis research report · {BOOK.edition}</p>
                <h1 className="mt-3 text-4xl sm:text-6xl font-black leading-[1.02] tracking-tight">Who Is Buying Africa&rsquo;s Future?</h1>
                <p className="mt-4 text-lg sm:text-2xl text-white/85 font-semibold leading-snug max-w-2xl">
                  A clear guide to the global race for Africa&rsquo;s minerals, and what it means for Africans.
                </p>
              </Reveal>
              <a href="#buy" className="lg:hidden inline-flex w-full sm:w-auto justify-center rounded-xl bg-red-600 hover:bg-red-700 px-6 py-3.5 text-lg font-black shadow-lg">
                Get the full report
              </a>
              <Reveal delay={150} className="flex flex-col sm:flex-row gap-5 sm:items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={BOOK.cover}
                  alt="Cover of The New Scramble for Africa: Minerals, Money and the Fight Between the US and China"
                  width={400}
                  height={565}
                  className="w-36 sm:w-52 h-auto rounded-md shadow-2xl ring-1 ring-white/10 rotate-[-2deg]"
                />
                <ul className="space-y-2 lg:space-y-3.5 text-[15px] lg:text-xl lg:font-semibold text-white/90">
                  {BULLETS.map((t) => (
                    <li key={t} className="flex gap-2">
                      <span aria-hidden="true" className="mt-2 lg:mt-2.5 h-2 w-2 lg:h-2.5 lg:w-2.5 shrink-0 rounded-full bg-red-500" />
                      {t}
                    </li>
                  ))}
                </ul>
              </Reveal>
              <Link href={BOOK.sampleUrl} className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm lg:text-base font-bold ring-1 ring-white/20">
                Read the first two chapters free →
              </Link>
            </div>
            <div className="lg:sticky lg:top-24 scroll-mt-20">
              <BuyBox open={open} ngn={price} usd={usd} pages={BOOK.pages} />
            </div>
          </div>
        </section>

        {/* Did you know: stat band */}
        <section className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-6">
            <Hook k="Did you know?">{''}</Hook>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {DID_YOU_KNOW.map((d, i) => (
                <Reveal key={d.l} delay={i * 100} className="rounded-2xl border-t-4 border-red-600 bg-gray-50 dark:bg-gray-950 p-4 sm:p-5">
                  <CountUp value={d.v} prefix={d.p} suffix={d.s} className="block text-3xl sm:text-5xl font-black text-[#0f1e3d] dark:text-white" />
                  <p className="mt-2 text-sm sm:text-base text-gray-600 dark:text-gray-400 leading-snug">{d.l}</p>
                </Reveal>
              ))}
            </div>
            <p className="text-lg sm:text-xl font-bold">
              So who actually profits when the ore leaves the ground? <a href="#buy" className="text-red-600 underline underline-offset-4">The report follows the money →</a>
            </p>
          </div>
        </section>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-16 text-[16px] leading-relaxed">
          {/* Who holds what: animated bars */}
          <section aria-labelledby="holds" className="grid lg:grid-cols-2 gap-10 items-center">
            <Reveal className="space-y-3">
              <Hook k="The map of power">{''}</Hook>
              <h2 id="holds" className="text-2xl sm:text-4xl font-black leading-tight">Who holds Africa&rsquo;s critical minerals?</h2>
              <p className="text-gray-700 dark:text-gray-300">
                No single country controls critical minerals: a few states dominate a few materials. Approximate shares of world mine production, based mainly on US Geological Survey data for 2025.
              </p>
              <Cta>See all 20 country profiles</Cta>
            </Reveal>
            <Reveal delay={150} className="rounded-2xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 p-5 sm:p-6">
              <Bars
                rows={[
                  { label: 'DR Congo · cobalt', value: 73, color: 'bg-red-600' },
                  { label: 'South Africa · platinum', value: 71, color: 'bg-[#0f1e3d]' },
                  { label: 'South Africa · manganese', value: 38, color: 'bg-[#0f1e3d]' },
                  { label: 'Guinea · bauxite', value: 34, color: 'bg-[#c99a2e]' },
                  { label: 'Gabon · manganese', value: 25, color: 'bg-teal-700' },
                ]}
              />
            </Reveal>
          </section>

          {/* Value chain flow */}
          <section aria-labelledby="chain" className="space-y-6">
            <Reveal className="space-y-2 max-w-3xl">
              <Hook k="Follow the rock">{''}</Hook>
              <h2 id="chain" className="text-2xl sm:text-4xl font-black leading-tight">Africa digs it up. Who turns it into money?</h2>
              <p className="text-gray-700 dark:text-gray-300">Each step up the chain adds value, jobs and skills. Africa is strong at the start; most of the value is added further along.</p>
            </Reveal>
            <div className="grid sm:grid-cols-5 gap-3">
              {CHAIN.map((c, i) => (
                <Reveal key={c.t} delay={i * 120} className={`relative rounded-2xl p-4 ${i < 2 ? 'bg-[#0f1e3d] text-white' : 'bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800'}`}>
                  <p className={`text-xs font-black uppercase tracking-widest ${i < 2 ? 'text-[#c99a2e]' : 'text-red-600'}`}>Step {i + 1}</p>
                  <p className="mt-1 text-lg font-black">{c.t}</p>
                  <p className={`mt-1 text-sm ${i < 2 ? 'text-white/75' : 'text-gray-600 dark:text-gray-400'}`}>{c.d}</p>
                  <p className={`mt-3 text-xs font-bold ${i < 2 ? 'text-white' : 'text-gray-800 dark:text-gray-200'}`}>Leader: {c.who}</p>
                  {i < CHAIN.length - 1 && <span aria-hidden="true" className="hidden sm:block absolute -right-3 top-1/2 -translate-y-1/2 z-10 text-2xl font-black text-red-600">›</span>}
                </Reveal>
              ))}
            </div>
            <Cta>Learn why step 4 decides everything</Cta>
          </section>

          {/* Nigeria chart */}
          <section aria-labelledby="ng" className="grid lg:grid-cols-2 gap-10 items-center">
            <Reveal delay={100} className="order-2 lg:order-1 rounded-2xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 p-5 sm:p-6">
              <p className="text-sm font-black mb-3">Nigeria&rsquo;s solid minerals revenue, ₦ billion a year</p>
              <Columns
                max={100}
                rows={[
                  { label: '2023', value: 6, shown: '~6' },
                  { label: '2024', value: 38, shown: '38' },
                  { label: '2025', value: 70, shown: '70+' },
                  { label: '2026', value: 100, shown: '100+' },
                ]}
              />
              <p className="mt-3 text-xs text-gray-500">As stated by the Ministry of Solid Minerals Development. In naira, which fell against the dollar over this period.</p>
            </Reveal>
            <Reveal className="order-1 lg:order-2 space-y-3">
              <Hook k="Did you know?">{''}</Hook>
              <h2 id="ng" className="text-2xl sm:text-4xl font-black leading-tight">Nigeria&rsquo;s mineral income grew about 16 times in three years.</h2>
              <p className="text-gray-700 dark:text-gray-300">
                A US$250 million lithium plant, a &ldquo;no processing, no licence&rdquo; rule, and Chinese investment behind both. Is this a new economy, or the old model in new clothes?
              </p>
              <Cta>Read the Nigeria chapter</Cta>
            </Reveal>
          </section>

          {/* Timeline */}
          <section aria-labelledby="tl" className="space-y-6">
            <Reveal className="space-y-2">
              <Hook k="24 months that changed the map">{''}</Hook>
              <h2 id="tl" className="text-2xl sm:text-4xl font-black leading-tight">From the cobalt ban to the lithium ban</h2>
            </Reveal>
            <ol className="relative border-l-4 border-red-600/30 ml-3 space-y-5">
              {TIMELINE.map((t, i) => (
                <Reveal key={t.d} delay={i * 80}>
                  <li className="ml-6">
                    <span aria-hidden="true" className="absolute -left-[11px] mt-1.5 h-4 w-4 rounded-full bg-red-600 ring-4 ring-gray-50 dark:ring-gray-950" />
                    <p className="text-sm font-black text-red-600">{t.d}</p>
                    <p className="font-bold">{t.e}</p>
                  </li>
                </Reveal>
              ))}
            </ol>
            <Cta>Get the full timeline and 2027 calendar</Cta>
          </section>

          {/* What's inside */}
          <section aria-labelledby="inside" className="space-y-5">
            <Reveal className="space-y-2">
              <Hook k="Inside the report">{''}</Hook>
              <h2 id="inside" className="text-2xl sm:text-4xl font-black">What&rsquo;s inside</h2>
            </Reveal>
            <div className="grid md:grid-cols-2 gap-4">
              {INSIDE.map(([t, d], i) => (
                <Reveal key={t} delay={i * 80} className="rounded-2xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 p-5">
                  <h3 className="font-black text-lg">{t}</h3>
                  <p className="mt-1 text-gray-600 dark:text-gray-400">{d}</p>
                </Reveal>
              ))}
            </div>
            <Cta>Unlock every chapter</Cta>
          </section>

          {/* Who it is for */}
          <section aria-labelledby="for" className="space-y-5">
            <Reveal className="space-y-2">
              <Hook k="Written for people who need the facts">{''}</Hook>
              <h2 id="for" className="text-2xl sm:text-4xl font-black">Who it is for</h2>
            </Reveal>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {FOR.map(([t, d], i) => (
                <Reveal key={t} delay={i * 80} className="rounded-xl border-t-4 border-red-600 bg-white dark:bg-gray-900 p-4">
                  <h3 className="font-black">{t}</h3>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{d}</p>
                </Reveal>
              ))}
            </div>
          </section>

          {/* Quick answers */}
          <section aria-labelledby="answers" className="space-y-6">
            <Reveal>
              <Hook k="Questions everyone is asking">{''}</Hook>
              <h2 id="answers" className="mt-2 text-2xl sm:text-4xl font-black">Quick answers</h2>
              <p className="mt-1 text-gray-600 dark:text-gray-400">Short answers from the report. The full chapters go much deeper.</p>
            </Reveal>
            <div className="grid md:grid-cols-2 gap-5">
              {ANSWERS.map((x, i) => (
                <Reveal key={x.q} delay={(i % 2) * 100}>
                  <article className="h-full rounded-2xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 p-5">
                    <h3 className="text-lg font-black leading-snug">{x.q}</h3>
                    <p className="mt-2 text-gray-700 dark:text-gray-300">{x.a}</p>
                    <a href="#buy" className="mt-3 inline-block text-xs font-black uppercase tracking-wider text-red-700 dark:text-red-400 hover:underline">
                      Go deeper: {x.ch} →
                    </a>
                  </article>
                </Reveal>
              ))}
            </div>
          </section>

          {/* Free chapters */}
          <section id="sample" className="scroll-mt-24 rounded-3xl bg-[#0f1e3d] text-white p-6 sm:p-10 grid md:grid-cols-[1fr_auto] gap-6 items-center">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.22em] text-[#c99a2e]">Not sure yet?</p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-black">Read two chapters before you decide</h2>
              <p className="mt-2 text-white/80 max-w-2xl">
                The one-page summary, &ldquo;20 numbers to know&rdquo;, why the race matters now and who holds what, free on Voxpolis.
              </p>
            </div>
            <Cta href={BOOK.sampleUrl} light>
              Start reading free
            </Cta>
          </section>

          {/* Contents */}
          <section aria-labelledby="contents" className="space-y-4">
            <h2 id="contents" className="text-2xl sm:text-3xl font-black">Contents</h2>
            <ol className="grid md:grid-cols-2 gap-x-8 gap-y-2 list-decimal pl-6 text-gray-800 dark:text-gray-200">
              {CONTENTS.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          </section>

          {/* FAQ */}
          <section aria-labelledby="faq" className="space-y-4">
            <h2 id="faq" className="text-2xl sm:text-3xl font-black">Questions about buying</h2>
            <div className="divide-y divide-gray-200 dark:divide-gray-800 rounded-2xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group p-5">
                  <summary className="cursor-pointer list-none flex justify-between gap-4 font-black text-lg">
                    {q}
                    <span aria-hidden="true" className="text-red-600 group-open:rotate-45 transition-transform">+</span>
                  </summary>
                  <p className="mt-2 text-gray-700 dark:text-gray-300">{a}</p>
                </details>
              ))}
            </div>
            <p className="text-sm">
              <Link href={`${BOOK.slug}/recover`} className="font-bold text-blue-700 dark:text-blue-400 underline">
                Lost your download link?
              </Link>
            </p>
          </section>

          {/* Final CTA */}
          <section className="grid md:grid-cols-[1fr_360px] gap-8 items-center">
            <Reveal className="space-y-3">
              <p className="text-xs font-black uppercase tracking-[0.22em] text-red-600">The race is already on</p>
              <h2 className="text-2xl sm:text-4xl font-black leading-tight">Know who is buying Africa&rsquo;s future before the next deal is signed.</h2>
              <p className="text-gray-700 dark:text-gray-300">
                Country by country and deal by deal, with the sources to check every claim. Written and checked by the Voxpolis editor. Nothing here is investment or legal advice.
              </p>
            </Reveal>
            <BuyBox id="buy-bottom" open={open} ngn={price} usd={usd} pages={BOOK.pages} />
          </section>

          <nav aria-label="Policies" className="flex flex-wrap gap-x-6 gap-y-2 text-sm border-t border-gray-200 dark:border-gray-800 pt-6">
            <Link href="/refunds" className="underline">Refund policy</Link>
            <Link href="/privacy" className="underline">Privacy policy</Link>
            <Link href="/contact" className="underline">Contact</Link>
          </nav>
        </div>
      </main>
      <Footer />
    </div>
  );
}
