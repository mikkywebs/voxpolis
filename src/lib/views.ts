/** View counts are shown to readers only from this number up (small numbers look empty, not popular). */
export const VIEWS_SHOWN_FROM = 100;

/** "1,234 views", "12.5k views", "1.2M views", or null below 100. */
export function viewsLabel(n?: number | null): string | null {
  if (!n || n < VIEWS_SHOWN_FROM) return null;
  const v = n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M` : n >= 10_000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : n.toLocaleString('en-GB');
  return `${v} views`;
}
