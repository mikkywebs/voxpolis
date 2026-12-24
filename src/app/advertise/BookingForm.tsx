'use client';

import { useMemo, useState } from 'react';
import { AdSettings, PLACEMENTS, imageAdvice, Placement, SECTIONS, Section, Share, naira, quote } from '@/lib/ads/pricing';

const input =
  'w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-[15px] focus:outline-none focus:ring-2 focus:ring-blue-500';
const label = 'block text-sm font-bold mb-1';

function addDays(iso: string, n: number) {
  return new Date(new Date(`${iso}T00:00:00Z`).getTime() + n * 86400_000).toISOString().slice(0, 10);
}

export default function BookingForm({ settings }: { settings: AdSettings }) {
  const tomorrow = addDays(new Date().toISOString().slice(0, 10), 1);
  const [placement, setPlacement] = useState<Placement>('any');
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
    body_text: '',
    target_url: '',
    image_url: '',
    is_political: false,
    political_sponsor: '',
    notes: '',
    website: '', // hidden: only bots fill it in
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  const q = useMemo(() => quote(settings, placement, section, share, days), [settings, placement, section, share, days]);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await fetch('/api/ads/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, placement, section, share, days, start_date: start }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Could not send your request');
      setDone(true);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900 p-5 space-y-2" role="status">
        <p className="font-black text-lg">Thank you. Your request has been received.</p>
        <p>
          Our team will contact you within one working day to confirm the details, the start date and how to pay. Your ad goes live only after
          payment and our check. Quoted price: <strong>{naira(q.total)}</strong>.
        </p>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-6">
      {/* 1. Choose */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="placement">Ad space</label>
            <select id="placement" className={input} value={placement} onChange={(e) => setPlacement(e.target.value as Placement)}>
              {PLACEMENTS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">{PLACEMENTS.find((p) => p.key === placement)?.where}</p>
          </div>
          <div>
            <label className={label} htmlFor="section">Where on the site</label>
            <select id="section" className={input} value={section} onChange={(e) => setSection(e.target.value as Section)}>
              {SECTIONS.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <span className={label}>Exclusive or shared</span>
            <div className="flex gap-2">
              {(['shared', 'exclusive'] as Share[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setShare(v)}
                  aria-pressed={share === v}
                  className={`flex-1 px-3 py-2 rounded-xl text-sm font-bold border ${share === v ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-300 dark:border-gray-700'}`}
                >
                  {v === 'shared' ? 'Shared (rotates)' : 'Exclusive'}
                </button>
              ))}
            </div>
            {placement === 'any' && share === 'exclusive' && (
              <p className="text-xs text-amber-700 mt-1">&quot;Let Voxpolis choose&quot; always rotates; exclusive applies to a specific space.</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor="start">Start date</label>
              <input id="start" type="date" min={tomorrow} className={input} value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div>
              <label className={label} htmlFor="days">Days</label>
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
        </div>

        <div className="rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 p-4" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {naira(q.daily)} a day × {q.days} days{q.discountPct ? ` − ${q.discountPct}% discount` : ''}
            </span>
            <span className="text-2xl font-black">{naira(q.total)}</span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Ends {addDays(start, Math.max(0, days - 1))}. {q.belowMinimum ? <strong className="text-amber-700">The minimum booking is {settings.min_days} days.</strong> : 'Price includes everything; no hidden fees.'}
          </p>
        </div>
      </div>

      {/* 2. The ad */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-4">
        <h3 className="font-black text-lg">Your ad (you can send or change this later)</h3>
        <div>
          <label className={label} htmlFor="headline">Headline (image description; shown only if there is no image) · {f.headline.length}/90</label>
          <input id="headline" maxLength={90} className={input} placeholder="Open a savings account in 5 minutes" value={f.headline} onChange={(e) => set({ headline: e.target.value })} />
        </div>
        <div>
          <label className={label} htmlFor="body_text">Short text (shown only if there is no image) · {f.body_text.length}/160</label>
          <input id="body_text" maxLength={160} className={input} placeholder="One sentence about your offer." value={f.body_text} onChange={(e) => set({ body_text: e.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="target_url">Link to your website</label>
            <input id="target_url" type="url" className={input} placeholder="https://" value={f.target_url} onChange={(e) => set({ target_url: e.target.value })} />
          </div>
          <div>
            <label className={label} htmlFor="image_url">Image link (optional)</label>
            <input id="image_url" type="url" className={input} placeholder="https:// or send it to us later" value={f.image_url} onChange={(e) => set({ image_url: e.target.value })} />
          </div>
        </div>
        <p className="text-xs text-gray-500">{imageAdvice(placement)}</p>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={f.is_political} onChange={(e) => set({ is_political: e.target.checked })} />
          <span>This is a political ad (a party, candidate, campaign or political cause).</span>
        </label>
        {f.is_political && (
          <div>
            <label className={label} htmlFor="political_sponsor">Who is paying for it?</label>
            <input
              id="political_sponsor"
              className={input}
              placeholder="e.g. Campaign Organisation of …"
              value={f.political_sponsor}
              onChange={(e) => set({ political_sponsor: e.target.value })}
            />
            <p className="text-xs text-gray-500 mt-1">Shown on the ad as &quot;Paid political advertisement · [name]&quot;.</p>
          </div>
        )}
      </div>

      {/* 3. Contact */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-4">
        <h3 className="font-black text-lg">Your details</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="advertiser_name">Business or organisation *</label>
            <input id="advertiser_name" required className={input} value={f.advertiser_name} onChange={(e) => set({ advertiser_name: e.target.value })} />
          </div>
          <div>
            <label className={label} htmlFor="contact_name">Your name</label>
            <input id="contact_name" className={input} value={f.contact_name} onChange={(e) => set({ contact_name: e.target.value })} />
          </div>
          <div>
            <label className={label} htmlFor="contact_email">Email</label>
            <input id="contact_email" type="email" className={input} value={f.contact_email} onChange={(e) => set({ contact_email: e.target.value })} />
          </div>
          <div>
            <label className={label} htmlFor="contact_phone">Phone or WhatsApp</label>
            <input id="contact_phone" type="tel" className={input} value={f.contact_phone} onChange={(e) => set({ contact_phone: e.target.value })} />
          </div>
        </div>
        <div>
          <label className={label} htmlFor="notes">Anything else? (optional)</label>
          <textarea id="notes" rows={3} className={input} value={f.notes} onChange={(e) => set({ notes: e.target.value })} />
        </div>
        {/* Hidden from people; bots fill it in. */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" value={f.website} onChange={(e) => set({ website: e.target.value })} aria-hidden="true" />
      </div>

      {err && <p className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2">{err}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy || q.belowMinimum} className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black disabled:opacity-50">
          {busy ? 'Sending…' : `Request this booking · ${naira(q.total)}`}
        </button>
        <span className="text-sm text-gray-600 dark:text-gray-400">No payment now. We confirm with you first.</span>
      </div>
    </form>
  );
}
