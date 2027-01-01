'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { uploadAdminImage } from '@/lib/upload-image';
import { NativeAdCard } from '@/components/ads/AdSpace';
import { AdSettings, PLACEMENTS, imageAdvice, isBanner, Placement, SECTIONS, Section, daysBetween, naira, placementName, quote, sectionName } from '@/lib/ads/pricing';

type Status = 'requested' | 'approved' | 'paused' | 'ended' | 'rejected';
interface Campaign {
  id?: string;
  advertiser_name: string;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  headline: string;
  body_text: string;
  cta_label: string;
  target_url: string;
  image_url?: string | null;
  mobile_image_url?: string | null;
  placement: Placement;
  section: Section;
  share: 'exclusive' | 'shared';
  start_date: string;
  end_date: string;
  price_quoted: number;
  amount_paid: number;
  status?: Status;
  is_political: boolean;
  political_sponsor?: string | null;
  notes?: string | null;
  impressions?: number;
  clicks?: number;
  created_at?: string;
  booking_ref?: string | null;
  payment_status?: 'unpaid' | 'pending' | 'paid' | 'refunded';
  paid_at?: string | null;
  needs_design?: boolean;
  design_brief?: string | null;
  design_files?: string[] | null;
}

const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (iso: string, n: number) => new Date(new Date(`${iso}T00:00:00Z`).getTime() + n * 86400_000).toISOString().slice(0, 10);
const input = 'w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-sm';
const label = 'block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1';

const blank = (): Campaign => ({
  advertiser_name: '',
  headline: '',
  body_text: '',
  cta_label: 'Learn more',
  target_url: '',
  image_url: '',
  placement: 'any',
  section: 'ALL',
  share: 'shared',
  start_date: today(),
  end_date: plusDays(today(), 29),
  price_quoted: 0,
  amount_paid: 0,
  is_political: false,
});

function liveState(c: Campaign): { key: string; text: string; cls: string } {
  const t = today();
  if (c.status === 'requested') return { key: 'requests', text: 'New request', cls: 'bg-blue-100 text-blue-800' };
  if (c.status === 'approved' && c.start_date > t) return { key: 'scheduled', text: `Starts ${c.start_date}`, cls: 'bg-violet-100 text-violet-800' };
  if (c.status === 'approved') return { key: 'live', text: 'Live now', cls: 'bg-emerald-100 text-emerald-800' };
  if (c.status === 'paused') return { key: 'paused', text: 'Paused', cls: 'bg-amber-100 text-amber-800' };
  if (c.status === 'rejected') return { key: 'past', text: 'Declined', cls: 'bg-gray-200 text-gray-700' };
  return { key: 'past', text: 'Ended', cls: 'bg-gray-200 text-gray-700' };
}

const TABS = [
  { key: 'requests', name: 'Requests' },
  { key: 'live', name: 'Live' },
  { key: 'scheduled', name: 'Scheduled' },
  { key: 'paused', name: 'Paused' },
  { key: 'past', name: 'Ended / declined' },
  { key: 'rates', name: 'Prices' },
];

