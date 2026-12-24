import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { verifyAdmin } from '@/lib/admin/auth';
import { freshClient, RESULTS_TAG } from '@/lib/supabase/fresh';
import { loadRace, summarize } from '@/lib/election-results';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

const db = () => freshClient();
const clean = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v: unknown): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Math.round(Number(String(v).replace(/[,\s]/g, '')));
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);

async function log(raceId: string, adminId: string | undefined, note: string) {
  await db().from('election_result_log').insert({ race_id: raceId, admin_id: adminId || null, note: note.slice(0, 500) });
}

async function touch(raceId: string) {
  const { data } = await db().from('election_races').update({ updated_at: new Date().toISOString() }).eq('id', raceId).select('slug').single();
  revalidateTag(RESULTS_TAG);
  revalidatePath('/elections');
  if (data?.slug) revalidatePath(`/elections/${data.slug}`);
}

/** GET            → all races with their election (for the list)
 *  GET ?race=<id> → one race: settings, contenders, areas, votes, summary, recent changes */
export async function GET(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const id = req.nextUrl.searchParams.get('race');
  if (!id) {
    const [{ data: races }, { data: elections }] = await Promise.all([
      db().from('election_races').select('*').order('sort'),
      db().from('elections').select('id, country, election_type, election_date, section').order('election_date', { ascending: true, nullsFirst: false }),
    ]);
    return NextResponse.json({ races: races || [], elections: elections || [] });
  }
  const r = await loadRace({ id }, { includeUnpublished: true });
  if (!r) return NextResponse.json({ error: 'Race not found' }, { status: 404 });
  const { data: changes } = await db().from('election_result_log').select('at, note').eq('race_id', id).order('at', { ascending: false }).limit(30);
  return NextResponse.json({ ...r, summary: summarize(r.race, r.contenders, r.areas, r.votes), changes: changes || [] });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const adminId = auth.user?.id;
  const b = await req.json().catch(() => ({}));
  const raceId = clean(b.race_id, 60);

  // ---- Create a race for an election in the calendar ----
  if (b.action === 'race_create') {
    const name = clean(b.name, 120);
    const electionId = clean(b.election_id, 60);
    const mode = b.mode === 'seats' ? 'seats' : 'votes';
    if (!name || !electionId) return NextResponse.json({ error: 'Choose the election and give the race a name.' }, { status: 400 });
    const row = {
      election_id: electionId,
      name,
      slug: slugify(clean(b.slug, 80) || name),
      mode,
      area_label: clean(b.area_label, 30) || (mode === 'seats' ? 'Seats' : 'States'),
      total_seats: mode === 'seats' ? int(b.total_seats) : null,
      source_name: clean(b.source_name, 80) || null,
      source_url: /^https?:\/\//.test(clean(b.source_url, 500)) ? clean(b.source_url, 500) : null,
    };
    const { data, error } = await db().from('election_races').insert(row).select('*').single();
    if (error) return NextResponse.json({ error: /duplicate/.test(error.message) ? 'That web address is taken. Change the name.' : error.message }, { status: 400 });
    const areas = String(b.areas || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 400);
    if (mode === 'votes' && areas.length) {
      await db()
        .from('election_areas')
        .insert(areas.map((n, i) => ({ race_id: data.id, code: slugify(n).slice(0, 20) || `A${i + 1}`, name: n.slice(0, 80) })));
      await db().from('election_races').update({ total_areas: areas.length }).eq('id', data.id);
    }
    await log(data.id, adminId, `Race created: ${name}`);
    return NextResponse.json({ ok: true, race: data });
  }

  if (!raceId) return NextResponse.json({ error: 'Missing race' }, { status: 400 });

  // ---- Race settings: status, publish, source, note ----
  if (b.action === 'race') {
    const patch: Record<string, any> = { updated_at: new Date().toISOString() };
    if (typeof b.name === 'string' && clean(b.name, 120)) patch.name = clean(b.name, 120);
    if (['none', 'counting', 'final'].includes(b.status)) patch.status = b.status;
    if (typeof b.published === 'boolean') patch.published = b.published;
    if (typeof b.show_quarter_rule === 'boolean') patch.show_quarter_rule = b.show_quarter_rule;
    if ('final_note' in b) patch.final_note = clean(b.final_note, 400) || null;
    if ('source_name' in b) patch.source_name = clean(b.source_name, 80) || null;
    if ('source_url' in b) patch.source_url = /^https?:\/\//.test(clean(b.source_url, 500)) ? clean(b.source_url, 500) : null;
    if ('total_seats' in b) patch.total_seats = int(b.total_seats);
    if (patch.status === 'final' && !patch.final_note) {
      const { data: cur } = await db().from('election_races').select('final_note').eq('id', raceId).single();
      if (!cur?.final_note) return NextResponse.json({ error: 'Before marking the result final, add the official declaration line (who INEC declared, and when).' }, { status: 400 });
    }
    const { error } = await db().from('election_races').update(patch).eq('id', raceId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await log(raceId, adminId, `Settings: ${Object.keys(patch).filter((k) => k !== 'updated_at').map((k) => `${k}=${String(patch[k]).slice(0, 60)}`).join(', ')}`);
    await touch(raceId);
    return NextResponse.json({ ok: true });
  }

  // ---- Candidates / parties ----
  if (b.action === 'contender_save') {
    const c = b.contender || {};
    const name = clean(c.name, 100);
    if (!name) return NextResponse.json({ error: 'Name is required.' }, { status: 400 });
    const row = {
      race_id: raceId,
      name,
      party: clean(c.party, 100) || null,
      party_short: clean(c.party_short, 12) || null,
      color: /^#[0-9a-f]{6}$/i.test(clean(c.color, 7)) ? clean(c.color, 7) : null,
      photo_url: /^https:\/\//.test(clean(c.photo_url, 500)) ? clean(c.photo_url, 500) : null,
      sort: int(c.sort) ?? 0,
    };
    const q = c.id ? db().from('election_contenders').update(row).eq('id', c.id).eq('race_id', raceId) : db().from('election_contenders').insert(row);
    const { error } = await q;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await log(raceId, adminId, `${c.id ? 'Edited' : 'Added'} ${name}${row.party_short ? ` (${row.party_short})` : ''}`);
    await touch(raceId);
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'contender_delete') {
    const { data: c } = await db().from('election_contenders').select('name').eq('id', b.id).eq('race_id', raceId).single();
    await db().from('election_contenders').delete().eq('id', b.id).eq('race_id', raceId);
    await log(raceId, adminId, `Removed ${c?.name || 'a contender'}`);
    await touch(raceId);
    return NextResponse.json({ ok: true });
  }

  // ---- One state / area: votes per candidate, registered, accredited, declared ----
  if (b.action === 'area_save') {
    const code = clean(b.code, 20);
    const { data: area } = await db().from('election_areas').select('name, declared').eq('race_id', raceId).eq('code', code).single();
    if (!area) return NextResponse.json({ error: 'Unknown area' }, { status: 400 });
    const votes: Record<string, unknown> = b.votes || {};
    const rows = Object.entries(votes)
      .map(([contender_id, v]) => ({ race_id: raceId, area_code: code, contender_id, votes: int(v) ?? 0 }))
      .filter((r) => /^[0-9a-f-]{36}$/.test(r.contender_id));
    const declared = b.declared === true;
    const total = rows.reduce((s, r) => s + r.votes, 0);
    const accredited = int(b.accredited);
    const registered = int(b.registered);
    if (declared && total === 0) return NextResponse.json({ error: `Enter the votes for ${area.name} before marking it declared.` }, { status: 400 });
    if (accredited !== null && registered !== null && accredited > registered)
      return NextResponse.json({ error: `${area.name}: accredited voters cannot be more than registered voters.` }, { status: 400 });
    const rejected = int(b.rejected);
    if (declared && accredited !== null && total + (rejected || 0) > accredited)
      return NextResponse.json({ error: `${area.name}: total votes (${total.toLocaleString()}) plus rejected votes are more than accredited voters. Check the figures.` }, { status: 400 });
    if (rows.length) {
      const { error } = await db().from('election_area_votes').upsert(rows, { onConflict: 'race_id,area_code,contender_id' });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const now = new Date().toISOString();
    await db()
      .from('election_areas')
      .update({ registered, accredited, rejected, declared, declared_at: declared ? (area.declared ? undefined : now) : null, note: clean(b.note, 200) || null, updated_at: now })
      .eq('race_id', raceId)
      .eq('code', code);
    await log(raceId, adminId, `${area.name}: ${declared ? (area.declared ? 'corrected' : 'declared') : 'saved (not declared)'}, ${total.toLocaleString()} valid votes`);
    await touch(raceId);
    return NextResponse.json({ ok: true });
  }

  // ---- Seats by party ----
  if (b.action === 'seats_save') {
    const seats: Record<string, unknown> = b.seats || {};
    const { data: race } = await db().from('election_races').select('total_seats').eq('id', raceId).single();
    const sum = Object.values(seats).reduce((s: number, v) => s + (int(v) ?? 0), 0);
    if (race?.total_seats && sum > race.total_seats) return NextResponse.json({ error: `That adds up to ${sum} seats, but there are only ${race.total_seats}.` }, { status: 400 });
    for (const [id, v] of Object.entries(seats)) {
      if (!/^[0-9a-f-]{36}$/.test(id)) continue;
      await db().from('election_contenders').update({ seats: int(v) ?? 0 }).eq('id', id).eq('race_id', raceId);
    }
    await log(raceId, adminId, `Seats updated: ${sum} declared`);
    await touch(raceId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
