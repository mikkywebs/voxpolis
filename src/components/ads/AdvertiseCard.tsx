import Link from 'next/link';

/**
 * Voxpolis's own "Advertise with us" ads. They fill an ad space only while nobody has booked it;
 * a paid ad always takes the space instead.
 */

/** Tall card for the side column (300 px wide), shown on computers. */
export function AdvertiseCard() {
  return (
    <Link
      href="/advertise/book"
      aria-label="Advertise with Voxpolis: see prices and book your ad"
      className="group relative block overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f172a] via-[#172554] to-[#1e40af] text-white shadow-lg ring-1 ring-white/10 font-sans"
    >
      {/* soft moving shine */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent vx-shine" />
      {/* red corner accent */}
      <span aria-hidden="true" className="absolute -top-10 -right-10 w-28 h-28 rounded-full bg-red-600/90 blur-[2px]" />
      <span className="relative block px-5 pt-5 pb-6">
        <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.18em]">Advertise with us</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/voxpolis-logo-dark.png" alt="Voxpolis" width={200} height={57} className="mt-4 h-auto w-[180px]" />
        <span className="mt-4 block text-[22px] font-black leading-[1.15]">
          Put your brand in front of <span className="text-red-400">political readers</span>
        </span>
        <span className="mt-3 block space-y-1.5 text-[13px] text-white/85">
          {['Nigeria, Africa and the world', 'Election season: peak readership', 'Pay online. Live within 24 hours'].map((t) => (
            <span key={t} className="flex items-start gap-2">
              <span aria-hidden="true" className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
              {t}
            </span>
          ))}
        </span>
        <span className="mt-5 flex items-center justify-between gap-2 rounded-xl bg-red-600 px-4 py-3 text-[15px] font-black shadow-md transition group-hover:bg-red-700">
          See prices &amp; book
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
        </span>
        <span className="mt-2 block text-center text-[11px] text-white/60">Secure payment by Paystack</span>
      </span>
    </Link>
  );
}

/** Slim strip for phones and tablets, at the end of stories. */
export function AdvertiseStrip({ className = '' }: { className?: string }) {
  return (
    <Link
      href="/advertise/book"
      className={`not-prose group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-[#0f172a] via-[#172554] to-[#1e40af] px-4 py-3.5 text-white font-sans no-underline ${className}`}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent vx-shine" />
      <span className="relative min-w-0 flex-1">
        <span className="block text-[10px] font-black uppercase tracking-[0.18em] text-red-300">Advertise with Voxpolis</span>
        <span className="block text-[15px] font-extrabold leading-snug">Reach political readers. Book and pay online.</span>
      </span>
      <span className="relative shrink-0 rounded-lg bg-red-600 px-3 py-2 text-[13px] font-black group-hover:bg-red-700">Book →</span>
    </Link>
  );
}

/** Banner for the header space: 320 × 100 shape on phones (readable), 728 × 90 on bigger screens. */
export function AdvertiseBanner() {
  return (
    <Link
      href="/advertise/book"
      aria-label="Advertise with Voxpolis: see prices and book your ad"
      className="group relative mx-auto flex w-full max-w-[400px] sm:max-w-[728px] aspect-[320/100] sm:aspect-[728/90] items-center gap-3 sm:gap-4 overflow-hidden rounded-xl sm:rounded-lg bg-gradient-to-r from-[#0f172a] via-[#172554] to-[#1e40af] px-4 sm:px-5 text-white font-sans"
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent vx-shine" />
      <span aria-hidden="true" className="absolute -right-6 -top-8 h-24 w-24 rounded-full bg-red-600/90" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/voxpolis-logo-dark.png" alt="Voxpolis" width={130} height={37} className="relative hidden sm:block h-auto w-[110px] shrink-0" />
      <span className="relative min-w-0 flex-1 leading-tight">
        <span className="block text-[11px] sm:text-[10px] font-black uppercase tracking-[0.18em] text-red-300">Advertise here</span>
        <span className="block mt-0.5 text-[16px] sm:text-[16px] font-extrabold leading-snug sm:truncate">
          Reach political readers across Nigeria, Africa and the world
        </span>
      </span>
      <span className="relative shrink-0 rounded-lg bg-red-600 px-3 sm:px-3.5 py-2 sm:py-1.5 text-[14px] sm:text-[13px] font-black group-hover:bg-red-700">Book →</span>
    </Link>
  );
}
