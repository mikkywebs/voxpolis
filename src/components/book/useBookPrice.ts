'use client';

import { useEffect, useState } from 'react';

export interface BookPrice {
  open: boolean;
  ngn: string;
  usd: string | null;
  /** 'usd' outside Nigeria (when a dollar rate is set), 'ngn' in Nigeria; null until known. */
  local: 'usd' | 'ngn' | null;
}

let cache: Promise<BookPrice> | null = null;

/** Price to show this visitor. Starts from the server's figures, then switches to $ or ₦ by location. */
export function useBookPrice(initial: { open: boolean; ngn: string; usd: string | null }): BookPrice {
  const [p, setP] = useState<BookPrice>({ ...initial, local: null });
  useEffect(() => {
    cache = cache || fetch('/api/book/status').then((r) => r.json());
    cache.then((d) => setP({ open: !!d.open, ngn: d.ngn, usd: d.usd, local: d.local })).catch(() => setP((x) => ({ ...x, local: 'ngn' })));
  }, []);
  return p;
}

/** "$7" abroad, "₦10,000" in Nigeria; both while unknown. */
export function priceLabel(p: BookPrice) {
  if (p.local === 'usd' && p.usd) return p.usd;
  if (p.local === 'ngn' || !p.usd) return p.ngn;
  return `${p.usd} · ${p.ngn}`;
}
