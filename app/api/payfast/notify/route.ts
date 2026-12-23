import { NextRequest, NextResponse } from 'next/server';
import { paymentStore } from '../../../lib/paymentStore';
import {
  parsePayFastParams,
  PAYFAST_MERCHANT_ID,
  PAYFAST_VALIDATE_URL,
  verifyPayFastSignature,
} from '../../../lib/payfast';

const PAYFAST_SANDBOX = process.env.PAYFAST_SANDBOX === 'true';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const params = parsePayFastParams(rawBody);

    if (params.merchant_id !== PAYFAST_MERCHANT_ID) {
      return NextResponse.json({ error: 'Invalid merchant_id' }, { status: 400 });
    }

    if (!verifyPayFastSignature(params)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    // Formal ITN validation against PayFast's validate endpoint (soft gate:
    // the cryptographic signature above is the real gate. An explicit INVALID
    // from PayFast rejects; an unreachable endpoint logs a warning and we
    // proceed on signature verification alone).
    const validation = await validatePayFastITN(rawBody);
    if (validation === 'invalid') {
      return NextResponse.json({ error: 'PayFast ITN validation failed' }, { status: 400 });
    }
    if (validation === 'unknown') {
      console.warn(
        '[PayFast ITN] validate endpoint unreachable; proceeding on signature verification only',
      );
    }

    const paymentId = params.m_payment_id || 'unknown';
    const amount = params.amount || '0';
    const status = params.payment_status || 'COMPLETE';
    const plan = params.custom_str1 || null;

    paymentStore.set(paymentId, {
      paymentId,
      amount,
      status,
      plan,
      mode: null,
      at: new Date().toISOString(),
    });

    console.log('[PayFast IPN]', { paymentId, amount, status, plan });

    return new Response('OK', { status: 200, headers: { 'Content-Type': 'text/plain' } });
  } catch (e) {
    console.error('[PayFast IPN error]', e);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

/**
 * POST the raw ITN body back to PayFast's validate endpoint.
 * Returns 'valid' | 'invalid' | 'unknown'. Forwarding the raw body (exactly
 * as PayFast sent it) is the most faithful validation per PayFast's spec.
 */
async function validatePayFastITN(rawBody: string): Promise<'valid' | 'invalid' | 'unknown'> {
  try {
    const res = await fetch(PAYFAST_VALIDATE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: rawBody,
      signal: AbortSignal.timeout(8000),
    });
    const text = await res.text();
    const t = text.trim();
    if (t === 'VALID') return 'valid';
    if (t === 'INVALID') return 'invalid';
    return 'unknown';
  } catch (e) {
    console.error('[PayFast validate error]', e);
    return 'unknown';
  }
}

export async function GET() {
  return NextResponse.json({
    count: paymentStore.count(),
    payments: paymentStore.list(),
    sandbox: PAYFAST_SANDBOX,
  });
}