export default function AdsManager() {
  const [token, setToken] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [settings, setSettings] = useState<AdSettings | null>(null);
  const [tab, setTab] = useState('requests');
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        setToken(data?.session?.access_token || null);
        setAuthChecked(true);
      });
  }, []);

  const api = useCallback(
    async (body?: any) => {
      const res = await fetch('/api/admin/ad-campaigns', {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Something went wrong');
      return d;
    },
    [token]
  );

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const d = await api();
      setCampaigns(d.campaigns || []);
      setSettings(d.settings);
    } catch (e: any) {
      setErr(e.message);
    }
  }, [api, token]);

  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(() => {
    const g: Record<string, Campaign[]> = { requests: [], live: [], scheduled: [], paused: [], past: [] };
    campaigns.forEach((c) => g[liveState(c).key].push(c));
    return g;
  }, [campaigns]);

  const totals = useMemo(() => {
    const live = groups.live;
    return {
      liveCount: live.length,
      paid: campaigns.filter((c) => c.status !== 'rejected').reduce((n, c) => n + Number(c.amount_paid || 0), 0),
      views: live.reduce((n, c) => n + Number(c.impressions || 0), 0),
      clicks: live.reduce((n, c) => n + Number(c.clicks || 0), 0),
    };
  }, [groups, campaigns]);

  // Every space booked together under one reference (multi-space orders).
  const orderOf = (c: Campaign) => (c.booking_ref ? campaigns.filter((x) => x.booking_ref === c.booking_ref) : [c]);
  const approveOrder = async (c: Campaign) => {
    const ids = orderOf(c).filter((x) => x.status === 'requested' || x.status === 'paused').map((x) => x.id!);
    setErr('');
    setMsg('');
    setBusy('order' + c.booking_ref);
    const failed: string[] = [];
    for (const id of ids) {
      try {
        await api({ action: 'status', id, status: 'approved' });
      } catch (e: any) {
        failed.push(`${placementName(campaigns.find((x) => x.id === id)?.placement || '')}: ${e.message}`);
      }
    }
    setBusy('');
    if (failed.length) setErr(failed.join(' · '));
    else setMsg(`Approved ${ids.length} spaces. They show from the start date.`);
    await load();
  };

  const act = async (id: string, status: Status, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setErr('');
    setMsg('');
    setBusy(id + status);
    try {
      await api({ action: 'status', id, status });
      setMsg(status === 'approved' ? 'Approved. The ad shows from its start date.' : 'Updated.');
      await load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy('');
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this ad and its numbers for good?')) return;
    try {
      await api({ action: 'delete', id });
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const report = (c: Campaign) => {
    const ctr = c.impressions ? ((Number(c.clicks || 0) / Number(c.impressions)) * 100).toFixed(2) : '0.00';
    const text = `Voxpolis ad report: ${c.advertiser_name}
Ad: ${c.headline}
Space: ${placementName(c.placement)} · ${sectionName(c.section)} · ${c.share}
Dates: ${c.start_date} to ${c.end_date}
Views: ${Number(c.impressions || 0).toLocaleString()}
Clicks: ${Number(c.clicks || 0).toLocaleString()} (${ctr}%)
Thank you for advertising with Voxpolis.`;
    navigator.clipboard?.writeText(text).then(
      () => setMsg('Report copied. Paste it into WhatsApp or an email to the advertiser.'),
      () => window.prompt('Copy this report:', text)
    );
  };

  if (!authChecked) return <p className="p-8 text-sm text-gray-500">Loading…</p>;
  if (!token)
    return (
      <p className="p-8">
        Please <Link href="/login?redirect=/admin/ads" className="text-blue-600 underline">sign in</Link> as admin.
      </p>
    );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="text-sm text-blue-600 hover:underline">
              ← Admin
            </Link>
            <h1 className="text-xl font-black">Ads manager</h1>
          </div>
          <div className="flex gap-2">
            <Link href="/advertise" target="_blank" className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-sm font-bold">
              Advertise page ↗
            </Link>
            <button type="button" onClick={() => setEditing(blank())} className="px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold">
              + Add an ad
            </button>
          </div>
        </header>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          {[
            ['Live ads', String(totals.liveCount)],
            ['Views (live ads)', totals.views.toLocaleString()],
            ['Clicks (live ads)', totals.clicks.toLocaleString()],
            ['Paid so far', naira(totals.paid)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-3">
              <div className="text-xs text-gray-500">{k}</div>
              <div className="text-xl font-black">{v}</div>
            </div>
          ))}
        </div>

        <p className="text-xs text-gray-500">
          How it works: every ad space shows a booked ad first, then AdSense (once approved), and nothing when empty. An ad shows only when it is
          approved and today is within its dates. Requests from the Advertise page arrive under Requests: contact the advertiser, agree payment,
          complete the ad, then press Approve.
        </p>

        {err && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2">{err}</div>}
        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-2" role="status">{msg}</div>}

        <nav className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold ${tab === t.key ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800'}`}
            >
              {t.name}
              {t.key !== 'rates' && groups[t.key]?.length ? ` (${groups[t.key].length})` : ''}
            </button>
          ))}
        </nav>

        {editing && settings && (
          <Editor
            c={editing}
            settings={settings}
            token={token}
            onCancel={() => setEditing(null)}
            onSaved={async (m) => {
              setEditing(null);
              setMsg(m);
              await load();
            }}
            api={api}
          />
        )}

        {tab === 'rates' && settings && <Rates settings={settings} api={api} onSaved={(s) => (setSettings(s), setMsg('Prices saved. The Advertise page updates within 5 minutes.'))} />}

        {tab !== 'rates' && (
          <div className="space-y-3">
            {(groups[tab] || []).length === 0 && <p className="text-sm text-gray-500 py-6">Nothing here yet.</p>}
            {(groups[tab] || []).map((c) => {
              const st = liveState(c);
              const ctr = c.impressions ? ((Number(c.clicks || 0) / Number(c.impressions)) * 100).toFixed(2) : '0.00';
              const wa = (c.contact_phone || '').replace(/\D/g, '').replace(/^0/, '234');
              return (
                <article key={c.id} className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 grid gap-4 md:grid-cols-[280px_minmax(0,1fr)]">
                  <div>
                    {c.headline ? (
                      <NativeAdCard
                        ad={{ id: c.id!, advertiser: c.advertiser_name, headline: c.headline, text: c.body_text, cta: c.cta_label, url: c.target_url || '#', image: c.image_url || null, mobileImage: null, political: c.is_political ? c.political_sponsor || c.advertiser_name : null }}
                        look="card"
                        preview
                      />
                    ) : (
                      <div className="rounded-xl border border-dashed border-gray-300 p-6 text-sm text-gray-500 text-center">No ad content yet</div>
                    )}
                  </div>
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-black text-lg">{c.advertiser_name}</h2>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${st.cls}`}>{st.text}</span>
                      {c.is_political && <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">Political</span>}
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                      {placementName(c.placement)} · {sectionName(c.section)} · {c.share === 'exclusive' ? 'Exclusive' : 'Shared'} · {c.start_date} → {c.end_date} (
                      {daysBetween(c.start_date, c.end_date)} days)
                    </p>
                    <p className="text-sm">
                      {c.booking_ref && (
                        <span className="font-mono text-xs mr-2">
                          {c.booking_ref}
                          {orderOf(c).length > 1 && ` · space ${orderOf(c).findIndex((x) => x.id === c.id) + 1} of ${orderOf(c).length}`}
                        </span>
                      )}
                      {c.payment_status === 'paid' && <span className="mr-2 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-xs font-black">Paid online{c.paid_at ? ` · ${c.paid_at.slice(0, 10)}` : ''}</span>}
                      {c.payment_status === 'pending' && <span className="mr-2 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-xs font-black">Payment started, not confirmed</span>}
                      {c.payment_status === 'refunded' && <span className="mr-2 rounded-full bg-gray-200 text-gray-700 px-2 py-0.5 text-xs font-black">Refunded</span>}
                      Price: <strong>{naira(Number(c.price_quoted || 0))}</strong> · Paid: <strong className={Number(c.amount_paid) >= Number(c.price_quoted) && c.price_quoted ? 'text-emerald-700' : 'text-amber-700'}>{naira(Number(c.amount_paid || 0))}</strong>
                      {c.status !== 'requested' && (
                        <>
                          {' '}
                          · Views <strong>{Number(c.impressions || 0).toLocaleString()}</strong> · Clicks <strong>{Number(c.clicks || 0).toLocaleString()}</strong> ({ctr}%)
                        </>
                      )}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400 flex flex-wrap gap-x-3">
                      {c.contact_name && <span>{c.contact_name}</span>}
                      {c.contact_email && (
                        <a className="text-blue-600 hover:underline" href={`mailto:${c.contact_email}`}>
                          {c.contact_email}
                        </a>
                      )}
                      {wa.length >= 10 && (
                        <a className="text-emerald-700 hover:underline" href={`https://wa.me/${wa}`} target="_blank" rel="noopener">
                          WhatsApp {c.contact_phone}
                        </a>
                      )}
                    </p>
                    {c.notes && <p className="text-sm text-gray-600 dark:text-gray-400 italic">“{c.notes}”</p>}
                    {c.needs_design && (
                      <div className="rounded-lg border border-violet-200 dark:border-violet-900 bg-violet-50 dark:bg-violet-950/30 p-3 space-y-2 text-sm">
                        <p className="font-black text-violet-800 dark:text-violet-300">
                          {c.image_url ? 'Design done (image uploaded)' : 'Design needed: make the ad, upload it with Edit, then approve'}
                        </p>
                        {c.design_brief && <p className="whitespace-pre-line text-gray-700 dark:text-gray-300">{c.design_brief}</p>}
                        {!!c.design_files?.length && (
                          <div className="flex flex-wrap gap-2">
                            {c.design_files.map((u) => (
                              <a key={u} href={u} target="_blank" rel="noopener" title="Open full size">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={u} alt="Customer file" className="h-16 w-16 rounded-lg object-cover border" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button type="button" onClick={() => setEditing(c)} className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-sm font-bold">
                        Edit
                      </button>
                      {(c.status === 'requested' || c.status === 'paused' || c.status === 'rejected') && (
                        <button type="button" disabled={!!busy} onClick={() => act(c.id!, 'approved')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-bold disabled:opacity-50">
                          {c.status === 'paused' ? 'Resume' : 'Approve'}
                        </button>
                      )}
                      {c.status === 'requested' && orderOf(c).filter((x) => x.status === 'requested').length > 1 && (
                        <button type="button" disabled={!!busy} onClick={() => approveOrder(c)} className="px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-sm font-bold disabled:opacity-50">
                          Approve whole order ({orderOf(c).filter((x) => x.status === 'requested').length})
                        </button>
                      )}
                      {c.status === 'approved' && (
                        <button type="button" disabled={!!busy} onClick={() => act(c.id!, 'paused')} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-sm font-bold disabled:opacity-50">
                          Pause
                        </button>
                      )}
                      {c.status === 'approved' && (
                        <button type="button" disabled={!!busy} onClick={() => act(c.id!, 'ended', 'End this ad now? It stops showing straight away.')} className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 text-sm font-bold">
                          End now
                        </button>
                      )}
                      {c.status === 'requested' && (
                        <button type="button" disabled={!!busy} onClick={() => act(c.id!, 'rejected', 'Decline this request?')} className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 text-sm font-bold">
                          Decline
                        </button>
                      )}
                      {c.status !== 'requested' && (
                        <button type="button" onClick={() => report(c)} className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 text-sm font-bold">
                          Copy report
                        </button>
                      )}
                      {(c.status === 'rejected' || c.status === 'ended' || c.status === 'requested') && (
                        <button type="button" onClick={() => remove(c.id!)} className="px-3 py-1.5 text-red-600 text-sm font-bold">
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

function Editor({
  c,
  settings,
  token,
  onCancel,
  onSaved,
  api,
}: {
  c: Campaign;
  settings: AdSettings;
  token: string;
  onCancel: () => void;
  onSaved: (msg: string) => void;
  api: (b?: any) => Promise<any>;
}) {
  const [x, setX] = useState<Campaign>({ ...c, image_url: c.image_url || '', contact_name: c.contact_name || '', contact_email: c.contact_email || '', contact_phone: c.contact_phone || '', political_sponsor: c.political_sponsor || '', notes: c.notes || '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (p: Partial<Campaign>) => setX((v) => ({ ...v, ...p }));
  const days = daysBetween(x.start_date, x.end_date);
  const q = quote(settings, x.placement, x.section, x.share, days);

  const upload = async (file: File, field: 'image_url' | 'mobile_image_url' = 'image_url') => {
    setErr('');
    try {
      const imageUrl = await uploadAdminImage(file, token);
      set({ [field]: imageUrl });
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      await api({ action: 'save', campaign: { ...x, price_quoted: Number(x.price_quoted) || 0, amount_paid: Number(x.amount_paid) || 0 } });
      onSaved(c.id ? 'Saved.' : 'Ad added. Press Approve when it is paid and ready.');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-gray-900 border-2 border-blue-500 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-black text-lg">{c.id ? `Edit: ${c.advertiser_name}` : 'Add an ad'}</h2>
        <button type="button" onClick={onCancel} className="text-sm font-bold text-gray-500">
          Close
        </button>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label}>Advertiser *</label>
              <input className={input} value={x.advertiser_name} onChange={(e) => set({ advertiser_name: e.target.value })} />
            </div>
            <div>
              <label className={label}>Contact name</label>
              <input className={input} value={x.contact_name || ''} onChange={(e) => set({ contact_name: e.target.value })} />
            </div>
            <div>
              <label className={label}>Email</label>
              <input className={input} value={x.contact_email || ''} onChange={(e) => set({ contact_email: e.target.value })} />
            </div>
            <div>
              <label className={label}>Phone / WhatsApp</label>
              <input className={input} value={x.contact_phone || ''} onChange={(e) => set({ contact_phone: e.target.value })} />
            </div>
          </div>
          <div>
            <label className={label}>Headline (image description; shown only if there is no image) · {x.headline.length}/90</label>
            <input maxLength={90} className={input} value={x.headline} onChange={(e) => set({ headline: e.target.value })} />
          </div>
          <div>
            <label className={label}>Short text (shown only if there is no image) · {x.body_text.length}/160</label>
            <input maxLength={160} className={input} value={x.body_text} onChange={(e) => set({ body_text: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
            <div>
              <label className={label}>Link</label>
              <input className={input} placeholder="https://" value={x.target_url} onChange={(e) => set({ target_url: e.target.value })} />
            </div>
            <div>
              <label className={label}>Button text</label>
              <input maxLength={24} className={input} value={x.cta_label} onChange={(e) => set({ cta_label: e.target.value })} />
            </div>
          </div>
          <div>
            <label className={label}>Image</label>
            <div className="flex flex-wrap gap-2 items-center">
              <input className={input + ' flex-1'} placeholder="https:// or upload" value={x.image_url || ''} onChange={(e) => set({ image_url: e.target.value })} />
              <label className="px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800 text-sm font-bold cursor-pointer">
                Upload
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </label>
            </div>
            <p className="text-xs text-gray-500 mt-1">{imageAdvice(x.placement)}</p>
          </div>
          {isBanner(x.placement) && (
            <div>
              <label className={label}>Phone banner (640 × 200, shown at 320 × 100 on phones)</label>
              <div className="flex flex-wrap gap-2 items-center">
                <input className={input + ' flex-1'} placeholder="Optional, but recommended" value={x.mobile_image_url || ''} onChange={(e) => set({ mobile_image_url: e.target.value })} />
                <label className="px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800 text-sm font-bold cursor-pointer">
                  Upload
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], 'mobile_image_url')} />
                </label>
              </div>
              <p className="text-xs text-gray-500 mt-1">Without it, phones show the wide banner very small.</p>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={label}>Space</label>
              <select className={input} value={x.placement} onChange={(e) => set({ placement: e.target.value as Placement })}>
                {PLACEMENTS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={label}>Section</label>
              <select className={input} value={x.section} onChange={(e) => set({ section: e.target.value as Section })}>
                {SECTIONS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={label}>Exclusive / shared</label>
              <select className={input} value={x.share} onChange={(e) => set({ share: e.target.value as 'exclusive' | 'shared' })}>
                <option value="shared">Shared (rotates)</option>
                <option value="exclusive">Exclusive</option>
              </select>
            </div>
            <div>
              <label className={label}>Start</label>
              <input type="date" className={input} value={x.start_date} onChange={(e) => set({ start_date: e.target.value })} />
            </div>
            <div>
              <label className={label}>End</label>
              <input type="date" className={input} value={x.end_date} onChange={(e) => set({ end_date: e.target.value })} />
            </div>
            <div>
              <label className={label}>Days</label>
              <p className="py-2 text-sm font-bold">{days}</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 items-end">
            <div>
              <label className={label}>Price (₦)</label>
              <input type="number" className={input} value={x.price_quoted} onChange={(e) => set({ price_quoted: Number(e.target.value) })} />
            </div>
            <button type="button" onClick={() => set({ price_quoted: q.total })} className="px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800 text-sm font-bold">
              Use rate card: {naira(q.total)}
            </button>
            <div>
              <label className={label}>Amount paid (₦)</label>
              <input type="number" className={input} value={x.amount_paid} onChange={(e) => set({ amount_paid: Number(e.target.value) })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={x.is_political} onChange={(e) => set({ is_political: e.target.checked })} />
            Political ad (shown as &quot;Paid political advertisement&quot;)
          </label>
          {x.is_political && (
            <div>
              <label className={label}>Paid for by *</label>
              <input className={input} value={x.political_sponsor || ''} onChange={(e) => set({ political_sponsor: e.target.value })} />
            </div>
          )}
          <div>
            <label className={label}>Private notes</label>
            <textarea rows={2} className={input} value={x.notes || ''} onChange={(e) => set({ notes: e.target.value })} />
          </div>
        </div>
        <div className="space-y-2">
          <span className={label}>Preview</span>
          {x.headline ? (
            <div className={x.placement === 'rail' ? 'w-[300px] max-w-full' : 'w-full'}>
              <NativeAdCard
                ad={{ id: 'preview', advertiser: x.advertiser_name || 'Advertiser', headline: x.headline, text: x.body_text, cta: x.cta_label || 'Learn more', url: x.target_url || '#', image: x.image_url || null, mobileImage: null, political: x.is_political ? x.political_sponsor || x.advertiser_name : null }}
                look={x.placement === 'rail' ? 'rail' : isBanner(x.placement) ? 'banner' : x.placement === 'story_inline' || x.placement === 'story_end' ? 'inline' : 'card'}
                preview
              />
              <p className="text-[11px] text-gray-500 mt-1">As it looks in: {placementName(x.placement)}</p>
            </div>
          ) : (
            <p className="text-sm text-gray-500">Add a headline to see the ad.</p>
          )}
        </div>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={save} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold disabled:opacity-50">
          {busy ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-sm font-bold">
          Cancel
        </button>
      </div>
    </section>
  );
}

function Rates({ settings, api, onSaved }: { settings: AdSettings; api: (b?: any) => Promise<any>; onSaved: (s: AdSettings) => void }) {
  const [s, setS] = useState<AdSettings>(settings);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      const d = await api({ action: 'settings', settings: s });
      onSaved(d.settings);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const num = (v: string) => Math.max(0, Number(v) || 0);
  return (
    <section className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 space-y-5">
      <div>
        <h2 className="font-black text-lg">Daily rate per space (exclusive, whole site)</h2>
        <p className="text-xs text-gray-500">Start low while readership grows, and raise prices as traffic grows.</p>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5 mt-3">
          {PLACEMENTS.map((p) => (
            <div key={p.key}>
              <label className={label}>{p.name}</label>
              <input type="number" className={input} value={s.daily[p.key]} onChange={(e) => setS({ ...s, daily: { ...s.daily, [p.key]: num(e.target.value) } })} />
            </div>
          ))}
        </div>
      </div>
      <div>
        <h2 className="font-black">Section price (share of the whole-site price)</h2>
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 mt-2">
          {SECTIONS.map((x) => (
            <div key={x.key}>
              <label className={label}>{x.name}</label>
              <input type="number" step="0.05" className={input} value={s.section_factor[x.key]} onChange={(e) => setS({ ...s, section_factor: { ...s.section_factor, [x.key]: Number(e.target.value) } })} />
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <label className={label}>Shared price (share)</label>
          <input type="number" step="0.05" className={input} value={s.shared_factor} onChange={(e) => setS({ ...s, shared_factor: Number(e.target.value) })} />
        </div>
        <div>
          <label className={label}>Most advertisers sharing a space</label>
          <input type="number" className={input} value={s.max_shared} onChange={(e) => setS({ ...s, max_shared: num(e.target.value) })} />
        </div>
        <div>
          <label className={label}>Minimum days</label>
          <input type="number" className={input} value={s.min_days} onChange={(e) => setS({ ...s, min_days: num(e.target.value) })} />
        </div>
        <div>
          <label className={label}>Design fee (₦)</label>
          <input type="number" className={input} value={s.design_fee ?? 10000} onChange={(e) => setS({ ...s, design_fee: num(e.target.value) })} />
        </div>
        <div>
          <label className={label}>Design fee, each extra size (₦)</label>
          <input type="number" className={input} value={s.design_extra_fee ?? 5000} onChange={(e) => setS({ ...s, design_extra_fee: num(e.target.value) })} />
        </div>
        <div>
          <label className={label}>Bundle: spaces needed</label>
          <input type="number" className={input} value={s.bundle_min ?? 3} onChange={(e) => setS({ ...s, bundle_min: num(e.target.value) })} />
        </div>
        <div>
          <label className={label}>Bundle discount (%)</label>
          <input type="number" className={input} value={s.bundle_pct ?? 10} onChange={(e) => setS({ ...s, bundle_pct: num(e.target.value) })} />
        </div>
        <div>
          <label className={label}>₦ per $1 (dollar guide, 0 = hide)</label>
          <input type="number" className={input} value={s.usd_rate ?? 0} onChange={(e) => setS({ ...s, usd_rate: num(e.target.value) })} />
        </div>
        <label className="flex items-center gap-2 text-sm font-bold pt-5">
          <input type="checkbox" checked={s.booking_open} onChange={(e) => setS({ ...s, booking_open: e.target.checked })} />
          Online booking open
        </label>
      </div>
      <div>
        <h2 className="font-black">Discounts for longer bookings</h2>
        <div className="space-y-2 mt-2">
          {s.discounts.map((d, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <input type="number" className={input + ' w-24'} value={d.min_days} onChange={(e) => setS({ ...s, discounts: s.discounts.map((y, j) => (j === i ? { ...y, min_days: num(e.target.value) } : y)) })} />
              days or more →
              <input type="number" className={input + ' w-20'} value={d.pct} onChange={(e) => setS({ ...s, discounts: s.discounts.map((y, j) => (j === i ? { ...y, pct: num(e.target.value) } : y)) })} />% off
              <button type="button" onClick={() => setS({ ...s, discounts: s.discounts.filter((_, j) => j !== i) })} className="text-red-600 font-bold">
                Remove
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setS({ ...s, discounts: [...s.discounts, { min_days: 60, pct: 20 }] })} className="text-sm font-bold text-blue-600">
            + Add discount
          </button>
        </div>
      </div>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Example with these prices: {placementName('story_inline')}, whole site, exclusive, 30 days ={' '}
        <strong>{naira(quote(s, 'story_inline', 'ALL', 'exclusive', 30).total)}</strong>.
      </p>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button type="button" disabled={busy} onClick={save} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold disabled:opacity-50">
        {busy ? 'Saving…' : 'Save prices'}
      </button>
    </section>
  );
}
