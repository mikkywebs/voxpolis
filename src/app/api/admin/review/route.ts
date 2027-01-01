import { storySlug, tidySlug } from '@/lib/paths';
import { sendStoryPush } from '@/lib/push';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { STORIES_TAG } from '@/lib/supabase/public-read';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin/auth';
import { getCountryByCode, getCountrySlug, isCoveredCountry } from '@/config/countries';
import { notifyIndexNow } from '@/lib/indexnow';
import { fillSeo } from '@/lib/editorial/seo-fill';
import { articlePath, isValidSlug, toSlug } from '@/lib/paths';
import { verifyArticle } from '@/lib/editorial/verify';
import { autoFixStory } from '@/lib/editorial/autofix';
import { findPhotoOptions } from '@/lib/editorial/photos';
import { namesIn } from '@/lib/editorial/facts';
import { checkStory } from '@/lib/editorial/prepublish';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * Editor review queue.
 *   GET  /api/admin/review?status=pending|approved|rejected
 *   POST /api/admin/review { id, action: 'save'|'approve'|'reject'|'reopen'|'remove_photo', fields? }
 * Admin only (profiles.is_admin).
 */

const FIELDS =
  'id, slug, title, dek, snippet, key_points, content, analysis, ai_analysis, background, what_next, country_code, source_name, source_url, importance, original_image_url, image_credit, image_page_url, created_at, review_status, reviewed_by, reviewed_at, story_type, lead, sections, what_to_watch, sources, source_facts, meta_description, checked_items, new_reports_at, fidelity, origin, category, editorial_version, updated_at, seo_title, focus_keyword, image_alt, tags, image_license, is_featured, featured_at, secondary_keywords, pushed_at, push_sent';

export async function GET(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });

  // Source names used in earlier stories (domain → name), so the editor can fill them in. Your own stories win.
  if (req.nextUrl.searchParams.get('sources') === 'known') {
    const { data: rows } = await supabaseAdmin
      .from('articles')
      .select('sources, origin, updated_at')
      .not('sources', 'is', null)
      .order('updated_at', { ascending: false })
      .limit(1500);
    const learned: Record<string, string> = {};
    const fromEditor = new Set<string>();
    (rows || []).forEach((r: any) => {
      (Array.isArray(r.sources) ? r.sources : []).forEach((x: any) => {
        let d = '';
        try {
          d = new URL(String(x?.url || '')).hostname.toLowerCase().replace(/^www\.|^m\.|^amp\./, '');
        } catch {}
        const name = String(x?.name || '').trim();
        if (!d || !name || name.toLowerCase() === d) return;
        if (r.origin === 'editor' && !fromEditor.has(d)) {
          learned[d] = name;
          fromEditor.add(d);
        } else if (!learned[d]) learned[d] = name;
      });
    });
    return NextResponse.json({ learned });
  }

  // One story, for the full-page editor (/admin/write?id=...).
  const one = req.nextUrl.searchParams.get('id');
  if (one) {
    const { data: a, error: e1 } = await supabaseAdmin.from('articles').select(FIELDS).eq('id', one).maybeSingle();
    if (e1 || !a) return NextResponse.json({ error: 'Story not found' }, { status: 404 });
    const { data: poll } = await supabaseAdmin.from('polls').select('question').eq('article_id', one).maybeSingle();
    return NextResponse.json({ editor: auth.name, article: { ...a, poll_question: poll?.question || '', checks: checkStory(a as any) } });
  }

  const status = req.nextUrl.searchParams.get('status') || 'pending';
  const attention = status === 'approved' && req.nextUrl.searchParams.get('attention') === '1';
  const list = req.nextUrl.searchParams.get('list') === '1';
  const { data: rows, error } = await supabaseAdmin
    .from('articles')
    .select(FIELDS)
    .eq('review_status', status)
    .order(status === 'pending' ? 'importance' : 'reviewed_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(list ? 1000 : status === 'approved' ? 500 : 60);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Newsroom list: every story in the tab, but only what the list shows (searching needs them all, the editor needs the rest).
  if (list) {
    const { data: all } = await supabaseAdmin.from('articles').select('review_status');
    const tally = { pending: 0, approved: 0, archived: 0, rejected: 0 } as Record<string, number>;
    (all || []).forEach((r: any) => (tally[r.review_status] = (tally[r.review_status] || 0) + 1));
    return NextResponse.json({
      editor: auth.name,
      counts: tally,
      articles: (rows || []).map((a: any) => {
        const c = checkStory(a);
        return {
          id: a.id, slug: a.slug, title: a.title, dek: a.dek, country_code: a.country_code, original_image_url: a.original_image_url,
          created_at: a.created_at, reviewed_at: a.reviewed_at, review_status: a.review_status, origin: a.origin,
          focus_keyword: a.focus_keyword, tags: a.tags, image_credit: a.image_credit, is_featured: a.is_featured,
          checks: { level: c.level, items: c.items.filter((i) => i.level === 'stop'), confirmed: [] },
        };
      }),
    });
  }

  // Published stories that need attention: anything red or amber, worst first (see checkStory).
  const RANK = { stop: 0, check: 1, ready: 2 } as Record<string, number>;
  const checked = (rows || []).map((a: any) => ({ a, c: checkStory(a) }));
  const needs = checked.filter((x) => x.c.level !== 'ready');
  const attentionCount = status === 'approved' ? needs.length : undefined;
  const data = attention
    ? needs.sort((x, y) => RANK[x.c.level] - RANK[y.c.level] || y.c.items.length - x.c.items.length).map((x) => x.a)
    : (rows || []).slice(0, 60);

  const ids = (data || []).map((a: any) => a.id);
  const { data: polls } = ids.length
    ? await supabaseAdmin.from('polls').select('article_id, question').in('article_id', ids)
    : { data: [] as any[] };
  const pollMap = new Map((polls || []).map((p: any) => [p.article_id, p.question]));

  const { data: counts } = await supabaseAdmin.from('articles').select('review_status');
  const tally = { pending: 0, approved: 0, archived: 0, rejected: 0 } as Record<string, number>;
  (counts || []).forEach((r: any) => (tally[r.review_status] = (tally[r.review_status] || 0) + 1));

  return NextResponse.json({
    editor: auth.name,
    counts: tally,
    attentionCount,
    // source_facts go to the browser too, so the checker can run live while the editor types.
    articles: (data || []).map((a: any) => ({ ...a, poll_question: pollMap.get(a.id) || '', checks: checkStory(a) })),
  });
}

