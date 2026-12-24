import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { analyticsStore } from '@/lib/analytics-tracker';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const articleId = searchParams.get('articleId') || searchParams.get('slug');
    if (!articleId) {
      return NextResponse.json({ views: 0 });
    }

    let views = analyticsStore.getViewsForArticle(articleId);

    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(articleId);
      const query = supabaseAdmin.from('articles').select('views_count');
      const { data } = isUuid
        ? await query.eq('id', articleId).maybeSingle()
        : await query.eq('slug', articleId).maybeSingle();

      if (data?.views_count) {
        views = Math.max(views, data.views_count);
      }
    } catch {}

    return NextResponse.json({ views });
  } catch {
    return NextResponse.json({ views: 0 });
  }
}

/** Reader milestones that get a thank-you on screen. */
const MILESTONES = [50, 100, 200, 300, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse/i;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { articleId, slug, title, countryCode, isMember } = body;
    const key = articleId || slug;

    if (!key) {
      return NextResponse.json({ success: false, error: 'articleId or slug required' }, { status: 400 });
    }
    if (BOT.test(req.headers.get('user-agent') || '')) return NextResponse.json({ success: true, views: null });

    // Live dashboard numbers (per server instance)
    analyticsStore.recordView({
      articleId: key,
      slug: slug || key,
      title: title || 'Political Brief',
      countryCode: countryCode || 'NG',
      isMember: !!isMember,
      skipDatabase: true,
    });

    // The real count: one step in the database, and we wait for it so the reader gets the true number.
    let views: number | null = null;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(articleId || '')) {
      const { data } = await supabaseAdmin.rpc('increment_article_views', { p_id: articleId });
      if (typeof data === 'number') views = data;
    }
    return NextResponse.json({ success: true, views, milestone: views !== null && MILESTONES.includes(views) ? views : null });
  } catch {
    return NextResponse.json({ success: true, views: null });
  }
}
