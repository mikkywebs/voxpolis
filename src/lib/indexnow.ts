/**
 * IndexNow: tells Bing (and Yandex, Seznam, Naver and others that share it) the moment a story
 * is published, changed or taken down, instead of waiting for them to find it.
 * The key is public by design: it is served as /a457ae01dcfc8bcc80dd6e9cc48bf3f7.txt so search engines can confirm the site is ours.
 */
const KEY = 'a457ae01dcfc8bcc80dd6e9cc48bf3f7';
const HOST = 'www.voxpolis.app';
const SITE = `https://${HOST}`;

export async function notifyIndexNow(paths: string[]): Promise<string> {
  // Only from the live site, never from previews or local testing.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') return 'skipped (not production)';
  const urlList = Array.from(new Set(paths.filter(Boolean).map((p) => (p.startsWith('http') ? p : `${SITE}${p.startsWith('/') ? p : `/${p}`}`)))).slice(0, 100);
  if (!urlList.length) return 'nothing to send';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
    });
    // 200/202 = received. Anything else is logged; publishing never depends on it.
    return `HTTP ${res.status}`;
  } catch (e: any) {
    return `failed: ${e?.name === 'AbortError' ? 'timeout' : e?.message || e}`;
  } finally {
    clearTimeout(timer);
  }
}
