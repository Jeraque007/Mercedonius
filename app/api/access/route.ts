import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  createServiceDatabaseClient,
  getRequestUser,
  getUserAccess,
  ServiceUnavailableError,
  startTrialIfAllowed,
} from '@lib/server/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Random marker that says "same device as before". Page scripts cannot read it. */
const DEVICE_COOKIE = 'mercedonius_device';
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/**
 * GET /api/access — what the signed-in user may use.
 * The first call after sign-in starts the 15-day free trial, unless this
 * person already had one (see lib/trial-guard.ts).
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

    const known = req.cookies.get(DEVICE_COOKIE)?.value ?? '';
    const device = UUID.test(known) ? known : randomUUID();
    // Vercel sets these headers itself, so visitors cannot fake them.
    const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for');
    await startTrialIfAllowed(db, user, device, ip);

    const { feedToken, ...access } = await getUserAccess(db, user.id);
    const feedUrl = access.hasAccess
      ? `${req.nextUrl.origin}/mercedonius.ics?key=${encodeURIComponent(feedToken)}`
      : null;

    const response = NextResponse.json(
      { signedIn: true, email: user.email ?? null, ...access, feedUrl },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    response.cookies.set(DEVICE_COOKIE, device, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/access',
      maxAge: 400 * 24 * 60 * 60,
    });
    return response;
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      console.error('[access]', error.message);
      return NextResponse.json({ error: 'Accounts are not configured on the server.' }, { status: 503 });
    }
    console.error('[access] failed', error);
    return NextResponse.json({ error: 'Could not check access.' }, { status: 500 });
  }
}
