import { createHash, timingSafeEqual } from 'crypto';
import { PLAN_PRICES_USD, type PlanId } from '@lib/access-rules';

/**
 * PayFast integration for Mercedonius (server-only).
 *
 * Credentials come ONLY from environment variables — never from source.
 * If any required value is missing, getPayFastConfig() throws and checkout
 * is refused, rather than falling back to a key that could leak.
 *
 *   PAYFAST_SANDBOX=true  → PAYFAST_SANDBOX_MERCHANT_ID, PAYFAST_SANDBOX_MERCHANT_KEY,
 *                           PAYFAST_SANDBOX_SALT_PASSPHRASE (or PAYFAST_SANDBOX_PASSPHRASE)
 *   otherwise (live)      → PAYFAST_MERCHANT_ID, PAYFAST_MERCHANT_KEY,
 *                           PAYFAST_SECURITY_PASSPHRASE (or PAYFAST_PASSPHRASE)
 *
 * A passphrase is mandatory: PayFast requires one for recurring billing.
 */

const SANDBOX_PROCESS_URL = 'https://sandbox.payfast.co.za/eng/process';
const SANDBOX_VALIDATE_URL = 'https://sandbox.payfast.co.za/eng/query/validate';
const LIVE_PROCESS_URL = 'https://www.payfast.co.za/eng/process';
const LIVE_VALIDATE_URL = 'https://www.payfast.co.za/eng/query/validate';

export interface PayFastConfig {
  sandbox: boolean;
  merchantId: string;
  merchantKey: string;
  passphrase: string;
  processUrl: string;
  validateUrl: string;
}

export class PayFastConfigError extends Error {}

export function getPayFastConfig(env: Record<string, string | undefined> = process.env): PayFastConfig {
  const sandbox = env.PAYFAST_SANDBOX === 'true';
  const merchantId = (sandbox ? env.PAYFAST_SANDBOX_MERCHANT_ID : env.PAYFAST_MERCHANT_ID)?.trim();
  const merchantKey = (sandbox ? env.PAYFAST_SANDBOX_MERCHANT_KEY : env.PAYFAST_MERCHANT_KEY)?.trim();
  const passphrase = (sandbox
    ? env.PAYFAST_SANDBOX_SALT_PASSPHRASE || env.PAYFAST_SANDBOX_PASSPHRASE
    : env.PAYFAST_SECURITY_PASSPHRASE || env.PAYFAST_PASSPHRASE)?.trim();

  const missing = [
    !merchantId && (sandbox ? 'PAYFAST_SANDBOX_MERCHANT_ID' : 'PAYFAST_MERCHANT_ID'),
    !merchantKey && (sandbox ? 'PAYFAST_SANDBOX_MERCHANT_KEY' : 'PAYFAST_MERCHANT_KEY'),
    !passphrase && (sandbox ? 'PAYFAST_SANDBOX_SALT_PASSPHRASE' : 'PAYFAST_SECURITY_PASSPHRASE'),
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new PayFastConfigError(`PayFast is not configured: missing ${missing.join(', ')}`);
  }

  return {
    sandbox,
    merchantId: merchantId!,
    merchantKey: merchantKey!,
    passphrase: passphrase!,
    processUrl: sandbox ? SANDBOX_PROCESS_URL : LIVE_PROCESS_URL,
    validateUrl: sandbox ? SANDBOX_VALIDATE_URL : LIVE_VALIDATE_URL,
  };
}

// ── Signatures ───────────────────────────────────────────────

export function pfEncode(str: string): string {
  return encodeURIComponent(String(str).trim())
    .replace(/%20/g, '+')
    .replace(/!/g, '%21')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/\*/g, '%2A')
    .replace(/\$/g, '%24')
    .replace(/~/g, '%7E')
    .replace(/,/g, '%2C');
}

/**
 * MD5 signature over the fields in order, plus the passphrase.
 * Checkout forms skip blank fields; ITN verification must include them
 * (PayFast signs every field it posts, blank or not) — pass includeEmpty.
 */
export function generatePayFastSignature(
  fields: Record<string, string>,
  passphrase: string,
  { includeEmpty = false }: { includeEmpty?: boolean } = {},
): string {
  const signatureInputs = Object.entries(fields)
    .filter(([key, value]) => key !== 'signature' && (includeEmpty || value !== ''))
    .map(([key, value]) => `${key}=${pfEncode(value)}`)
    .join('&');
  const stringToHash = passphrase
    ? `${signatureInputs}&passphrase=${pfEncode(passphrase)}`
    : signatureInputs;
  return createHash('md5').update(stringToHash).digest('hex');
}

/** Verify an ITN (notification) signature. Blank fields are part of the signed string. */
export function verifyPayFastSignature(fields: Record<string, string>, passphrase: string): boolean {
  const providedSignature = fields.signature;
  if (!providedSignature || !/^[a-f\d]{32}$/i.test(providedSignature)) return false;

  const expectedSignature = generatePayFastSignature(fields, passphrase, { includeEmpty: true });
  return timingSafeEqual(
    Buffer.from(providedSignature.toLowerCase(), 'hex'),
    Buffer.from(expectedSignature, 'hex'),
  );
}

export function parsePayFastParams(rawBody: string): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(rawBody));
}

// ── Pricing ──────────────────────────────────────────────────

const DEFAULT_EXCHANGE_RATE = 19.10; // USD -> ZAR fallback
const CACHE_TTL_MS = 5 * 60 * 1000;

let cachedExchangeRate: number | null = null;
let cachedAt = 0;

