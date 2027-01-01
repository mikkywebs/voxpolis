'use client';

import { useState } from 'react';

export default function Recover() {
  const [email, setEmail] = useState('');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [link, setLink] = useState('');

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const r = await fetch('/api/book/recover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, reference }) });
      const d = await r.json();
      if (!r.ok || !d.link) throw new Error(d.error || 'Please try again.');
      setLink(d.link);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (link)
    return (
      <div className="space-y-3">
        <a href={link} className="block text-center rounded-xl bg-red-600 hover:bg-red-700 px-5 py-4 text-lg font-black text-white">Download the PDF</a>
        <p className="text-sm text-gray-600">This link works for 24 hours and up to 5 downloads.</p>
      </div>
    );

  const input = 'mt-1 w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3.5 py-3 text-base';
  return (
    <form onSubmit={go} className="space-y-4 rounded-2xl bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 p-5">
      <label className="block">
        <span className="text-sm font-bold">Email</span>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} autoComplete="email" />
      </label>
      <label className="block">
        <span className="text-sm font-bold">Payment reference</span>
        <input required value={reference} onChange={(e) => setReference(e.target.value)} className={input + ' font-mono uppercase'} placeholder="VXB-…" />
      </label>
      <button disabled={busy} className="w-full rounded-xl bg-gray-900 dark:bg-white dark:text-gray-900 text-white px-5 py-3 font-black disabled:opacity-60">
        {busy ? 'Checking…' : 'Get my link'}
      </button>
      {err && <p className="text-sm font-semibold text-red-700">{err}</p>}
    </form>
  );
}
