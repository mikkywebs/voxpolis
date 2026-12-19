import { createClient } from '@supabase/supabase-js';

/**
 * Read-only database client for PUBLIC pages (homepage, sections, stories, sitemaps).
 *
 * Next.js never caches a request that carries a password header unless told to, and every
 * Supabase request carries one. That silently turned every page into "rebuild on every visit".
 * This client tells Next.js the reads may be cached for 5 minutes, tagged 'stories', and the
 * editor's Save / Publish / Unpublish clears that tag at once (revalidateTag('stories')).
 * Never use it for admin screens or for writing.
 */
export const STORIES_TAG = 'stories';

export const supabasePublicRead = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '', {
  auth: { autoRefreshToken: false, persistSession: false },
  global: {
    fetch: (input: any, init?: any) =>
      fetch(input, {
        ...init,
        // GET requests only are cached by Next.js; anything else passes straight through.
        cache: undefined,
        next: { revalidate: 300, tags: [STORIES_TAG] },
      } as any),
  },
});
