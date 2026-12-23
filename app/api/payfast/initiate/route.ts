import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { isPlanId, PLAN_PRICES_USD } from '@lib/access-rules';
import {
  createServiceDatabaseClient,
  getRequestUser,
  getUserAccess,
  ServiceUnavailableError,
} from '@lib/server/access';
import { buildPayFastFields, getPayFastConfig, PayFastConfigError, usdToZar } from '../../../lib/payfast';

export const runtime = 'nodejs';

/**
 * POST /api/payfast/initiate
 * Header: Authorization: Bearer <Supabase access token> (sign-in required)
 * Body:   { planId: 'monthly' | 'annual' }
 *
 * Records a pending payment for the signed-in user and returns signed
 * PayFast form fields for the browser to submit. The buyer's real account
 * email and user id travel with the payment, so the notification can be
 * matched to the right account.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  const planId = (body as { planId?: unknown } | null)?.planId;
  if (!isPlanId(planId)) {
    return NextResponse.json({ error: 'planId must be "monthly" or "annual"' }, { status: 400 });
  }

  try {
    const config = getPayFastConfig();
    const db = createServiceDatabaseClient();
    const user = await getRequestUser(db, req);
    if (!user || !user.email) {
      return NextResponse.json({ error: 'Please sign in before subscribing.', code: 'signed_out' }, { status: 401 });
    }

    const access = await getUserAccess(db, user.id);
    // While PayFast is still charging monthly, a second purchase would bill
    // the user twice (or keep billing after they "switched" to annual).
    if (access.plan === 'monthly' && access.subscriptionStatus === 'active') {
      return NextResponse.json(
        {
          error: planId === 'monthly'
            ? 'Your monthly subscription is already active.'
            : 'Please cancel your monthly subscription before switching to annual.',
          code: 'already_subscribed',
        },
        { status: 409 },
      );
    }

    const amountZar = await usdToZar(PLAN_PRICES_USD[planId]);
    const paymentId = `MER-${planId}-${randomUUID()}`;

    const { error: insertError } = await db.from('payments').insert({
      m_payment_id: paymentId,
      user_id: user.id,
      plan: planId,
      amount_zar: amountZar,
    });
    if (insertError) throw new Error(`Could not record the payment: ${insertError.message}`);

    const origin = req.nextUrl.origin;
    const fields = buildPayFastFields(config, {
      planId,
      userId: user.id,
      email: user.email,
      paymentId,
      amountZar,
      // PayFast works in South African time; a UTC date can be "yesterday" there.
      billingDate: new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(new Date()),
      returnUrl: `${origin}/payment/success?paymentId=${encodeURIComponent(paymentId)}`,
      cancelUrl: `${origin}/payment/cancel?plan=${planId}`,
      notifyUrl: `${origin}/api/payfast/notify`,
    });

    return NextResponse.json({ fields, action: config.processUrl });
  } catch (e) {
    if (e instanceof PayFastConfigError || e instanceof ServiceUnavailableError) {
      console.error('[PayFast initiate]', e.message);
      return NextResponse.json({ error: 'Payments are not available right now.' }, { status: 503 });
    }
    console.error('[PayFast initiate error]', e);
    return NextResponse.json({ error: 'Payment could not be started. Please try again.' }, { status: 500 });
  }
}
