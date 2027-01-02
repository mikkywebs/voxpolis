'use client';

import { priceLabel, useBookPrice } from './useBookPrice';

/** Inline price text that follows the visitor's location ($ abroad, ₦ in Nigeria). */
export default function BookPrice({ ngn, usd }: { ngn: string; usd: string | null }) {
  return <>{priceLabel(useBookPrice({ open: true, ngn, usd }))}</>;
}
