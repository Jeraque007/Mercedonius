import { after, NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { amountsMatch, extendPaidThrough, isPlanId, type PlanId } from '@lib/access-rules';
import { newSubscriberMessage } from '@lib/owner-email';
import { emailOwner } from '@lib/server/owner-email';
import { createServiceDatabaseClient, ensureAccessRecord, ServiceUnavailableError } from '@lib/server/access';
import {
  confirmItnWithPayFast,
  getPayFastConfig,
  parsePayFastParams,
  PayFastConfigError,
  verifyPayFastSignature,
} from '../../../lib/payfast';

export const runtime = 'nodejs';

/**
 * POST /api/payfast/notify — PayFast ITN (payment notification).
 *
 * The ONLY place paid access is granted. A notification counts only if:
 *   1. it is for our merchant id,
 *   2. its signature matches our passphrase,
 *   3. PayFast itself confirms it (VALID),
 *   4. it matches a pending payment we created, for the same account,
 *   5. the amount matches what we asked for.
 * Each (pf_payment_id, status) is processed once; repeats return OK.
 * Any non-200 makes PayFast retry later, so temporary failures are safe.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const params = parsePayFastParams(rawBody);

  let config;
  let db: SupabaseClient;
  try {
    config = getPayFastConfig();
    db = createServiceDatabaseClient();
  } catch (e) {
    if (e instanceof PayFastConfigError || e instanceof ServiceUnavailableError) {
      console.error('[PayFast ITN]', e.message);
      return NextResponse.json({ error: 'Not configured' }, { status: 503 });
    }
    throw e;
  }

  if (params.merchant_id !== config.merchantId) {
    return NextResponse.json({ error: 'Invalid merchant_id' }, { status: 400 });
  }
  if (!verifyPayFastSignature(params, config.passphrase)) {
    console.warn('[PayFast ITN] signature mismatch for', params.m_payment_id);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }
  if (!(await confirmItnWithPayFast(config, params))) {
    console.warn('[PayFast ITN] PayFast did not confirm', params.m_payment_id);
    return NextResponse.json({ error: 'Not confirmed by PayFast' }, { status: 400 });
  }

  const paymentId = params.m_payment_id;
  const pfPaymentId = params.pf_payment_id;
  const status = params.payment_status;
  if (!paymentId || !pfPaymentId || !status) {
    return NextResponse.json({ error: 'Missing payment fields' }, { status: 400 });
  }

  try {
    const { data: payment, error: lookupError } = await db
      .from('payments')
      .select('m_payment_id,user_id,plan,amount_zar,status')
      .eq('m_payment_id', paymentId)
      .maybeSingle();
    if (lookupError) throw new Error(lookupError.message);
    if (!payment || !isPlanId(payment.plan)) {
      console.warn('[PayFast ITN] unknown payment', paymentId);
      return NextResponse.json({ error: 'Unknown payment' }, { status: 400 });
    }
    if (params.custom_str2 && params.custom_str2 !== payment.user_id) {
      console.warn('[PayFast ITN] account mismatch for', paymentId);
      return NextResponse.json({ error: 'Account mismatch' }, { status: 400 });
    }
    if (status === 'COMPLETE' && !amountsMatch(payment.amount_zar, params.amount_gross)) {
      console.warn('[PayFast ITN] amount mismatch for', paymentId, params.amount_gross, payment.amount_zar);
      return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 });
    }

    // Claim this notification. A duplicate means it was already processed.
    const { error: claimError } = await db.from('payment_events').insert({
      pf_payment_id: pfPaymentId,
      payment_status: status,
      m_payment_id: paymentId,
      amount_gross: params.amount_gross ? Number(params.amount_gross) : null,
      token: params.token || null,
    });
    if (claimError) {
      if (claimError.code === '23505') return ok();
      throw new Error(claimError.message);
    }

    try {
      await applyNotification(db, {
        userId: payment.user_id,
        plan: payment.plan,
        paymentId,
        paymentStatus: payment.status,
        status,
        token: params.token || null,
      });
    } catch (applyError) {
      // Release the claim so PayFast's retry can process it again.
      await db.from('payment_events').delete()
        .eq('pf_payment_id', pfPaymentId)
        .eq('payment_status', status);
      throw applyError;
    }

    // A renewal arrives for a payment that is already complete, so it sends nothing.
    if (status === 'COMPLETE' && payment.status !== 'complete') {
      after(() => emailOwner(async () => {
        const [{ data: account }, { data: row }] = await Promise.all([
          db.auth.admin.getUserById(payment.user_id),
          db.from('subscriptions').select('paid_through').eq('user_id', payment.user_id).maybeSingle(),
        ]);
        return newSubscriberMessage({
          email: account.user?.email ?? payment.user_id,
          plan: payment.plan,
          amount: Number(payment.amount_zar).toFixed(2),
          paidThrough: row?.paid_through ?? null,
          test: config.sandbox,
        });
      }));
    }

    console.log('[PayFast ITN] processed', { paymentId, status, plan: payment.plan });
    return ok();
  } catch (e) {
    console.error('[PayFast ITN error]', e);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

function ok() {
  return new Response('OK', { status: 200, headers: { 'Content-Type': 'text/plain' } });
}

async function applyNotification(
  db: SupabaseClient,
  n: { userId: string; plan: PlanId; paymentId: string; paymentStatus: string; status: string; token: string | null },
): Promise<void> {
  const now = new Date();

  if (n.status === 'COMPLETE') {
    const record = await ensureAccessRecord(db, n.userId, now);
    const paidThrough = extendPaidThrough(record.paid_through, n.plan, now);
    const update: Record<string, unknown> = {
      plan: n.plan,
      paid_through: paidThrough.toISOString(),
      subscription_status: n.plan === 'monthly' ? 'active' : null,
      updated_at: now.toISOString(),
    };
    if (n.plan === 'monthly' && n.token) update.payfast_token = n.token;
    await must(db.from('subscriptions').update(update).eq('user_id', n.userId));
    await must(db.from('payments').update({ status: 'complete', updated_at: now.toISOString() })
      .eq('m_payment_id', n.paymentId));
    return;
  }

  if (n.status === 'CANCELLED') {
    // Recurring billing stopped. Time already paid for is kept.
    if (n.plan === 'monthly') {
      await must(db.from('subscriptions')
        .update({ subscription_status: 'cancelled', updated_at: now.toISOString() })
        .eq('user_id', n.userId)
        .eq('plan', 'monthly'));
    }
    if (n.paymentStatus === 'pending') {
      await must(db.from('payments').update({ status: 'cancelled', updated_at: now.toISOString() })
        .eq('m_payment_id', n.paymentId));
    }
    return;
  }

  if (n.status === 'FAILED' && n.paymentStatus === 'pending') {
    await must(db.from('payments').update({ status: 'failed', updated_at: now.toISOString() })
      .eq('m_payment_id', n.paymentId));
  }
}

async function must(query: PromiseLike<{ error: { message: string } | null }>): Promise<void> {
  const { error } = await query;
  if (error) throw new Error(error.message);
}
