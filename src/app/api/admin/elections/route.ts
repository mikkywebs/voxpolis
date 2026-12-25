import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

const clean = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function GET(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { data, error } = await supabaseAdmin.from('elections').select('*').order('election_date', { ascending: true, nullsFirst: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ elections: data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const b = await req.json().catch(() => ({}));

  if (b.action === 'publish') {
    const id = clean(b.id, 60);
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    await supabaseAdmin.from('elections').update({ published: b.published === true, updated_at: new Date().toISOString() }).eq('id', id);
    revalidatePath('/elections');
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'delete') {
    const id = clean(b.id, 60);
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    await supabaseAdmin.from('elections').delete().eq('id', id);
    revalidatePath('/elections');
    return NextResponse.json({ ok: true });
  }

  const country = clean(b.country, 80);
  const type = clean(b.election_type, 120);
  if (!country || !type) return NextResponse.json({ error: 'Country and election type are required.' }, { status: 400 });
  const date = clean(b.election_date, 10);
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: 'Date must be a full date.' }, { status: 400 });
  const url = clean(b.source_url, 500);
  if (url && !/^https?:\/\//.test(url)) return NextResponse.json({ error: 'The source link must start with https://' }, { status: 400 });

  const row = {
    country,
    section: ['NG', 'AFRICA', 'WORLD'].includes(b.section) ? b.section : 'AFRICA',
    election_type: type,
    election_date: date || null,
    date_note: clean(b.date_note, 60) || null,
    status: ['upcoming', 'held', 'postponed'].includes(b.status) ? b.status : 'upcoming',
    stakes: clean(b.stakes, 600) || null,
    result: clean(b.result, 600) || null,
    keywords: (Array.isArray(b.keywords) ? b.keywords : String(b.keywords || '').split(','))
      .map((k: unknown) => clean(k, 40))
      .filter(Boolean)
      .slice(0, 8),
    source_name: clean(b.source_name, 80) || null,
    source_url: url || null,
    date_status: ['confirmed', 'provisional', 'awaiting'].includes(b.date_status) ? b.date_status : 'confirmed',
    region: ['africa', 'europe', 'asia', 'americas', 'oceania'].includes(b.region) ? b.region : null,
    priority: [1, 2, 3].includes(Number(b.priority)) ? Number(b.priority) : 2,
    country_slug: clean(b.country_slug, 60).toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-+|-+$/g, '') || null,
    updated_at: new Date().toISOString(),
  };
  if (row.date_status === 'confirmed' && !row.election_date)
    return NextResponse.json({ error: 'A confirmed election needs its date. Without a date, choose Provisional or Awaiting date.' }, { status: 400 });

  const id = clean(b.id, 60);
  const q = id ? supabaseAdmin.from('elections').update(row).eq('id', id).select().single() : supabaseAdmin.from('elections').insert(row).select().single();
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // A new country gets a country-page record (switched off until the editor turns it on)
  if (row.country_slug) {
    await supabaseAdmin
      .from('election_countries')
      .upsert(
        { slug: row.country_slug, name: country, region: row.region || 'africa', section: row.section, keywords: row.keywords },
        { onConflict: 'slug', ignoreDuplicates: true }
      );
  }
  revalidatePath('/elections');
  if (row.country_slug) revalidatePath(`/elections/${row.country_slug}`);
  return NextResponse.json({ election: data });
}
