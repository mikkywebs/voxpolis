import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

const clean = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const https = (v: unknown) => {
  const u = clean(v, 500);
  return /^https?:\/\//.test(u) ? u : null;
};

/** GET → every country with its elections (for status) and polls. */
export async function GET(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const [c, e, p] = await Promise.all([
    supabaseAdmin.from('election_countries').select('*').order('name'),
    supabaseAdmin.from('elections').select('id, country_slug, election_type, election_date, date_note, published, priority'),
    supabaseAdmin.from('election_polls').select('*').order('fieldwork_end', { ascending: false }),
  ]);
  return NextResponse.json({ countries: c.data || [], elections: e.data || [], polls: p.data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const b = await req.json().catch(() => ({}));
  const slug = clean(b.slug || b.country_slug, 60);
  if (!slug) return NextResponse.json({ error: 'Missing country' }, { status: 400 });

  if (b.action === 'save_country') {
    const docs = (Array.isArray(b.documents) ? b.documents : [])
      .map((d: any) => ({ label: clean(d?.label, 120), url: https(d?.url) }))
      .filter((d: any) => d.label && d.url)
      .slice(0, 12);
    const patch = {
      full_page: b.full_page === true,
      intro: clean(b.intro, 900) || null,
      commission_name: clean(b.commission_name, 120) || null,
      commission_url: https(b.commission_url),
      documents: docs,
      keywords: String(b.keywords || '')
        .split(',')
        .map((k) => clean(k, 40))
        .filter(Boolean)
        .slice(0, 10),
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabaseAdmin.from('election_countries').update(patch).eq('slug', slug);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    revalidatePath(`/elections/${slug}`);
    revalidatePath('/elections');
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'save_poll') {
    const results = (Array.isArray(b.results) ? b.results : [])
      .map((r: any) => ({ name: clean(r?.name, 60), pct: Math.round(Number(r?.pct) * 10) / 10 }))
      .filter((r: any) => r.name && Number.isFinite(r.pct) && r.pct >= 0 && r.pct <= 100);
    const row = {
      country_slug: slug,
      pollster: clean(b.pollster, 100),
      fieldwork_end: clean(b.fieldwork_end, 10),
      sample: Number(b.sample) > 0 ? Math.round(Number(b.sample)) : null,
      method: clean(b.method, 120) || null,
      results,
      source_url: https(b.source_url),
      published: b.published === true,
    };
    if (!row.pollster || !/^\d{4}-\d{2}-\d{2}$/.test(row.fieldwork_end)) return NextResponse.json({ error: 'Pollster and fieldwork end date are required.' }, { status: 400 });
    if (!results.length) return NextResponse.json({ error: 'Add at least one result (name and %).' }, { status: 400 });
    if (row.published && (!row.sample || !row.method || !row.source_url))
      return NextResponse.json({ error: 'To show a poll on the site, add its sample size, method and a link to the pollster’s release.' }, { status: 400 });
    const id = clean(b.id, 60);
    const q = id ? supabaseAdmin.from('election_polls').update(row).eq('id', id) : supabaseAdmin.from('election_polls').insert(row);
    const { error } = await q;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    revalidatePath(`/elections/${slug}`);
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'delete_poll') {
    await supabaseAdmin.from('election_polls').delete().eq('id', clean(b.id, 60)).eq('country_slug', slug);
    revalidatePath(`/elections/${slug}`);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
