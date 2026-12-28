'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AdSettings, PLACEMENTS, Placement, SECTIONS, Section, Share, imageAdvice, naira, placementName, quote, sectionName, usdGuide } from '@/lib/ads/pricing';
import { uploadAdImage } from '@/lib/upload-image';

const input =
  'w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-4 py-3 text-[16px] focus:outline-none focus:ring-2 focus:ring-blue-600';
const label = 'block text-sm font-bold mb-1.5';

function addDays(iso: string, n: number) {
  return new Date(new Date(`${iso}T00:00:00Z`).getTime() + n * 86400_000).toISOString().slice(0, 10);
}
function niceDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

const STEPS = ['Ad space', 'Audience', 'Sharing', 'Dates', 'Your ad', 'Contact', 'Pay'];

/** A big tappable choice card. */
function Choice({ on, onClick, title, sub, right, badge }: { on: boolean; onClick: () => void; title: string; sub?: string; right?: string; badge?: string }) {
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
            <span className={`inline-flex w-5 h-5 shrink-0 rounded-full border-2 items-center justify-center ${on ? 'border-blue-700 bg-blue-700' : 'border-gray-300'}`}>
              {on && <span className="w-2 h-2 rounded-full bg-white" />}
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

export default function BookingWizard({ settings, online }: { settings: AdSettings; online: boolean }) {
  const tomorrow = addDays(new Date().toISOString().slice(0, 10), 1);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<'in' | 'back'>('in');
  const [placement, setPlacement] = useState<Placement | ''>('');
  const [section, setSection] = useState<Section>('ALL');
  const [share, setShare] = useState<Share>('shared');
  const [days, setDays] = useState(Math.max(30, settings.min_days));
  const [start, setStart] = useState(tomorrow);
  const [f, setF] = useState({
    advertiser_name: '',
    contact_name: '',
    contact_email: '',
    contact_phone: '',
    headline: '',
    target_url: '',
    image_url: '',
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
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<{ ref: string; total: number } | null>(null);

  const p = (placement || 'any') as Placement;
  const q = useMemo(() => quote(settings, p, section, share, days), [settings, p, section, share, days]);
  const designFee = f.needs_design ? settings.design_fee || 0 : 0;
  const total = q.total + designFee;
  const usd = usdGuide(total, settings.usd_rate || 0);
  const earliest = addDays(tomorrow, f.needs_design ? 1 : 0); // design takes an extra day
  const rate = (pl: Placement) => naira(settings.daily[pl] || 0);
  const end = addDays(start, days - 1);

  const go = (n: number) => {
    setErr('');
    setDir(n > step ? 'in' : 'back');
    setStep(n);
    if (typeof window !== 'undefined') document.getElementById('wizard-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // What each step needs before "Next" works.
  const check = (): string => {
    if (step === 0 && !placement) return 'Choose where your ad should appear.';
    if (step === 3) {
      if (days < settings.min_days) return `The minimum booking is ${settings.min_days} days.`;
      if (start < earliest) return f.needs_design ? 'With design, pick a start date from the day after tomorrow.' : 'Pick a start date from tomorrow.';
    }
    if (step === 4) {
      if (f.needs_design) {
        if (f.design_brief.trim().length < 20) return 'Describe the ad you want us to design (a few sentences).';
      } else if (!f.image_url) return 'Upload your ad image.';
      if (f.needs_design && start < earliest) setStart(earliest);
      if (!/^https?:\/\/[^\s]+\.[^\s]+/.test(f.target_url)) return 'Enter the link people go to when they tap your ad (it starts with https://).';
      if (f.is_political && !f.political_sponsor.trim()) return 'Political ads must say who paid for them.';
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

  const pickImage = async (file?: File) => {
    if (!file) return;
    setErr('');
    setUploading(true);
    try {
      set({ image_url: await uploadAdImage(file) });
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setUploading(false);
    }
  };

  const addDesignFile = async (file?: File) => {
    if (!file || f.design_files.length >= 3) return;
    setErr('');
    setUploading(true);
    try {
      const url = await uploadAdImage(file);
      setF((x) => ({ ...x, design_files: [...x.design_files, url].slice(0, 3) }));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setUploading(false);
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
          image_url: f.needs_design ? '' : f.image_url,
          placement: p,
          section,
          share,
          days,
          start_date: start,
          pay_online: true,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.id) throw new Error(d.error || 'Could not save your booking. Please try again.');
      if (!online) {
        setDone({ ref: d.booking_ref, total: d.quote?.total || total });
        return;
      }
      const r2 = await fetch('/api/ads/pay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: d.id, booking_ref: d.booking_ref }) });
      const d2 = await r2.json().catch(() => ({}));
      if (!r2.ok || !d2.url) {
        setDone({ ref: d.booking_ref, total: d.quote?.total || total });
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
        <Link href="/" className="inline-block mt-2 font-bold text-blue-700 hover:underline">Back to Voxpolis →</Link>
      </div>
    );
  }

  const pct = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <div id="wizard-top" className="scroll-mt-24 rounded-3xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
      {/* Progress */}
      <div className="px-5 sm:px-8 pt-5">
        <div className="flex items-center justify-between text-[12px] font-bold uppercase tracking-wider text-gray-500">
          <span>
            Step {step + 1} of {STEPS.length} · {STEPS[step]}
          </span>
          {placement && <span className="text-blue-800 dark:text-blue-300 normal-case tracking-normal text-[14px] font-black">{naira(total)}</span>}
        </div>
        <div className="mt-2 h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-blue-700 via-blue-600 to-red-600 transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div key={step} className={`px-5 sm:px-8 py-6 space-y-4 ${dir === 'in' ? 'vx-step-in' : 'vx-step-back'}`}>
        {step === 0 && (
          <>
            <h2 className="text-2xl font-black">Where should your ad appear?</h2>
            <p className="text-gray-600 dark:text-gray-300 text-[15px]">Prices are per day for the whole site. You can narrow it down next.</p>
            <div className="space-y-2.5">
              {PLACEMENTS.map((x) => (
                <Choice
                  key={x.key}
                  on={placement === x.key}
                  onClick={() => setPlacement(x.key)}
                  title={x.name}
                  sub={`${x.where}. ${x.devices}. Image: ${x.image.design}.`}
                  right={`${rate(x.key)}/day`}
                  badge={x.key === 'story_inline' ? 'Most seen' : x.key === 'any' ? 'Best value' : undefined}
                />
              ))}
            </div>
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
                    sub={x.key === 'ALL' ? 'Every reader, on every story.' : `Only on ${x.name} stories and pages.`}
                    right={factor < 1 ? `${Math.round((1 - factor) * 100)}% less` : 'Full price'}
                  />
                );
              })}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="text-2xl font-black">Own the space, or share it?</h2>
            <div className="space-y-2.5">
              <Choice
                on={share === 'shared'}
                onClick={() => setShare('shared')}
                title="Shared"
                sub={`Your ad takes turns with up to ${settings.max_shared - 1} other ads in this space.`}
                right={`${Math.round((1 - settings.shared_factor) * 100)}% less`}
                badge="Popular"
              />
              <Choice on={share === 'exclusive'} onClick={() => setShare('exclusive')} title="Exclusive" sub="Only your ad shows in this space for the whole period." right="Full price" />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="text-2xl font-black">When and for how long?</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={label} htmlFor="start">Start date</label>
                <input id="start" type="date" min={earliest} className={input} value={start} onChange={(e) => setStart(e.target.value)} />
              </div>
              <div>
                <label className={label} htmlFor="days">Number of days</label>
                <input id="days" type="number" min={settings.min_days} max={365} className={input} value={days} onChange={(e) => setDays(Math.max(1, Math.min(365, Number(e.target.value) || 0)))} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {[30, 60, 90, 180].filter((d) => d >= settings.min_days).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`px-4 py-2 rounded-full text-sm font-bold border-2 transition ${days === d ? 'border-blue-700 bg-blue-700 text-white' : 'border-gray-200 dark:border-gray-700 hover:border-blue-400'}`}
                >
                  {d} days
                </button>
              ))}
            </div>
            <p className="text-[14px] text-gray-600 dark:text-gray-300">
              Runs {niceDate(start)} to {niceDate(end)}.{' '}
              {settings.discounts.map((d) => `${d.pct}% off from ${d.min_days} days`).join(', ')}.
            </p>
            {q.discountPct > 0 && <p className="inline-block rounded-full bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm font-black px-3 py-1">You save {q.discountPct}%</p>}
          </>
        )}

        {step === 4 && (
          <>
            <h2 className="text-2xl font-black">Your ad</h2>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <Choice on={!f.needs_design} onClick={() => set({ needs_design: false })} title="I have my ad image" sub="Upload a ready design." />
              <Choice
                on={f.needs_design}
                onClick={() => set({ needs_design: true })}
                title="Design it for me"
                sub="Our team designs it. Allow 1 extra day."
                right={`+${naira(settings.design_fee || 0)}`}
              />
            </div>
            {f.needs_design ? (
              <div className="space-y-4">
                <div>
                  <label className={label} htmlFor="brief">What should the ad say and show?</label>
                  <textarea id="brief" rows={4} className={input} placeholder="Your message, offer or call to action, and anything that must appear (phone number, website, slogan)." value={f.design_brief} onChange={(e) => set({ design_brief: e.target.value })} />
                </div>
                <div>
                  <label className={label} htmlFor="colours">Brand colours (optional)</label>
                  <input id="colours" className={input} placeholder="e.g. green and white, or #1ed400" value={f.design_colours} onChange={(e) => set({ design_colours: e.target.value })} />
                </div>
                <div>
                  <span className={label}>Your logo and any sample ads (up to 3 images)</span>
                  <div className="flex flex-wrap gap-3">
                    {f.design_files.map((u, i) => (
                      <span key={u} className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u} alt={`Sample ${i + 1}`} className="h-20 w-20 rounded-xl object-cover border border-gray-200 dark:border-gray-700" />
                        <button type="button" aria-label="Remove" onClick={() => setF((x) => ({ ...x, design_files: x.design_files.filter((y) => y !== u) }))} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white text-xs font-black">×</button>
                      </span>
                    ))}
                    {f.design_files.length < 3 && (
                      <label className="h-20 w-20 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 flex items-center justify-center text-center text-[11px] font-bold text-blue-700 cursor-pointer">
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(e) => addDesignFile(e.target.files?.[0])} disabled={uploading} />
                        {uploading ? '…' : '+ Add image'}
                      </label>
                    )}
                  </div>
                </div>
              </div>
            ) : (
            <>
            <p className="text-[14px] text-gray-600 dark:text-gray-300">{imageAdvice(p)}</p>
            <label className="block rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 p-5 text-center cursor-pointer transition">
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(e) => pickImage(e.target.files?.[0])} disabled={uploading} />
              {f.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.image_url} alt="Your ad" className="mx-auto max-h-64 w-auto rounded-xl" />
              ) : (
                <span className="block font-bold text-blue-700">{uploading ? 'Uploading…' : 'Tap to upload your ad image'}</span>
              )}
              {f.image_url && <span className="block mt-2 text-sm font-bold text-blue-700">{uploading ? 'Uploading…' : 'Change image'}</span>}
            </label>
            </>
            )}
            <div>
              <label className={label} htmlFor="target_url">Where should a tap on your ad go?</label>
              <input id="target_url" type="url" className={input} placeholder="https://your-website-or-whatsapp-link" value={f.target_url} onChange={(e) => set({ target_url: e.target.value })} />
            </div>
            <div>
              <label className={label} htmlFor="headline">Short description of the ad (for people who can’t see images)</label>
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
                <label className={label} htmlFor="sponsor">Paid for by</label>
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
                <label className={label} htmlFor="org">Business or organisation</label>
                <input id="org" className={input} value={f.advertiser_name} onChange={(e) => set({ advertiser_name: e.target.value })} />
              </div>
              <div>
                <label className={label} htmlFor="cname">Your name</label>
                <input id="cname" className={input} value={f.contact_name} onChange={(e) => set({ contact_name: e.target.value })} />
              </div>
              <div>
                <label className={label} htmlFor="phone">Phone / WhatsApp</label>
                <input id="phone" type="tel" className={input} value={f.contact_phone} onChange={(e) => set({ contact_phone: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={label} htmlFor="email">Email (your receipt goes here)</label>
                <input id="email" type="email" className={input} value={f.contact_email} onChange={(e) => set({ contact_email: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className={label} htmlFor="notes">Anything we should know? (optional)</label>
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
                ['Ad space', placementName(p)],
                ['Audience', sectionName(section)],
                ['Sharing', share === 'shared' ? 'Shared' : 'Exclusive'],
                ['Dates', `${niceDate(start)} – ${niceDate(end)} (${days} days)`],
                ['Rate', `${naira(q.daily)} a day`],
                ...(q.discountPct ? [['Discount', `${q.discountPct}% off ${naira(q.subtotal)}`]] : []),
                ...(f.needs_design ? [['Ad design', `${naira(designFee)} (ready within 24 hours)`]] : []),
                ['Advertiser', f.advertiser_name],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-gray-500">{k}</dt>
                  <dd className="font-bold text-right">{v}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 px-4 py-3.5">
                <dt className="font-black">Total</dt>
                <dd className="text-right">
                  <span className="block font-black text-2xl text-blue-800 dark:text-blue-300">{naira(total)}</span>
                  {usd && <span className="block text-[12px] text-gray-500">{usd} · charged in naira; your bank converts it</span>}
                </dd>
              </div>
            </dl>
            <p className="text-[13px] text-gray-500 leading-snug">
              {f.needs_design && 'We send you the design to approve before it runs. '}Every ad is checked by our editor before it goes live, usually within 24 hours. If we can’t run your ad, you get a full refund. By paying you agree to our{' '}
              <Link href="/advertise#rules" className="underline">advertising rules</Link>.
            </p>
          </>
        )}

        {err && <p role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 px-4 py-2.5 text-sm font-semibold">{err}</p>}
      </div>

      {/* Navigation */}
      <div className="px-5 sm:px-8 pb-6 flex items-center justify-between gap-3">
        <button type="button" onClick={() => go(step - 1)} disabled={step === 0 || busy} className="px-5 py-3 rounded-xl font-bold text-gray-700 dark:text-gray-200 disabled:opacity-0">
          ← Back
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" onClick={next} disabled={uploading} className="px-7 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-black shadow-md transition disabled:opacity-60">
            Next →
          </button>
        ) : (
          <button type="button" onClick={pay} disabled={busy} className="px-7 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black shadow-md transition disabled:opacity-60">
            {busy ? 'Please wait…' : online ? `Pay ${naira(total)} securely` : 'Send booking'}
          </button>
        )}
      </div>
      {online && step === STEPS.length - 1 && <p className="px-5 sm:px-8 pb-5 -mt-3 text-[12px] text-gray-500 text-right">Secured by Paystack · card, bank transfer or USSD</p>}
    </div>
  );
}
