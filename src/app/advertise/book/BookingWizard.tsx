'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AdSettings,
  IMAGE_GROUPS,
  ImageGroup,
  PLACEMENTS,
  Placement,
  SECTIONS,
  Section,
  Share,
  imageGroupsNeeded,
  isBanner,
  naira,
  placementName,
  quote,
  quoteOrder,
  sectionName,
  usdGuide,
} from '@/lib/ads/pricing';
import { uploadAdImage } from '@/lib/upload-image';

/** The design brief can be up to this many words. */
const BRIEF_WORDS = 300;
const wordCount = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

const input =
  'w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-4 py-3 text-[16px] focus:outline-none focus:ring-2 focus:ring-blue-600';
const label = 'block text-sm font-bold mb-1.5';

function addDays(iso: string, n: number) {
  return new Date(new Date(`${iso}T00:00:00Z`).getTime() + n * 86400_000).toISOString().slice(0, 10);
}
function niceDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

const STEPS = ['Ad spaces', 'Audience', 'Sharing', 'Dates', 'Your ad', 'Contact', 'Pay'];
// "Let Voxpolis choose" is a cheaper alternative to picking spaces, so it is offered on its own.
const SPACES = PLACEMENTS.filter((p) => p.key !== 'any');
const SHAPE_USE: Record<ImageGroup, string> = {
  banner: 'header banner on computers',
  phone_banner: 'header banner on phones, where most readers are',
  wide: 'news grid card',
  tall: 'side banners and stories',
  side: 'side columns',
};

/** A big tappable choice card (round = pick one, square = pick several). */
function Choice({
  on,
  onClick,
  title,
  sub,
  right,
  badge,
  multi = false,
}: {
  on: boolean;
  onClick: () => void;
  title: string;
  sub?: string;
  right?: string;
  badge?: string;
  multi?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`w-full text-left rounded-2xl border-2 px-4 py-3.5 transition-all duration-200 ${
        on ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/40 shadow-md scale-[1.01]' : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-blue-400'
      }`}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-extrabold text-[16px] text-gray-900 dark:text-white">
            <span
              className={`inline-flex w-5 h-5 shrink-0 border-2 items-center justify-center ${multi ? 'rounded-md' : 'rounded-full'} ${
                on ? 'border-blue-700 bg-blue-700' : 'border-gray-300'
              }`}
            >
              {on && (multi ? <span className="text-white text-[12px] leading-none font-black">✓</span> : <span className="w-2 h-2 rounded-full bg-white" />)}
            </span>
            {title}
            {badge && <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-600 text-white">{badge}</span>}
          </span>
          {sub && <span className="block mt-1 pl-7 text-[13px] text-gray-600 dark:text-gray-300 leading-snug">{sub}</span>}
        </span>
        {right && <span className="shrink-0 font-black text-blue-800 dark:text-blue-300 text-[15px]">{right}</span>}
      </span>
    </button>
  );
}

/** Upload box for one image shape. */
function ImageBox({ group, url, busy, onPick, optional }: { group: ImageGroup; url?: string; busy: boolean; onPick: (f?: File) => void; optional?: boolean }) {
  const g = IMAGE_GROUPS[group];
  return (
    <label className="block rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 p-4 cursor-pointer transition">
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(e) => onPick(e.target.files?.[0])} disabled={busy} />
      <span className="flex items-center gap-4">
        <span className="shrink-0 w-20 h-20 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center overflow-hidden">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="max-w-full max-h-full object-contain" />
          ) : (
            <span className="text-2xl text-gray-400">+</span>
          )}
        </span>
        <span className="min-w-0">
          <span className="block font-extrabold">
            {g.name} image {optional && <span className="font-semibold text-gray-500">(optional)</span>}
          </span>
          <span className="block text-[13px] text-gray-600 dark:text-gray-300">
            {g.size}, for the {SHAPE_USE[group]}. JPG or PNG.
          </span>
          <span className="block mt-1 text-sm font-bold text-blue-700">{busy ? 'Uploading…' : url ? 'Change image' : 'Tap to upload'}</span>
        </span>
      </span>
    </label>
  );
}

