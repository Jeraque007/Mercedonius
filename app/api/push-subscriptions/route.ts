import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServiceDatabaseClient, getRequestUser, requireAccess } from '@lib/server/access';

export const runtime = 'nodejs';

/** True only for a well-formed https:// URL. Never throws (zod 4 runs refinements after a failed check). */
function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

const endpointSchema = z.string().max(2048).refine(isHttpsUrl, 'Expected an https:// push endpoint.');

const subscriptionSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object({
    p256dh: z.string().min(1).max(256),
    auth: z.string().min(1).max(256),
  }),
});

const saveSchema = z.object({
  subscription: subscriptionSchema,
  timeZone: z.string().min(1).max(100),
  deviceType: z.literal('mobile'),
});

const deleteSchema = z.object({
  endpoint: endpointSchema,
});

async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  if (req.headers.get('x-mercedonius-mobile') !== 'true') {
    return NextResponse.json({ error: 'Daily push reminders are available on mobile devices only.' }, { status: 403 });
  }

  const parsed = saveSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid push subscription or reminder settings.' }, { status: 400 });
  }

  try {
    new Intl.DateTimeFormat('en', { timeZone: parsed.data.timeZone }).format();
  } catch {
    return NextResponse.json({ error: 'The supplied time zone is not valid.' }, { status: 400 });
  }

  try {
    const db = createServiceDatabaseClient();
    // Daily reminders are a paid feature: trial or subscription required.
    const gate = await requireAccess(db, req);
    if ('response' in gate) return gate.response;

    // An endpoint already registered to another account cannot be taken over.
    const { data: existing, error: lookupError } = await db.from('push_subscriptions')
      .select('user_id')
      .eq('endpoint', parsed.data.subscription.endpoint)
      .maybeSingle();
    if (lookupError) throw new Error(lookupError.message);
    if (existing?.user_id && existing.user_id !== gate.user.id) {
      return NextResponse.json({ error: 'This device is registered to another account.' }, { status: 409 });
    }

    const { error } = await db.from('push_subscriptions').upsert({
      user_id: gate.user.id,
      endpoint: parsed.data.subscription.endpoint,
      p256dh_key: parsed.data.subscription.keys.p256dh,
      auth_key: parsed.data.subscription.keys.auth,
      time_zone: parsed.data.timeZone,
      device_type: parsed.data.deviceType,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'endpoint' });
    if (error) {
      console.error('Failed to store push subscription:', error.message);
      return NextResponse.json({ error: 'Could not save the push subscription.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Push subscription storage is unavailable:', error);
    return NextResponse.json({ error: 'Push reminders are not configured on the server.' }, { status: 503 });
  }
}

export async function DELETE(req: NextRequest) {
  const parsed = deleteSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid push subscription endpoint.' }, { status: 400 });
  }

  try {
    const db = createServiceDatabaseClient();
    // Only the account that registered a device may remove its reminders.
    const user = await getRequestUser(db, req);
    if (!user) {
      return NextResponse.json({ error: 'Please sign in first.', code: 'signed_out' }, { status: 401 });
    }
    const { error } = await db.from('push_subscriptions')
      .delete()
      .eq('endpoint', parsed.data.endpoint)
      .eq('user_id', user.id);
    if (error) {
      console.error('Failed to remove push subscription:', error.message);
      return NextResponse.json({ error: 'Could not remove the push subscription.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Push subscription storage is unavailable:', error);
    return NextResponse.json({ error: 'Push reminders are not configured on the server.' }, { status: 503 });
  }
}
