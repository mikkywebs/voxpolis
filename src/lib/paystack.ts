import crypto from 'crypto';

/**
 * Paystack checkout (ad bookings and the book store). The secret key lives only in Vercel (PAYSTACK_SECRET_KEY);
 * it is never sent to the browser. Amounts are always taken from the booking saved on the server.
 */
const API = 'https://api.paystack.co';

export function paystackReady() {
  return !!process.env.PAYSTACK_SECRET_KEY;
}

async function call(path: string, init?: RequestInit) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d?.status === false) throw new Error(d?.message || `Paystack error ${res.status}`);
  return d.data;
}

/** Starts a payment of `naira` and returns the Paystack page to send the customer to. */
export async function startPayment(opts: { email: string; naira: number; reference: string; callbackUrl: string; metadata?: Record<string, unknown> }) {
  const data = await call('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: opts.email,
      amount: Math.round(opts.naira * 100), // Paystack counts in kobo
      currency: 'NGN',
      reference: opts.reference,
      callback_url: opts.callbackUrl,
      metadata: opts.metadata,
    }),
  });
  return String(data.authorization_url);
}

/** Asks Paystack whether a payment went through. Returns the amount paid in naira, or null. */
export async function checkPayment(reference: string): Promise<{ paid: boolean; naira: number }> {
  const data = await call(`/transaction/verify/${encodeURIComponent(reference)}`);
  return { paid: data?.status === 'success', naira: Number(data?.amount || 0) / 100 };
}

/** Full check of a transaction: status, amount in kobo and currency, straight from Paystack. */
export async function verifyTransaction(reference: string): Promise<{ status: string; amountKobo: number; currency: string; id: number | null }> {
  const data = await call(`/transaction/verify/${encodeURIComponent(reference)}`);
  return { status: String(data?.status || ''), amountKobo: Number(data?.amount || 0), currency: String(data?.currency || ''), id: data?.id ? Number(data.id) : null };
}

/** True when a webhook really came from Paystack (signed with our secret key). */
export function webhookIsGenuine(rawBody: string, signature: string | null) {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key || !signature) return false;
  const expected = crypto.createHmac('sha512', key).update(rawBody).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}
