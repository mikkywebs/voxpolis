'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

/** Book store admin: upload the private PDF, set the price, open or close sales, see orders and make new download links. */
interface Order {
  id: string;
  email: string;
  reference: string;
  amount_kobo: number;
  status: string;
  paid_at: string | null;
  links_issued: number;
  downloads: number;
  note: string | null;
  created_at: string;
}

const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function BookAdmin() {
  const [token, setToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [data, setData] = useState<any>(null);
  const [price, setPrice] = useState('10000');
  const [usd, setUsd] = useState('0');
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [links, setLinks] = useState<Record<string, string>>({});

  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        setToken(data?.session?.access_token || null);
        setChecked(true);
      });
  }, []);

  const load = useCallback(async () => {
    if (!token) return;
    const r = await fetch('/api/admin/book', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    const d = await r.json();
    if (!r.ok) return setErr(d.error || 'Could not load');
    setData(d);
    setPrice(String(d.settings.price_naira));
    setUsd(String(d.settings.usd_rate || 0));
    setOpen(!!d.settings.sales_open);
  }, [token]);
  useEffect(() => {
    load();
  }, [load]);

  async function post(body: any) {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const r = await fetch('/api/admin/book', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed');
      return d;
    } catch (e: any) {
      setErr(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function save(nextOpen = open) {
    if (nextOpen && !data?.settings?.sales_open && !confirm('Open sales on the live site? Buy Now will work for everyone. Only do this after you have read and approved the book.')) return;
    const d = await post({ action: 'save', price_naira: Number(price), usd_rate: Number(usd), sales_open: nextOpen });
    if (d) {
      setMsg(nextOpen ? 'Saved. Sales are OPEN.' : 'Saved. Sales are closed.');
      load();
    }
  }

  async function upload(f: File) {
    setBusy(true);
    setErr('');
    setMsg('');
    const fd = new FormData();
    fd.append('file', f);
    const r = await fetch('/api/admin/book', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error || 'Upload failed');
    setMsg('Book PDF uploaded to private storage.');
    load();
  }

  async function makeLink(id: string) {
    const d = await post({ action: 'link', id });
    if (d?.link) setLinks((m) => ({ ...m, [id]: `${window.location.origin}${d.link}` }));
  }

  if (checked && !token)
    return (
      <main className="max-w-md mx-auto p-8 text-center space-y-4">
        <h1 className="text-xl font-black">Book store</h1>
        <Link href="/login?redirect=/admin/book" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">Sign in</Link>
      </main>
    );

  const s = data?.settings;
  const orders: Order[] = (data?.orders || []).filter((o: Order) => !q.trim() || `${o.email} ${o.reference}`.toLowerCase().includes(q.trim().toLowerCase()));
  const input = 'w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-sm';

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">Book store</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">The New Scramble for Africa · <Link href="/africa-minerals" target="_blank" className="underline">open the page ↗</Link></p>
          </div>
          <Link href="/admin" className="text-sm text-blue-600 hover:underline">Admin home</Link>
        </header>

        {err && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2">{err}</div>}
        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-2">{msg}</div>}

        {s && (
          <section className="grid md:grid-cols-3 gap-4">
            <div className={`rounded-2xl p-5 text-white ${s.sales_open ? 'bg-emerald-600' : 'bg-gray-800'}`}>
              <p className="text-xs font-black uppercase tracking-widest opacity-80">Sales on the live site</p>
              <p className="text-3xl font-black mt-1">{s.sales_open ? 'OPEN' : 'CLOSED'}</p>
              <button disabled={busy} onClick={() => save(!s.sales_open)} className="mt-3 rounded-lg bg-white/20 hover:bg-white/30 px-3 py-1.5 text-sm font-bold">
                {s.sales_open ? 'Close sales' : 'Open sales'}
              </button>
              {data.env !== 'production' && <p className="mt-2 text-[11px] opacity-80">This is a {data.env} deployment: Buy Now works here for testing even while closed.</p>}
            </div>
            <div className="rounded-2xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 p-5">
              <p className="text-xs font-black uppercase tracking-widest text-gray-500">Paid orders</p>
              <p className="text-3xl font-black mt-1">{data.totals.paid}</p>
              <p className="text-sm text-gray-600">{naira(data.totals.revenue)} received</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 p-5 space-y-2">
              <p className="text-xs font-black uppercase tracking-widest text-gray-500">Private PDF</p>
              <p className="text-sm">{s.file_path ? `Uploaded ${when(s.file_uploaded_at)}` : 'Not uploaded yet'}</p>
              <label className="inline-block rounded-lg bg-gray-100 dark:bg-gray-800 px-3 py-1.5 text-sm font-bold cursor-pointer">
                {s.file_path ? 'Replace PDF' : 'Upload PDF'}
                <input type="file" accept="application/pdf" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </label>
              <p className="text-[11px] text-gray-500">Stored privately. Buyers only reach it through their own expiring links.</p>
            </div>
          </section>
        )}

        {s && (
          <section className="rounded-2xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 p-5 grid sm:grid-cols-3 gap-4 items-end">
            <label className="block">
              <span className="text-sm font-bold">Price (₦)</span>
              <input className={input} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ''))} />
            </label>
            <label className="block">
              <span className="text-sm font-bold">Naira per US$ (for the "about $" guide, 0 hides it)</span>
              <input className={input} inputMode="decimal" value={usd} onChange={(e) => setUsd(e.target.value.replace(/[^0-9.]/g, ''))} />
            </label>
            <button disabled={busy} onClick={() => save(open)} className="rounded-xl bg-blue-600 text-white px-4 py-2.5 font-bold text-sm">Save price</button>
          </section>
        )}

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-black">Orders</h2>
            <input className={input + ' sm:w-72'} placeholder="Search email or reference" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="overflow-x-auto rounded-2xl ring-1 ring-gray-200 dark:ring-gray-800 bg-white dark:bg-gray-900">
            <table className="w-full text-sm">
              <thead className="bg-gray-100 dark:bg-gray-800 text-left">
                <tr>
                  <th className="px-3 py-2">When</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Reference</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Links / downloads</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-gray-100 dark:border-gray-800 align-top">
                    <td className="px-3 py-2 whitespace-nowrap">{when(o.created_at)}</td>
                    <td className="px-3 py-2">{o.email}</td>
                    <td className="px-3 py-2 font-mono text-xs">{o.reference}</td>
                    <td className="px-3 py-2">{naira(o.amount_kobo / 100)}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded font-bold text-xs ${o.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : o.status === 'pending' ? 'bg-gray-100 text-gray-700' : 'bg-red-100 text-red-800'}`}>{o.status}</span>
                      {o.note && <span className="block text-[11px] text-gray-500 mt-1">{o.note}</span>}
                    </td>
                    <td className="px-3 py-2">{o.links_issued} / {o.downloads}</td>
                    <td className="px-3 py-2 text-right">
                      {(o.status === 'paid' || o.status === 'pending') && (
                        <button disabled={busy} onClick={() => makeLink(o.id)} className="rounded-lg bg-gray-900 dark:bg-white dark:text-gray-900 text-white px-2.5 py-1 text-xs font-bold whitespace-nowrap">
                          {o.status === 'paid' ? 'New link' : 'Re-check & link'}
                        </button>
                      )}
                      {links[o.id] && (
                        <div className="mt-2 text-left">
                          <input readOnly value={links[o.id]} onFocus={(e) => e.target.select()} className="w-64 rounded border px-2 py-1 text-[11px] font-mono" />
                          <p className="text-[10px] text-gray-500">Copy and send to the buyer (24 hours, 5 downloads).</p>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!orders.length && (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-gray-500">No orders yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
