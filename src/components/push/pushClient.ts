'use client';

export type Topic = 'NG' | 'AFRICA' | 'WORLD';
export const TOPIC_NAMES: Record<Topic, string> = { NG: 'Nigerian politics', AFRICA: 'African politics', WORLD: 'World politics' };

export function pushSupported() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** iPhone/iPad only allow web alerts once the site is added to the Home Screen. */
export function iosNeedsHomeScreen() {
  if (typeof window === 'undefined') return false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = (window.navigator as any).standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  return ios && !standalone;
}

function keyBytes(base64: string) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  return navigator.serviceWorker.register('/sw.js');
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration('/sw.js');
  return reg ? reg.pushManager.getSubscription() : null;
}

export function savedTopics(): Topic[] {
  try {
    const t = JSON.parse(localStorage.getItem('voxpolis_alert_topics') || '[]');
    return Array.isArray(t) ? t : [];
  } catch {
    return [];
  }
}

/** Ask permission (if needed), subscribe and save the chosen sections. */
export async function turnOnAlerts(topics: Topic[]): Promise<{ ok: boolean; error?: string }> {
  if (!pushSupported()) return { ok: false, error: 'This browser does not support news alerts.' };
  if (iosNeedsHomeScreen()) return { ok: false, error: 'On iPhone, first add Voxpolis to your Home Screen (Share → Add to Home Screen), then open it from there.' };
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, error: 'Alerts are blocked. You can allow them in your browser settings for voxpolis.app.' };
  try {
    const reg = await registration();
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const r = await fetch('/api/push/key');
      const { publicKey } = await r.json();
      if (!publicKey) return { ok: false, error: 'Alerts are unavailable right now. Try again later.' };
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
    }
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON(), topics }),
    });
    if (!res.ok) return { ok: false, error: 'Could not save your alert settings. Try again.' };
    try {
      localStorage.setItem('voxpolis_alert_topics', JSON.stringify(topics));
    } catch {}
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not turn on alerts. Try again.' };
  }
}

export async function turnOffAlerts() {
  const sub = await currentSubscription();
  if (sub) {
    await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  try {
    localStorage.removeItem('voxpolis_alert_topics');
  } catch {}
}
