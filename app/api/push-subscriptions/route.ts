import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createPushDatabaseClient } from '@lib/server/push-reminders';

export const runtime = 'nodejs';

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2048).refine((value) => new URL(value).protocol === 'https:'),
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
  endpoint: z.string().url().max(2048).refine((value) => new URL(value).protocol === 'https:'),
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
    const db = createPushDatabaseClient();
    const { error } = await db.from('push_subscriptions').upsert({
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
    const db = createPushDatabaseClient();
    const { error } = await db.from('push_subscriptions')
      .delete()
      .eq('endpoint', parsed.data.endpoint);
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
