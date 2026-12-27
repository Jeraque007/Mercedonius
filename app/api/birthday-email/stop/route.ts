import { NextRequest } from 'next/server';
import { createServiceDatabaseClient } from '@lib/server/access';
import { isStopKey } from '@lib/server/birthday-email';

export const runtime = 'nodejs';

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function page(title: string, body: string, status = 200): Response {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="margin:0;padding:48px 20px;background:#0a0a12;color:#e2e8f0;font:17px/1.6 system-ui,sans-serif;text-align:center"><h1 style="color:#fbbf24;font-size:24px">${title}</h1>${body}<p><a href="/" style="color:#fbbf24">Open Mercedonius</a></p></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } },
  );
}

function userFrom(req: NextRequest): string | null {
  const user = req.nextUrl.searchParams.get('u') ?? '';
  const key = req.nextUrl.searchParams.get('k') ?? '';
  return UUID.test(user) && process.env.SUPABASE_SERVICE_ROLE_KEY && isStopKey(user, key) ? user : null;
}

const badLink = () => page('This link does not work', '<p>You can switch birthday emails off in the app, under My Sky.</p>', 400);

/** Only asks. Mail scanners open links, so opening one must not change anything. */
export async function GET(req: NextRequest) {
  if (!userFrom(req)) return badLink();
  return page(
    'Stop birthday emails?',
    '<form method="post"><button style="padding:12px 22px;border:0;border-radius:8px;background:#fbbf24;color:#0f172a;font:inherit;font-weight:700;cursor:pointer">Stop birthday emails</button></form>',
  );
}

/** The button above, and the one-click "unsubscribe" in mail apps. */
export async function POST(req: NextRequest) {
  const user = userFrom(req);
  if (!user) return badLink();
  try {
    const { error } = await createServiceDatabaseClient().from('users').update({ birthday_email: false }).eq('id', user);
    if (error) throw new Error(error.message);
  } catch (error) {
    console.error('[birthday] could not stop emails', error);
    return page('That did not work', '<p>Please try again in a few minutes.</p>', 500);
  }
  return page('Birthday emails are off', '<p>You can switch them back on in the app, under My Sky.</p>');
}
