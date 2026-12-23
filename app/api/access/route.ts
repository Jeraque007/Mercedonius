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
 * GET /api/access — what the signed-in user may use.
 * The first call after sign-in starts the 15-day free trial.
 * Without a valid `Authorization: Bearer` token the answer is "signed out".
 */
export async function GET(req: NextRequest) {
  try {
    const db = createServiceDatabaseClient();
    const user = await getRequestUser(db, req);
    if (!user) {
      return NextResponse.json({ signedIn: false, hasAccess: false, reason: 'none' }, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    const { feedToken, ...access } = await getUserAccess(db, user.id);
    const feedUrl = access.hasAccess
      ? `${req.nextUrl.origin}/mercedonius.ics?key=${encodeURIComponent(feedToken)}`
      : null;

    return NextResponse.json(
      { signedIn: true, email: user.email ?? null, ...access, feedUrl },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      console.error('[access]', error.message);
      return NextResponse.json({ error: 'Accounts are not configured on the server.' }, { status: 503 });
    }
    console.error('[access] failed', error);
    return NextResponse.json({ error: 'Could not check access.' }, { status: 500 });
  }
}
