import webpush from 'web-push';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { SITE_URL } from '@/lib/site';

/**
 * Web push (no outside service). VAPID keys are created once by the server and kept in
 * public.app_secrets, which only the server can read. Readers pick sections (NG / AFRICA / WORLD)
 * and get at most MAX_PER_DAY alerts a day.
 */
export const MAX_PER_DAY = 3;
export const TOPICS = ['NG', 'AFRICA', 'WORLD'] as const;

let cached: { publicKey: string; privateKey: string } | null = null;

export async function vapidKeys() {
  if (cached) return cached;
  const { data } = await supabaseAdmin.from('app_secrets').select('key, value').in('key', ['vapid_public', 'vapid_private']);
  const pub = data?.find((r) => r.key === 'vapid_public')?.value;
  const priv = data?.find((r) => r.key === 'vapid_private')?.value;
  if (pub && priv) return (cached = { publicKey: pub, privateKey: priv });
  const keys = webpush.generateVAPIDKeys();
  // ignoreDuplicates: if two requests race, the first saved pair wins; re-read it.
  await supabaseAdmin.from('app_secrets').upsert(
    [
      { key: 'vapid_public', value: keys.publicKey },
      { key: 'vapid_private', value: keys.privateKey },
    ],
    { onConflict: 'key', ignoreDuplicates: true }
  );
  cached = null;
  const { data: again } = await supabaseAdmin.from('app_secrets').select('key, value').in('key', ['vapid_public', 'vapid_private']);
  cached = {
    publicKey: again?.find((r) => r.key === 'vapid_public')?.value || keys.publicKey,
    privateKey: again?.find((r) => r.key === 'vapid_private')?.value || keys.privateKey,
  };
  return cached;
}

export interface PushStory {
  title: string;
  body: string;
  url: string; // path, e.g. /nigeria/slug
  section: string; // NG | AFRICA | WORLD
  image?: string | null;
}

/** Send one story to everyone who follows its section and has alerts left today. Returns how many were sent. */
export async function sendStoryPush(story: PushStory): Promise<number> {
  const { publicKey, privateKey } = await vapidKeys();
  webpush.setVapidDetails('mailto:contact@voxpolis.app', publicKey, privateKey);
  const today = new Date().toISOString().slice(0, 10);

  const { data: subs } = await supabaseAdmin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth, sent_day, sent_count')
    .contains('topics', [story.section])
    .limit(20000);
  const eligible = (subs || []).filter((s) => s.sent_day !== today || s.sent_count < MAX_PER_DAY);

  const payload = JSON.stringify({
    title: story.title,
    body: story.body,
    url: `${SITE_URL}${story.url}`,
    icon: `${SITE_URL}/apple-touch-icon.png`,
    badge: `${SITE_URL}/apple-touch-icon.png`,
    image: story.image || undefined,
  });

  let sent = 0;
  const gone: string[] = [];
  const delivered: { id: string; count: number }[] = [];
  for (let i = 0; i < eligible.length; i += 50) {
    const batch = eligible.slice(i, i + 50);
    const results = await Promise.allSettled(
      batch.map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 6 * 3600, urgency: 'high' }))
    );
    results.forEach((r, j) => {
      const s = batch[j];
      if (r.status === 'fulfilled') {
        sent++;
        delivered.push({ id: s.id, count: s.sent_day === today ? s.sent_count + 1 : 1 });
      } else {
        const code = (r.reason as any)?.statusCode;
        if (code === 404 || code === 410) gone.push(s.id); // reader turned alerts off or browser dropped it
      }
    });
  }
  if (gone.length) await supabaseAdmin.from('push_subscriptions').delete().in('id', gone);
  // Count today's alerts per reader (small updates, grouped by new count).
  for (const n of [1, 2, 3]) {
    const ids = delivered.filter((d) => d.count === n).map((d) => d.id);
    if (ids.length) await supabaseAdmin.from('push_subscriptions').update({ sent_day: today, sent_count: n }).in('id', ids);
  }
  return sent;
}