export default function BookingWizard({ settings, online }: { settings: AdSettings; online: boolean }) {
  const tomorrow = addDays(new Date().toISOString().slice(0, 10), 1);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<'in' | 'back'>('in');
  const [spaces, setSpaces] = useState<Placement[]>([]);
  const [section, setSection] = useState<Section>('ALL');
  const [share, setShare] = useState<Share>('shared');
  const [days, setDays] = useState(Math.max(30, settings.min_days));
  const [start, setStart] = useState(tomorrow);
  const [images, setImages] = useState<Partial<Record<ImageGroup, string>>>({});
  const [wantSky, setWantSky] = useState(false); // design: also make a 300 × 600 for the side columns
  const [f, setF] = useState({
    advertiser_name: '',
    contact_name: '',
    contact_email: '',
    contact_phone: '',
    headline: '',
    target_url: '',
    is_political: false,
    political_sponsor: '',
    notes: '',
    website: '', // hidden: only bots fill it in
    needs_design: false,
    design_brief: '',
    design_colours: '',
    design_files: [] as string[],
  });
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const [uploading, setUploading] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<{ ref: string; total: number } | null>(null);

  const hasRail = spaces.includes('rail');
  const hasOtherTall = spaces.some((p) => p === 'home_side' || p === 'story_inline' || p === 'story_end' || p === 'any');
  // The side columns use a skyscraper if one is uploaded (or asked for with design); otherwise the tall image.
  const sky = hasRail && (f.needs_design ? wantSky : !!images.side);
  const groups = useMemo(() => imageGroupsNeeded(spaces, sky), [spaces, sky]);
  const hasHeader = spaces.some(isBanner);
  // With design we always make the phone banner too, so the header reads well on phones.
  const designSizes = groups.length + (hasHeader ? 1 : 0);
  const order = useMemo(
    () => quoteOrder(settings, spaces, section, share, days, { on: f.needs_design, sizes: designSizes }),
    [settings, spaces, section, share, days, f.needs_design, designSizes],
  );
  const usd = usdGuide(order.total, settings.usd_rate || 0);
  const earliest = addDays(tomorrow, f.needs_design ? 1 : 0); // design takes an extra day
  const end = addDays(start, days - 1);
  const allOn = spaces.length === SPACES.length;
  const lengthPct = quote(settings, spaces[0] || 'any', section, share, days).discountPct;

  const toggle = (p: Placement) =>
    setSpaces((x) => {
      if (p === 'any') return x.includes('any') ? [] : ['any']; // "Let Voxpolis choose" stands alone
      const rest = x.filter((y) => y !== 'any');
      return rest.includes(p) ? rest.filter((y) => y !== p) : [...rest, p];
    });

  const go = (n: number) => {
    setErr('');
    setDir(n > step ? 'in' : 'back');
    setStep(n);
    if (typeof window !== 'undefined') document.getElementById('wizard-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const check = (): string => {
    if (step === 0 && !spaces.length) return 'Choose at least one ad space.';
    if (step === 3) {
      if (days < settings.min_days) return `The minimum booking is ${settings.min_days} days.`;
      if (start < tomorrow) return 'Pick a start date from tomorrow.';
    }
    if (step === 4) {
      if (!/^https?:\/\/[^\s]+\.[^\s]+/.test(f.target_url)) return 'Enter the link people go to when they tap your ad (it starts with https://).';
      if (f.needs_design) {
        if (f.design_brief.trim().length < 20) return 'Describe the ad you want us to design (a few sentences).';
        if (wordCount(f.design_brief) > BRIEF_WORDS) return `Please keep your description to ${BRIEF_WORDS} words or fewer.`;
      } else {
        const missing = groups.filter((g) => !images[g]);
        if (missing.length) return `Upload your ${missing.map((g) => IMAGE_GROUPS[g].name.toLowerCase()).join(' and ')} image.`;
      }
      if (f.is_political && !f.political_sponsor.trim()) return 'Political ads must say who paid for them.';
      if (f.needs_design && start < earliest) setStart(earliest); // design needs one more day
    }
    if (step === 5) {
      if (!f.advertiser_name.trim()) return 'Enter the business or organisation name.';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.contact_email)) return 'Enter a valid email address. Your receipt goes there.';
      if (f.contact_phone.replace(/\D/g, '').length < 10) return 'Enter a phone or WhatsApp number.';
    }
    return '';
  };
  const next = () => {
    const m = check();
    if (m) return setErr(m);
    go(step + 1);
  };

  const pickImage = async (group: ImageGroup, file?: File) => {
    if (!file) return;
    setErr('');
    setUploading(group);
    try {
      const url = await uploadAdImage(file);
      setImages((x) => ({ ...x, [group]: url }));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setUploading('');
    }
  };
  const addDesignFile = async (file?: File) => {
    if (!file || f.design_files.length >= 3) return;
    setErr('');
    setUploading('design');
    try {
      const url = await uploadAdImage(file);
      setF((x) => ({ ...x, design_files: [...x.design_files, url].slice(0, 3) }));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setUploading('');
    }
  };

  const pay = async () => {
    setErr('');
    setBusy(true);
    try {
      const res = await fetch('/api/ads/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...f,
          headline: f.headline || f.advertiser_name,
          design_brief: f.needs_design ? `${f.design_brief.trim()}${f.design_colours.trim() ? `\nColours: ${f.design_colours.trim()}` : ''}` : '',
          placements: spaces,
          images: f.needs_design ? {} : images,
          want_skyscraper: f.needs_design && wantSky,
          section,
          share,
          days,
          start_date: start,
          pay_online: true,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.id) throw new Error(d.error || 'Could not save your booking. Please try again.');
      const savedTotal = d.quote?.total || order.total;
      if (!online) return setDone({ ref: d.booking_ref, total: savedTotal });
      const r2 = await fetch('/api/ads/pay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: d.id, booking_ref: d.booking_ref }) });
      const d2 = await r2.json().catch(() => ({}));
      if (!r2.ok || !d2.url) {
        setDone({ ref: d.booking_ref, total: savedTotal });
        throw new Error(d2.error || 'Could not open the payment page. We saved your booking and will contact you.');
      }
      window.location.href = d2.url; // Paystack's secure page
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="vx-step-in rounded-3xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 sm:p-8 text-center space-y-3">
        <div className="mx-auto w-14 h-14 rounded-full bg-blue-700 text-white flex items-center justify-center text-2xl">✓</div>
        <h2 className="text-2xl font-black">Booking received</h2>
        <p className="text-gray-600 dark:text-gray-300">
          Your reference is <strong className="text-gray-900 dark:text-white">{done.ref}</strong>. Total: <strong>{naira(done.total)}</strong>.
        </p>
        <p className="text-gray-600 dark:text-gray-300">We will contact you shortly by email or WhatsApp with how to pay. Please keep your reference.</p>
        {err && <p className="text-red-700 text-sm font-semibold">{err}</p>}
        <Link href="/" className="inline-block mt-2 font-bold text-blue-700 hover:underline">
          Back to Voxpolis →
        </Link>
      </div>
    );
  }

  const pct = Math.round(((step + 1) / STEPS.length) * 100);
  const bundleHint =
    settings.bundle_pct > 0 && spaces.length && !spaces.includes('any')
      ? spaces.length >= settings.bundle_min
        ? `Bundle: ${settings.bundle_pct}% off every space`
        : `Pick ${settings.bundle_min - spaces.length} more and get ${settings.bundle_pct}% off every space`
      : '';

  return (
    <div id="wizard-top" className="scroll-mt-24 rounded-3xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
      <div className="px-5 sm:px-8 pt-5">
        <div className="flex items-center justify-between text-[12px] font-bold uppercase tracking-wider text-gray-500">
          <span>
            Step {step + 1} of {STEPS.length} · {STEPS[step]}
          </span>
          {spaces.length > 0 && <span className="text-blue-800 dark:text-blue-300 normal-case tracking-normal text-[14px] font-black">{naira(order.total)}</span>}
        </div>
        <div className="mt-2 h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-blue-700 via-blue-600 to-red-600 transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div key={step} className={`px-5 sm:px-8 py-6 space-y-4 ${dir === 'in' ? 'vx-step-in' : 'vx-step-back'}`}>
        {step === 0 && (
          <>
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">Where should your ad appear?</h2>
                <p className="text-gray-600 dark:text-gray-300 text-[15px]">Pick one or several. Prices are per day for the whole site.</p>
              </div>
              <button
                type="button"
                onClick={() => setSpaces(allOn ? [] : SPACES.map((p) => p.key))}
                className="shrink-0 px-3 py-2 rounded-xl border-2 border-blue-700 text-blue-800 dark:text-blue-300 text-sm font-black hover:bg-blue-50 dark:hover:bg-blue-950/40"
              >
                {allOn ? 'Clear all' : 'Select all spaces'}
              </button>
            </div>
            <div className="space-y-2.5">
              {SPACES.map((x) => (
                <Choice
                  key={x.key}
                  multi
                  on={spaces.includes(x.key)}
                  onClick={() => toggle(x.key)}
                  title={x.name}
                  sub={`${x.where}. ${x.devices}. Image: ${x.image.design}.`}
                  right={`${naira(settings.daily[x.key] || 0)}/day`}
                  badge={x.key === 'story_inline' ? 'Most seen' : x.key === 'home_side' ? 'Top spot' : undefined}
                />
              ))}
            </div>
            <div className="pt-1">
              <p className="text-[12px] font-bold uppercase tracking-wider text-gray-500 mb-2">Or</p>
              <Choice
                on={spaces.includes('any')}
                onClick={() => toggle('any')}
                title="Let Voxpolis choose"
                sub="Your ad rotates across free spaces on the site. Lowest price."
                right={`${naira(settings.daily.any || 0)}/day`}
                badge="Best value"
              />
            </div>
            {bundleHint && <p className="inline-block rounded-full bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm font-black px-3 py-1">{bundleHint}</p>}
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="text-2xl font-black">Who should see it?</h2>
            <div className="space-y-2.5">
              {SECTIONS.map((x) => {
                const factor = settings.section_factor[x.key] ?? 1;
                return (
                  <Choice
                    key={x.key}
                    on={section === x.key}
                    onClick={() => setSection(x.key)}
                    title={x.name}
                    sub={x.key === 'ALL' ? 'Every reader, on every page.' : `Only on ${x.name} stories and pages.`}
                    right={factor < 1 ? `${Math.round((1 - factor) * 100)}% less` : 'Full price'}
                  />
                );
              })}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="text-2xl font-black">Own the spaces, or share them?</h2>
            <div className="space-y-2.5">
              <Choice
                on={share === 'shared'}
                onClick={() => setShare('shared')}
                title="Shared"
                sub={`Your ad takes turns with up to ${settings.max_shared - 1} other ads in each space.`}
                right={`${Math.round((1 - settings.shared_factor) * 100)}% less`}
                badge="Popular"
              />
              <Choice on={share === 'exclusive'} onClick={() => setShare('exclusive')} title="Exclusive" sub="Only your ad shows in these spaces for the whole period." right="Full price" />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="text-2xl font-black">When and for how long?</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={label} htmlFor="start">
                  Start date
                </label>
                <input id="start" type="date" min={tomorrow} className={input} value={start} onChange={(e) => setStart(e.target.value)} />
              </div>
              <div>
                <label className={label} htmlFor="days">
                  Number of days
                </label>
                <input
                  id="days"
                  type="number"
                  min={settings.min_days}
                  max={365}
                  className={input}
                  value={days}
                  onChange={(e) => setDays(Math.max(1, Math.min(365, Number(e.target.value) || 0)))}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {[30, 60, 90, 180]
                .filter((d) => d >= settings.min_days)
                .map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDays(d)}
                    className={`px-4 py-2 rounded-full text-sm font-bold border-2 transition ${
                      days === d ? 'border-blue-700 bg-blue-700 text-white' : 'border-gray-200 dark:border-gray-700 hover:border-blue-400'
                    }`}
                  >
                    {d} days
                  </button>
                ))}
            </div>
            <p className="text-[14px] text-gray-600 dark:text-gray-300">
              Runs {niceDate(start)} to {niceDate(end)}. {settings.discounts.map((d) => `${d.pct}% off from ${d.min_days} days`).join(', ')}.
            </p>
            {lengthPct > 0 && (
              <p className="inline-block rounded-full bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm font-black px-3 py-1">You save {lengthPct}% for booking longer</p>
            )}
          </>
        )}

        {step === 4 && (
          <>
            <h2 className="text-2xl font-black">Your ad</h2>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <Choice on={!f.needs_design} onClick={() => set({ needs_design: false })} title="I have my ad images" sub="Upload ready designs." />
              <Choice
                on={f.needs_design}
                onClick={() => set({ needs_design: true })}
                title="Design it for me"
                sub={`Allow 1 extra day. +${naira(settings.design_extra_fee || 0)} for each extra size.`}
                right={`+${naira(settings.design_fee || 0)}`}
              />
            </div>

            {f.needs_design ? (
              <div className="space-y-4">
                <p className="text-[14px] text-gray-600 dark:text-gray-300">
                  We will make {designSizes === 1 ? 'one size' : `${designSizes} sizes`}:{' '}
                  {[...groups, ...(hasHeader ? (['phone_banner'] as ImageGroup[]) : [])].map((g) => `${IMAGE_GROUPS[g].name} (${IMAGE_GROUPS[g].size})`).join(', ')}.
                </p>
                {hasRail && (
                  <label className="flex items-start gap-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 p-3 cursor-pointer">
                    <input type="checkbox" className="mt-1 w-5 h-5" checked={wantSky} onChange={(e) => setWantSky(e.target.checked)} />
                    <span className="text-[14px]">
                      <strong>Also make a tall 300 × 600 skyscraper for the side columns.</strong> It stands out more than the standard size.
                      {hasOtherTall ? ` +${naira(settings.design_extra_fee || 0)}` : ''}
                    </span>
                  </label>
                )}
                <div>
                  <label className={label} htmlFor="brief">
                    What should the ad say and show?
                  </label>
                  <textarea
                    id="brief"
                    rows={7}
                    className={input}
                    placeholder="Your message, offer or call to action, and anything that must appear (phone number, website, slogan)."
                    value={f.design_brief}
                    onChange={(e) => set({ design_brief: e.target.value })}
                    aria-describedby="brief-count"
                  />
                  <p id="brief-count" className={`mt-1 text-right text-[13px] font-bold ${wordCount(f.design_brief) > BRIEF_WORDS ? 'text-red-600' : 'text-gray-500'}`}>
                    {wordCount(f.design_brief)} / {BRIEF_WORDS} words
                  </p>
                </div>
                <div>
                  <label className={label} htmlFor="colours">
                    Brand colours (optional)
                  </label>
                  <input id="colours" className={input} placeholder="e.g. green and white, or #1ed400" value={f.design_colours} onChange={(e) => set({ design_colours: e.target.value })} />
                </div>
                <div>
                  <span className={label}>Your logo or sample pictures (optional, up to 3)</span>
                  <p className="-mt-1 mb-2 text-[13px] text-gray-600 dark:text-gray-300">No pictures? No problem. We can design from your description alone.</p>
                  <div className="flex flex-wrap gap-3">
                    {f.design_files.map((u, i) => (
                      <span key={u} className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u} alt={`Sample ${i + 1}`} className="h-20 w-20 rounded-xl object-cover border border-gray-200 dark:border-gray-700" />
                        <button
                          type="button"
                          aria-label="Remove"
                          onClick={() => setF((x) => ({ ...x, design_files: x.design_files.filter((y) => y !== u) }))}
                          className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white text-xs font-black"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    {f.design_files.length < 3 && (
                      <label className="h-20 w-20 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 flex items-center justify-center text-center text-[11px] font-bold text-blue-700 cursor-pointer">
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(e) => addDesignFile(e.target.files?.[0])} disabled={!!uploading} />
                        {uploading === 'design' ? '…' : '+ Add image'}
                      </label>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[14px] text-gray-600 dark:text-gray-300">
                  Your spaces need {groups.length === 1 ? 'one image' : `${groups.length} images`}. Only the image is shown, so put your message, logo and call to action on it.
                </p>
                {groups.map((g) => (
                  <ImageBox key={g} group={g} url={images[g]} busy={uploading === g} onPick={(file) => pickImage(g, file)} />
                ))}
                {hasHeader && (
                  <ImageBox group="phone_banner" url={images.phone_banner} busy={uploading === 'phone_banner'} onPick={(file) => pickImage('phone_banner', file)} optional />
                )}
                {hasRail && !groups.includes('side') && (
                  <ImageBox group="side" url={images.side} busy={uploading === 'side'} onPick={(file) => pickImage('side', file)} optional />
                )}
                {hasRail && images.side && (
                  <button type="button" onClick={() => setImages((x) => ({ ...x, side: undefined }))} className="text-sm font-bold text-gray-500 hover:underline">
                    Remove the skyscraper (use the tall image in the side columns)
                  </button>
                )}
              </div>
            )}

            <div>
              <label className={label} htmlFor="target_url">
                Where should a tap on your ad go?
              </label>
              <input id="target_url" type="url" className={input} placeholder="https://your-website-or-whatsapp-link" value={f.target_url} onChange={(e) => set({ target_url: e.target.value })} />
            </div>
            <div>
              <label className={label} htmlFor="headline">
                Short description of the ad (for people who can’t see images)
              </label>
              <input id="headline" maxLength={90} className={input} placeholder="e.g. Vote Eye: my vote must count" value={f.headline} onChange={(e) => set({ headline: e.target.value })} />
            </div>
            <label className="flex items-start gap-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 p-3 cursor-pointer">
              <input type="checkbox" className="mt-1 w-5 h-5" checked={f.is_political} onChange={(e) => set({ is_political: e.target.checked })} />
              <span className="text-[14px]">
                <strong>This is a political or campaign ad.</strong> It will be labelled “Paid political advertisement” with the sponsor’s name.
              </span>
            </label>
            {f.is_political && (
              <div>
                <label className={label} htmlFor="sponsor">
                  Paid for by
                </label>
                <input id="sponsor" className={input} placeholder="Campaign or organisation name" value={f.political_sponsor} onChange={(e) => set({ political_sponsor: e.target.value })} />
              </div>
            )}
          </>
        )}

        {step === 5 && (
          <>
            <h2 className="text-2xl font-black">Your details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={label} htmlFor="org">
                  Business or organisation
                </label>
                <input id="org" className={input} value={f.advertiser_name} onChange={(e) => set({ advertiser_name: e.target.value })} />
              </div>
              <div>
                <label className={label} htmlFor="cname">
                  Your name
                </label>
                <input id="cname" className={input} value={f.contact_name} onChange={(e) => set({ contact_name: e.target.value })} />
              </div>
              <div>
                <label className={label} htmlFor="phone">
                  Phone / WhatsApp
                </label>
                <input id="phone" type="tel" className={input} value={f.contact_phone} onChange={(e) => set({ contact_phone: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={label} htmlFor="email">
                  Email (your receipt goes here)
                </label>
                <input id="email" type="email" className={input} value={f.contact_email} onChange={(e) => set({ contact_email: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={label} htmlFor="notes">
                  Anything we should know? (optional)
                </label>
                <textarea id="notes" rows={3} className={input} value={f.notes} onChange={(e) => set({ notes: e.target.value })} />
              </div>
              <input tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" value={f.website} onChange={(e) => set({ website: e.target.value })} />
            </div>
          </>
        )}

        {step === 6 && (
          <>
            <h2 className="text-2xl font-black">Check and pay</h2>
            <dl className="rounded-2xl bg-gray-50 dark:bg-gray-800/60 divide-y divide-gray-200 dark:divide-gray-700 text-[15px]">
              {[
                ['Audience', sectionName(section)],
                ['Sharing', share === 'shared' ? 'Shared' : 'Exclusive'],
                ['Dates', `${niceDate(start)} – ${niceDate(end)} (${days} days)`],
                ['Advertiser', f.advertiser_name],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-gray-500">{k}</dt>
                  <dd className="font-bold text-right">{v}</dd>
                </div>
              ))}
              {order.lines.map((l) => (
                <div key={l.placement} className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-gray-700 dark:text-gray-200">
                    {placementName(l.placement)}
                    <span className="block text-[12px] text-gray-500">
                      {naira(l.quote.daily)}/day{l.quote.discountPct ? ` · ${l.quote.discountPct}% off for length` : ''}
                    </span>
                  </dt>
                  <dd className="font-bold text-right">{naira(l.price)}</dd>
                </div>
              ))}
              {order.bundlePct > 0 && (
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-gray-500">Bundle discount</dt>
                  <dd className="font-bold text-right text-red-700 dark:text-red-300">{order.bundlePct}% off every space (included)</dd>
                </div>
              )}
              {f.needs_design && (
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-gray-700 dark:text-gray-200">
                    Ad design
                    <span className="block text-[12px] text-gray-500">
                      {designSizes} {designSizes === 1 ? 'size' : 'sizes'}, ready within 24 hours
                    </span>
                  </dt>
                  <dd className="font-bold text-right">{naira(order.designFee)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4 px-4 py-3.5">
                <dt className="font-black">Total</dt>
                <dd className="text-right">
                  <span className="block font-black text-2xl text-blue-800 dark:text-blue-300">{naira(order.total)}</span>
                  {usd && <span className="block text-[12px] text-gray-500">{usd} · charged in naira; your bank converts it</span>}
                </dd>
              </div>
            </dl>
            <p className="text-[13px] text-gray-500 leading-snug">
              {f.needs_design && 'We send you the design to approve before it runs. '}Every ad is checked by our editor before it goes live, usually within 24 hours. If we can’t run your
              ad, you get a full refund. By paying you agree to our{' '}
              <Link href="/advertise#rules" className="underline">
                advertising rules
              </Link>
              .
            </p>
          </>
        )}

        {err && <p role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 px-4 py-2.5 text-sm font-semibold">{err}</p>}
      </div>

      <div className="px-5 sm:px-8 pb-6 flex items-center justify-between gap-3">
        <button type="button" onClick={() => go(step - 1)} disabled={step === 0 || busy} className="px-5 py-3 rounded-xl font-bold text-gray-700 dark:text-gray-200 disabled:opacity-0">
          ← Back
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" onClick={next} disabled={!!uploading} className="px-7 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-black shadow-md transition disabled:opacity-60">
            Next →
          </button>
        ) : (
          <button type="button" onClick={pay} disabled={busy} className="px-7 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black shadow-md transition disabled:opacity-60">
            {busy ? 'Please wait…' : online ? `Pay ${naira(order.total)} securely` : 'Send booking'}
          </button>
        )}
      </div>
      {online && step === STEPS.length - 1 && <p className="px-5 sm:px-8 pb-5 -mt-3 text-[12px] text-gray-500 text-right">Secured by Paystack · card, bank transfer or USSD</p>}
    </div>
  );
}