function clean(s: unknown, max: number): string | undefined {
  if (typeof s !== 'string') return undefined;
  return s.replace(/\r\n/g, '\n').trim().slice(0, max);
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => ({}));
  const id = String(body?.id || '');
  const action = String(body?.action || '');
  // "Fill SEO for me": suggest keywords, tags, SEO title, description, summary and At a glance from the story text.
  // Works before the story is saved (no id needed). Nothing is saved here; the editor reviews and saves.
  if (action === 'seo_fill') {
    try {
      const out = await fillSeo({
        title: String(body?.title || '').slice(0, 300),
        dek: String(body?.dek || '').slice(0, 400),
        body: String(body?.body || '').slice(0, 30000),
        section: String(body?.section || 'NG'),
        hasPhoto: !!body?.hasPhoto,
      });
      return NextResponse.json({ ok: true, seo: out });
    } catch (e: any) {
      const m = String(e?.message || e);
      return NextResponse.json(
        { error: /No AI provider/i.test(m) ? 'The AI helper is busy or has reached its free daily limit. Try again in a few minutes.' : m },
        { status: 400 }
      );
    }
  }

  // The editor's own story: create an empty draft, then write it in the normal editor (with all the checks).
  if (action === 'create') {
    const country = getCountryByCode(String(body?.country_code || 'NG').toUpperCase());
    const title = clean(body?.title, 160) || '';
    if (title.length < 20) return NextResponse.json({ error: 'Write a working headline first (at least 20 characters).' }, { status: 400 });
    let slug = storySlug(title) || 'voxpolis-story';
    for (let i = 2; i < 50; i++) {
      const { data: taken } = await supabaseAdmin.from('articles').select('id').or(`slug.eq.${slug},previous_slug.eq.${slug}`).limit(1);
      if (!taken?.length) break;
      slug = `${storySlug(title, '', 7)}-${i}`;
    }
    const now = new Date().toISOString();
    const { data, error } = await supabaseAdmin
      .from('articles')
      .insert({
        slug,
        title,
        snippet: '',
        dek: '',
        content: '',
        ai_analysis: '',
        lead: '',
        sections: [],
        key_points: [],
        sources: [],
        country_code: country.code,
        language: 'en',
        category: body?.category === 'opinion' ? 'opinion' : 'politics',
        source_name: 'Voxpolis',
        source_url: '',
        image_mode: 'breaking_logo',
        review_status: 'pending',
        origin: 'editor',
        editorial_version: 3,
        status: 'published',
        created_at: now,
        updated_at: now,
      })
      .select('id, slug')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id: data.id, slug: data.slug });
  }

  if (!id || !['save', 'approve', 'reject', 'archive', 'reopen', 'remove_photo', 'confirm', 'unconfirm', 'verify', 'autofix', 'photos'].includes(action)) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }

  const { data: current } = await supabaseAdmin.from('articles').select('id, slug, country_code, review_status, checked_items, origin').eq('id', id).maybeSingle();
  if (!current) return NextResponse.json({ error: 'Story not found' }, { status: 404 });

  // "Find a free photo": licensed Wikimedia options for the people/places in the story. Nothing is changed here.
  if (action === 'photos') {
    const { data: art } = await supabaseAdmin.from('articles').select('actors, title, country_code').eq('id', id).maybeSingle();
    const typed = clean(body?.query, 80);
    const country = getCountryByCode(art?.country_code || current.country_code);
    // Suggestions the editor can tap: people/bodies named in the story and in the headline.
    const fromTitle = namesIn(art?.title || '').filter((n) => n.split(' ').length <= 4);
    const suggestions = Array.from(new Set([...(((art?.actors as string[]) || []).slice(0, 4)), ...fromTitle].map((x) => x.trim()).filter((x) => x.length > 2))).slice(0, 6);
    const subjects = typed ? [typed] : suggestions.slice(0, 3);
    if (!subjects.length) return NextResponse.json({ ok: true, photos: [], subjects: [], suggestions });
    // Typed searches are free-form ("Iran flag", "Lagos protest"); automatic ones use the strict name rules.
    const photos = await findPhotoOptions(subjects, 8, 9000, country.code === 'NG' ? 'Nigeria' : undefined, !!typed);
    return NextResponse.json({ ok: true, photos, subjects, suggestions });
  }

  // "Fix it for me": correct the listed problems from the original reports (not saved here; the editor saves).
  if (action === 'autofix') {
    const problems = (Array.isArray(body?.problems) ? body.problems : [])
      .map((p: any) => ({ key: typeof p?.key === 'string' ? p.key : undefined, field: String(p?.field || ''), text: String(p?.text || '').slice(0, 600) }))
      .filter((p: any) => p.text)
      .slice(0, 25);
    if (!problems.length || !body?.story) return NextResponse.json({ error: 'Nothing to fix' }, { status: 400 });
    const { data: art } = await supabaseAdmin.from('articles').select('id, sources, source_url, source_name, checked_items').eq('id', id).maybeSingle();
    if (!art) return NextResponse.json({ error: 'Story not found' }, { status: 404 });
    try {
      const result = await autoFixStory(art, body.story, problems);
      // Problems the reports show are correct are marked as checked.
      if (result.verified.length) {
        const checked_items = Array.from(new Set([...(art.checked_items || []), ...result.verified.map((v) => v.key)])).slice(-200);
        await supabaseAdmin.from('articles').update({ checked_items }).eq('id', id);
        (result as any).checked_items = checked_items;
      }
      return NextResponse.json({ ok: true, ...result });
    } catch (e: any) {
      return NextResponse.json({ error: `Could not fix it automatically: ${e?.message || e}` }, { status: 500 });
    }
  }

  // Run the AI accuracy check now (takes 10-30 seconds).
  if (action === 'verify') {
    try {
      const fidelity = await verifyArticle(id);
      return NextResponse.json({ ok: true, fidelity });
    } catch (e: any) {
      return NextResponse.json({ error: `Accuracy check failed: ${e?.message || e}` }, { status: 500 });
    }
  }

  // "It's correct" on an amber check (and undo). Saved straight away, without touching other edits.
  if (action === 'confirm' || action === 'unconfirm') {
    const key = String(body?.key || '').slice(0, 300);
    if (!key) return NextResponse.json({ error: 'Bad request' }, { status: 400 });
    const list = new Set<string>(current.checked_items || []);
    if (action === 'confirm') list.add(key);
    else list.delete(key);
    const checked_items = Array.from(list).slice(-200);
    const { error } = await supabaseAdmin.from('articles').update({ checked_items }).eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, checked_items });
  }

  const update: Record<string, any> = { updated_at: new Date().toISOString() };
  // A change to a story that is already live: readers see "Updated <date>" (first publishing does not count).
  if ((action === 'save' || action === 'approve') && current.review_status === 'approved') update.edited_at = update.updated_at;
  const f = body?.fields || {};
  let pushedTo: number | null = null;

  if (action === 'save' || action === 'approve') {
    const title = clean(f.title, 160);
    const dek = clean(f.dek, 400);
    const content = clean(f.content, 100000);
    const analysis = clean(f.analysis, 8000);
    if (title !== undefined) {
      if (title.length < 20) return NextResponse.json({ error: 'Headline is too short.' }, { status: 400 });
      update.title = title;
    }
    if (dek !== undefined) {
      update.dek = dek;
      update.snippet = dek;
    }
    if (content !== undefined) {
      if (content.split(/\s+/).length < 120) return NextResponse.json({ error: 'Story text is too short.' }, { status: 400 });
      update.content = content;
    }
    if (analysis !== undefined) {
      update.analysis = analysis;
      update.ai_analysis = analysis;
    }
    // Web address: editable while it's a draft; locked once published (changing live addresses hurts ranking).
    if (typeof f.slug === 'string' && f.slug.trim() && f.slug.trim() !== current.slug) {
      const slug = tidySlug(f.slug.trim());
      if (current.review_status === 'approved') return NextResponse.json({ error: 'The web address of a published story cannot be changed.' }, { status: 400 });
      if (!isValidSlug(slug)) return NextResponse.json({ error: 'Web address: use 8-80 lowercase letters, numbers and hyphens only.' }, { status: 400 });
      const { data: taken } = await supabaseAdmin.from('articles').select('id').or(`slug.eq.${slug},previous_slug.eq.${slug}`).neq('id', id).limit(1);
      if (taken && taken.length) return NextResponse.json({ error: 'That web address is already used by another story.' }, { status: 400 });
      update.slug = slug;
    }
    // Flexible structure (v3): opening paragraphs, story-specific sections, what to watch.
    // Generous limits, and never cut silently: if a story is ever too long, say so instead of dropping text.
    const LIMITS = { lead: 20000, sections: 40, paragraphs: 80, watch: 4000 };
    if (typeof f.lead === 'string') {
      if (f.lead.trim().length > LIMITS.lead) return NextResponse.json({ error: `The opening part is too long (over ${LIMITS.lead.toLocaleString()} characters). Move some of it under a subheading.` }, { status: 400 });
      update.lead = clean(f.lead, LIMITS.lead);
    }
    if (Array.isArray(f.sections)) {
      const KINDS = ['report', 'response', 'context', 'analysis', 'reaction', 'numbers'];
      const sections = f.sections
        .map((x: any) => ({
          heading: clean(x?.heading, 200) || '',
          kind: KINDS.includes(x?.kind) ? x.kind : 'report',
          paragraphs: (typeof x?.text === 'string' ? x.text : Array.isArray(x?.paragraphs) ? x.paragraphs.join('\n\n') : '')
            .split(/\n\s*\n/)
            .map((p: string) => p.trim())
            .filter(Boolean),
        }))
        .filter((x: any) => x.paragraphs.length > 0);
      if (sections.length > LIMITS.sections) return NextResponse.json({ error: `Too many subheadings (${sections.length}). The limit is ${LIMITS.sections}.` }, { status: 400 });
      if (sections.some((x: any) => x.paragraphs.length > LIMITS.paragraphs)) return NextResponse.json({ error: `One section has more than ${LIMITS.paragraphs} paragraphs. Split it with another subheading.` }, { status: 400 });
      if (sections.some((x: any) => !x.heading)) return NextResponse.json({ error: 'Every section needs a subheading.' }, { status: 400 });
      update.sections = sections;
      // Keep the plain-text copies in step (search, older pages, checks).
      const leadText = typeof f.lead === 'string' ? f.lead : '';
      update.content = [leadText, ...sections.filter((x: any) => x.kind !== 'analysis').flatMap((x: any) => x.paragraphs)].filter(Boolean).join('\n\n');
      update.analysis = sections.filter((x: any) => x.kind === 'analysis').flatMap((x: any) => x.paragraphs).join('\n\n');
      update.ai_analysis = update.analysis;
    }
    if (typeof f.what_to_watch === 'string') {
      if (f.what_to_watch.trim().length > LIMITS.watch) return NextResponse.json({ error: `"What to watch" is too long (over ${LIMITS.watch.toLocaleString()} characters).` }, { status: 400 });
      update.what_to_watch = clean(f.what_to_watch, LIMITS.watch) || null;
      update.what_next = update.what_to_watch;
    }
    const bg = clean(f.background, 2000);
    if (bg !== undefined) update.background = bg;
    const next = clean(f.what_next, 2000);
    if (next !== undefined) update.what_next = next;
    if (Array.isArray(f.key_points)) {
      update.key_points = f.key_points.map((k: unknown) => clean(k, 300)).filter(Boolean).slice(0, 6);
    }

    // Featured image chosen by the editor: an upload to our own storage, a Wikimedia photo, or none.
    if (typeof f.original_image_url === 'string') {
      const url = f.original_image_url.trim();
      const ours = /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/article-images\//.test(url);
      const commons = /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url);
      if (!url) {
        Object.assign(update, { original_image_url: null, image_credit: null, image_license: null, image_page_url: null, image_mode: 'breaking_logo' });
      } else if (ours || commons) {
        update.original_image_url = url;
        update.image_mode = 'original';
        if (ours) {
          update.image_license = null;
          update.image_page_url = null;
        } else {
          if (typeof f.image_license === 'string') update.image_license = f.image_license.slice(0, 60) || null;
          if (typeof f.image_page_url === 'string' && /^https:\/\/commons\.wikimedia\.org\//.test(f.image_page_url)) update.image_page_url = f.image_page_url;
        }
      } else {
        return NextResponse.json({ error: 'Images must be uploaded here (or come from Wikimedia Commons).' }, { status: 400 });
      }
    }
    // Sources: the reports, statements or documents the story is based on.
    if (Array.isArray(f.sources)) {
      const list = f.sources
        .map((x: any) => ({ name: clean(x?.name, 80) || '', url: String(x?.url || '').trim().slice(0, 500) }))
        .filter((x: any) => /^https?:\/\/[^\s]+\.[^\s]+/.test(x.url))
        .map((x: any) => ({ name: x.name || new URL(x.url).hostname.replace(/^www\./, ''), url: x.url }))
        .slice(0, 8);
      update.sources = list;
      // Your own stories keep source_url empty: several stories may cite the same statement or document.
      if (list[0] && current.origin !== 'editor') {
        update.source_url = list[0].url;
        update.source_name = list[0].name;
      }
    }
    // Country (e.g. move an international story from Nigeria to World). The old address redirects automatically.
    if (typeof f.country_code === 'string' && f.country_code && f.country_code.toUpperCase() !== current.country_code && isCoveredCountry(f.country_code)) {
      update.country_code = f.country_code.toUpperCase();
    }
    if (typeof f.meta_description === 'string') update.meta_description = clean(f.meta_description, 200) || null;
    if (typeof f.seo_title === 'string') update.seo_title = clean(f.seo_title, 120) || null;
    if (typeof f.focus_keyword === 'string') update.focus_keyword = clean(f.focus_keyword, 80) || null;
    if (Array.isArray(f.secondary_keywords)) {
      update.secondary_keywords = Array.from(new Set(f.secondary_keywords.map((k: unknown) => clean(k, 60)).filter(Boolean))).slice(0, 8);
    }
    if (typeof f.image_alt === 'string') update.image_alt = clean(f.image_alt, 200) || null;
    if (Array.isArray(f.tags)) {
      update.tags = Array.from(new Set(f.tags.map((t: unknown) => clean(t, 40)).filter(Boolean))).slice(0, 10);
    }
    if (f.category === 'opinion' || f.category === 'politics') update.category = f.category;
    if (typeof f.is_featured === 'boolean') {
      const { data: was } = await supabaseAdmin.from('articles').select('is_featured').eq('id', id).maybeSingle();
      update.is_featured = f.is_featured;
      if (f.is_featured && !was?.is_featured) update.featured_at = new Date().toISOString();
      if (!f.is_featured) update.featured_at = null;
    }
    if (typeof f.image_credit === 'string') update.image_credit = f.image_credit.trim().slice(0, 160) || null;

    if (typeof f.poll_question === 'string') {
      const q = f.poll_question.trim().slice(0, 240);
      const { data: poll } = await supabaseAdmin.from('polls').select('id').eq('article_id', id).maybeSingle();
      if (!q && poll) await supabaseAdmin.from('polls').delete().eq('id', poll.id);
      else if (q && poll) await supabaseAdmin.from('polls').update({ question: q }).eq('id', poll.id);
      else if (q) await supabaseAdmin.from('polls').insert({ article_id: id, question: q, agree_count: 0, disagree_count: 0 });
    }
  }

  if (action === 'reject') update.review_status = 'rejected';
  if (action === 'archive') update.review_status = 'archived';
  if (action === 'reopen') {
    update.review_status = 'pending';
    update.reviewed_at = null;
    update.reviewed_by = null;
  }
  if (action === 'remove_photo') {
    Object.assign(update, { original_image_url: null, image_credit: null, image_license: null, image_page_url: null, image_mode: 'breaking_logo' });
  }

  const { error } = await supabaseAdmin.from('articles').update(update).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Publish: edits are saved above; publish only if the saved story has no red items.
  if (action === 'approve') {
    const { data: saved } = await supabaseAdmin.from('articles').select(FIELDS).eq('id', id).maybeSingle();
    const result = saved ? checkStory(saved as any) : null;
    if (!result || result.level === 'stop') {
      const first = result?.items.find((i) => i.level === 'stop')?.text;
      return NextResponse.json({ error: `Your edits are saved, but the story was not published. Fix the red items first.${first ? ' ' + first : ''}` }, { status: 400 });
    }
    const { error: pubErr } = await supabaseAdmin
      .from('articles')
      .update({ review_status: 'approved', reviewed_at: new Date().toISOString(), reviewed_by: auth.name })
      .eq('id', id);
    if (pubErr) return NextResponse.json({ error: pubErr.message }, { status: 500 });

    // News alert: only when the editor ticked it, and only once per story.
    if (f.send_push === true && saved && !(saved as any).pushed_at) {
      try {
        const s: any = saved;
        const n = await sendStoryPush({
          title: s.title,
          body: String(s.dek || s.meta_description || s.snippet || '').slice(0, 140),
          url: articlePath({ slug: s.slug, country_code: s.country_code }),
          section: s.country_code,
          image: s.original_image_url,
        });
        await supabaseAdmin.from('articles').update({ pushed_at: new Date().toISOString(), push_sent: n }).eq('id', id);
        pushedTo = n;
      } catch (e) {
        console.error('push failed', e);
      }
    }
  }

  // Refresh the public pages that show this story.
  try {
    revalidateTag(STORIES_TAG); // clears cached story reads used by every public page
    revalidatePath(articlePath({ slug: update.slug || current.slug, country_code: current.country_code }));
    if (update.country_code) {
      revalidatePath(articlePath({ slug: update.slug || current.slug, country_code: update.country_code }));
      revalidatePath(`/${getCountrySlug(getCountryByCode(update.country_code))}`);
    }
    revalidatePath(`/${getCountrySlug(getCountryByCode(current.country_code))}`);
    revalidatePath('/');
    revalidatePath('/sitemap.xml');
  } catch {}

  // Tell Bing & co. straight away when a live story is published, changed or taken down.
  let indexnow: string | undefined;
  const wasLive = current.review_status === 'approved';
  if (action === 'approve' || (wasLive && ['save', 'reject', 'archive', 'reopen', 'remove_photo'].includes(action))) {
    const oldPath = articlePath({ slug: current.slug, country_code: current.country_code });
    const newPath = articlePath({ slug: update.slug || current.slug, country_code: update.country_code || current.country_code });
    indexnow = await notifyIndexNow([
      newPath,
      oldPath !== newPath ? oldPath : '',
      `/${getCountrySlug(getCountryByCode(update.country_code || current.country_code))}`,
      '/',
    ]);
  }

  return NextResponse.json({ ok: true, action, slug: current.slug, pushedTo, indexnow });
}
