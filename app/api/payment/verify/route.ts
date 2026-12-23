import { NextRequest, NextResponse } from 'next/server';
import {
  createServiceDatabaseClient,
  getRequestUser,
  getUserAccess,
  ServiceUnavailableError,
} from '@lib/server/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/payment/verify?paymentId=...
 * Header: Authorization: Bearer <Supabase access token>
 *
 * The success page polls this after PayFast sends the buyer back. Access is
 * only ever granted by the verified PayFast notification, never by the
 * browser returning to the success page.
 */
export async function GET(req: NextRequest) {
  const paymentId = req.nextUrl.searchParams.get('paymentId');
  if (!paymentId) {
    return NextResponse.json({ verified: false, error: 'paymentId required' }, { status: 400 });
  }

  try {
    const db = createServiceDatabaseClient();
    const user = await getRequestUser(db, req);
    if (!user) {
      return NextResponse.json({ verified: false, error: 'Please sign in.' }, { status: 401 });
    }

    const { data: payment, error } = await db
      .from('payments')
      .select('status,plan')
      .eq('m_payment_id', paymentId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!payment) {
      return NextResponse.json({ verified: false, status: null }, { status: 404 });
    }

    const { feedToken: _feedToken, ...access } = await getUserAccess(db, user.id);
    return NextResponse.json(
      { verified: payment.status === 'complete', status: payment.status, plan: payment.plan, access },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (e) {
    if (e instanceof ServiceUnavailableError) {
      return NextResponse.json({ verified: false, error: 'Accounts are not configured.' }, { status: 503 });
    }
    console.error('[payment verify]', e);
    return NextResponse.json({ verified: false, error: 'Could not check the payment.' }, { status: 500 });
  }
}