export async function getUsdToZarRate(): Promise<number> {
  const now = Date.now();
  if (cachedExchangeRate && now - cachedAt < CACHE_TTL_MS) {
    return cachedExchangeRate;
  }
  try {
    const res = await fetch(
      'https://api.exchangerate-api.com/v4/latest/USD',
      { cache: 'no-store', signal: AbortSignal.timeout(3500) }
    );
    if (res.ok) {
      const data = await res.json();
      const rate = data?.rates?.['ZAR'];
      if (rate && typeof rate === 'number') {
        cachedExchangeRate = rate;
        cachedAt = now;
        return rate;
      }
    }
  } catch {
    /* fall through to fallback */
  }
  return DEFAULT_EXCHANGE_RATE;
}

export async function usdToZar(usdAmount: number): Promise<number> {
  const rate = await getUsdToZarRate();
  return Math.round(usdAmount * rate * 100) / 100;
}

export const PLAN_CONFIGS: Readonly<Record<PlanId, { name: string; description: string }>> = {
  monthly: {
    name: 'Mercedonius Monthly Subscription',
    description: `Mercedonius calendar - monthly subscription, renews each month ($${PLAN_PRICES_USD.monthly} USD)`,
  },
  annual: {
    name: 'Mercedonius Annual Access',
    description: `Mercedonius calendar - 12 months access, once-off ($${PLAN_PRICES_USD.annual} USD)`,
  },
};

/** PayFast recurring-billing frequency code for monthly. */
const FREQUENCY_MONTHLY = '3';

/**
 * Build the signed PayFast checkout fields. Field ORDER matters for the
 * signature and follows PayFast's documented order: merchant, customer,
 * transaction, custom fields, then recurring billing.
 *
 *  custom_str1 = plan id, custom_str2 = Supabase user id.
 *  Monthly adds subscription fields (charged today, then every month until
 *  cancelled). Annual is a single payment.
 */
export function buildPayFastFields(
  config: PayFastConfig,
  {
    planId,
    userId,
    email,
    paymentId,
    amountZar,
    billingDate,
    returnUrl,
    cancelUrl,
    notifyUrl,
  }: {
    planId: PlanId;
    userId: string;
    email: string;
    paymentId: string;
    amountZar: number;
    /** YYYY-MM-DD, the date of the first monthly charge (today). */
    billingDate: string;
    returnUrl: string;
    cancelUrl: string;
    notifyUrl: string;
  },
): Record<string, string> {
  const plan = PLAN_CONFIGS[planId];
  const amount = amountZar.toFixed(2);

  const fields: Record<string, string> = {
    merchant_id: config.merchantId,
    merchant_key: config.merchantKey,
    return_url: returnUrl,
    cancel_url: cancelUrl,
    notify_url: notifyUrl,
    email_address: email.trim(),
    m_payment_id: paymentId,
    amount,
    item_name: plan.name,
    item_description: plan.description,
    custom_str1: planId,
    custom_str2: userId,
  };

  if (planId === 'monthly') {
    fields.subscription_type = '1';
    fields.billing_date = billingDate;
    fields.recurring_amount = amount;
    fields.frequency = FREQUENCY_MONTHLY;
    fields.cycles = '0'; // 0 = until cancelled
  }

  return { ...fields, signature: generatePayFastSignature(fields, config.passphrase) };
}

// ── Subscription API (cancel) ────────────────────────────────

const PAYFAST_API_URL = 'https://api.payfast.co.za';

/**
 * Signature for PayFast's REST API: every header/body variable plus the
 * passphrase, sorted alphabetically by name, form-encoded, then MD5.
 * (Different from checkout/ITN signatures, which keep field order.)
 */
export function generateApiSignature(variables: Record<string, string>, passphrase: string): string {
  const all: Record<string, string> = { ...variables, passphrase };
  const paramString = Object.keys(all)
    .sort()
    .map((key) => `${key}=${pfEncode(all[key])}`)
    .join('&');
  return createHash('md5').update(paramString).digest('hex');
}

/** PayFast wants an ISO-8601 local time (SAST), e.g. 2026-12-24T10:15:00. */
function payFastTimestamp(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}`;
}

/**
 * Stop a recurring subscription at PayFast. Returns true when PayFast
 * confirms. Time already paid for is kept by our own records.
 */
export async function cancelPayFastSubscription(config: PayFastConfig, token: string, now = new Date()): Promise<boolean> {
  const headers: Record<string, string> = {
    'merchant-id': config.merchantId,
    version: 'v1',
    timestamp: payFastTimestamp(now),
  };
  const signature = generateApiSignature(headers, config.passphrase);
  const url = `${PAYFAST_API_URL}/subscriptions/${encodeURIComponent(token)}/cancel${config.sandbox ? '?testing=true' : ''}`;
  try {
    const res = await fetch(url, {
      method: 'PUT',
      headers: { ...headers, signature },
      signal: AbortSignal.timeout(10000),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || body?.status !== 'success') {
      console.error('[PayFast cancel] refused', res.status, body);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[PayFast cancel] request failed', e);
    return false;
  }
}

/**
 * Ask PayFast to confirm an ITN. Returns true only on an explicit VALID.
 * An unreachable endpoint is treated as NOT valid: PayFast retries
 * notifications that do not get a 200, so nothing is lost by refusing.
 */
export async function confirmItnWithPayFast(
  config: PayFastConfig,
  params: Record<string, string>,
): Promise<boolean> {
  // PayFast's reference implementation posts every field except the
  // signature, encoded exactly as for signing.
  const body = Object.entries(params)
    .filter(([key]) => key !== 'signature')
    .map(([key, value]) => `${key}=${pfEncode(value)}`)
    .join('&');
  try {
    const res = await fetch(config.validateUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(8000),
    });
    return (await res.text()).trim() === 'VALID';
  } catch (e) {
    console.error('[PayFast validate error]', e);
    return false;
  }
}
