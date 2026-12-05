import { articlePath } from '@/lib/paths';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getCountryByCode } from '@/config/countries';

export const dynamic = 'force-dynamic';

async function verifyAdminAuth(request: NextRequest): Promise<{ authorized: boolean; status?: number; error?: string; user?: any }> {
  try {
    const authHeader = request.headers.get('authorization');
    let user = null;

    // 1. Check Bearer token in Authorization header
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
      const token = authHeader.slice(7).trim();
      const { data: userData, error: tokenErr } = await supabaseAdmin.auth.getUser(token);
      if (!tokenErr && userData?.user) {
        user = userData.user;
      }
    }

    // 2. Check cookies via Supabase SSR client
    if (!user) {
      try {
        const supabase = await createClient();
        const { data: cookieUserData, error: cookieErr } = await supabase.auth.getUser();
        if (!cookieErr && cookieUserData?.user) {
          user = cookieUserData.user;
        }
      } catch (cookieScopeErr) {
        // Expected when invoked outside Next.js request context or if cookies unavailable
      }
    }

    if (!user) {
      return { authorized: false, status: 401, error: 'Unauthorized: Authentication required' };
    }

    const { data: profile, error: profileErr } = await supabaseAdmin
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .maybeSingle();

    if (profileErr || !profile || profile.is_admin !== true) {
      return { authorized: false, status: 403, error: 'Forbidden: Administrator privileges required' };
    }

    return { authorized: true, user };
  } catch {
    return { authorized: false, status: 500, error: 'Authentication error' };
  }
}

/**
 * Admin home numbers. Everything here is counted straight from the database: no estimates.
 */
export async function GET(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }

  const count = async (table: string, filter?: (q: any) => any) => {
    try {
      let q = supabaseAdmin.from(table).select('*', { count: 'exact', head: true });
      if (filter) q = filter(q);
      const { count: c } = await q;
      return c || 0;
    } catch {
      return 0;
    }
  };
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();

  const [liveNG, liveAF, liveWD, drafts, archived, week, comments, votes, reactions, members] = await Promise.all([
    count('articles', (q) => q.eq('review_status', 'approved').eq('country_code', 'NG')),
    count('articles', (q) => q.eq('review_status', 'approved').eq('country_code', 'AFRICA')),
    count('articles', (q) => q.eq('review_status', 'approved').eq('country_code', 'WORLD')),
    count('articles', (q) => q.eq('review_status', 'pending')),
    count('articles', (q) => q.eq('review_status', 'archived')),
    count('articles', (q) => q.eq('review_status', 'approved').gte('reviewed_at', weekAgo)),
    count('comments'),
    count('poll_votes'),
    count('article_reactions'),
    count('profiles'),
  ]);

  // Views: total for live stories, and the 10 most-read
  let totalViews = 0;
  let top: any[] = [];
  try {
    const { data } = await supabaseAdmin
      .from('articles')
      .select('id, slug, title, country_code, views_count, created_at')
      .eq('review_status', 'approved')
      .order('views_count', { ascending: false })
      .limit(1000);
    totalViews = (data || []).reduce((n, a: any) => n + (a.views_count || 0), 0);
    top = (data || []).slice(0, 10).map((a: any) => ({ ...a, section: getCountryByCode(a.country_code).name, live_url: articlePath(a) }));
  } catch {}

  // Newest members (name, email, joined)
  let recentMembers: any[] = [];
  try {
    const { data } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 50 });
    recentMembers = (data?.users || [])
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 10)
      .map((u) => ({
        email: u.email,
        name: (u.user_metadata as any)?.full_name || (u.user_metadata as any)?.name || '',
        username: (u.user_metadata as any)?.username || '',
        joined: u.created_at,
        lastSignIn: u.last_sign_in_at,
      }));
  } catch {}

  return NextResponse.json({
    success: true,
    stories: { live: liveNG + liveAF + liveWD, bySection: { NG: liveNG, AFRICA: liveAF, WORLD: liveWD }, drafts, archived, publishedThisWeek: week },
    views: { total: totalViews, top },
    community: { members, comments, votes, reactions, recentMembers },
    generatedAt: new Date().toISOString(),
  });
}
