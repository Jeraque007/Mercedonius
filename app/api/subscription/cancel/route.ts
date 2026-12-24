import { NextRequest, NextResponse } from 'next/server';
import {
  createServiceDatabaseClient,
  getRequestUser,
  getUserAccess,
  ServiceUnavailableError,
} from '@lib/server/access';
import { cancelPayFastSubscription, getPayFastConfig, PayFastConfigError } from '../../../lib/payfast';

export const runtime = 'nodejs';

/**
 * POST /api/subscription/cancel
 * Header: Authorization: Bearer <Supabase access token>
 *
 * Stops the signed-in user's monthly recurring billing at PayFast. Access
 * continues until the end of the month already paid for (paid_through).
 */
export async function POST(req: NextRequest) {
  try {
    const db = createServiceDatabaseClient();
    const user = await getRequestUser(db, req);
    if (!user) {
      return NextResponse.json({ error: 'Please sign in first.', code: 'signed_out' }, { status: 401 });
    }

    const { data: row, error } = await db
      .from('subscriptions')
      .select('plan,subscription_status,payfast_token')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row || row.plan !== 'monthly' || row.subscription_status !== 'active') {
      return NextResponse.json({ error: 'There is no active monthly subscription to cancel.' }, { status: 409 });
    }
    if (!row.payfast_token) {
      console.error('[cancel] active subscription without a PayFast token for', user.id);
      return NextResponse.json(
        { error: 'We could not cancel automatically. Please contact support and we will cancel it for you.' },
        { status: 500 },
      );
    }

    const cancelled = await cancelPayFastSubscription(getPayFastConfig(), row.payfast_token);
    if (!cancelled) {
      return NextResponse.json(
        { error: 'PayFast did not confirm the cancellation. Please try again in a few minutes.' },
        { status: 502 },
      );
    }

    const { error: updateError } = await db
      .from('subscriptions')
      .update({ subscription_status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('user_id', user.id);
    if (updateError) throw new Error(updateError.message);

    const { feedToken: _feedToken, ...access } = await getUserAccess(db, user.id);
    return NextResponse.json({ ok: true, access });
  } catch (e) {
    if (e instanceof PayFastConfigError || e instanceof ServiceUnavailableError) {
      console.error('[cancel]', e.message);
      return NextResponse.json({ error: 'Cancelling is not available right now.' }, { status: 503 });
    }
    console.error('[cancel] failed', e);
    return NextResponse.json({ error: 'Could not cancel the subscription.' }, { status: 500 });
  }
}
