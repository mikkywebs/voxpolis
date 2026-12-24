import { createClient } from '@supabase/supabase-js';

/**
 * Server-only Supabase client for live data (election results).
 * - no revalidate: every query goes to the database (no Next.js Data Cache).
 * - revalidate N: Next.js may reuse an answer for N seconds; revalidateTag(tag) clears it at once.
 */
export function freshClient(opts: { revalidate?: number; tags?: string[] } = {}) {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '', {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      fetch: (input: any, init?: any) =>
        fetch(
          input,
          opts.revalidate
            ? { ...init, cache: undefined, next: { revalidate: opts.revalidate, tags: opts.tags || [] } }
            : { ...init, cache: 'no-store' }
        ),
    },
  });
}

export const RESULTS_TAG = 'election-results';
