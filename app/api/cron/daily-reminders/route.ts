import { NextRequest, NextResponse } from 'next/server';
import webpush from 'web-push';
import { convertGregorianTo13Month, formatMercedoniusDate } from '@lib/date-utils';
import {
  configureWebPush,
  createPushDatabaseClient,
  getLocalDate,
  getPushErrorStatus,
  type StoredPushSubscription,
} from '@lib/server/push-reminders';
import { evaluateAccess, type AccessRecord } from '@lib/access-rules';

export const runtime = 'nodejs';
export const maxDuration = 60;

const EMPTY_LOCAL_DATE = '1970-01-01';

function hasCronAuthorization(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = `Bearer ${secret}`;
  const supplied = req.headers.get('authorization') ?? '';
  if (expected.length !== supplied.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ supplied.charCodeAt(index);
  }
  return difference === 0;
}

export async function GET(req: NextRequest) {
  if (!hasCronAuthorization(req)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  try {
    configureWebPush();
    const db = createPushDatabaseClient();
    const { data: subscriptions, error: queryError } = await db
      .from('push_subscriptions')
      .select('endpoint,p256dh_key,auth_key,time_zone,device_type,last_sent_local_date,user_id')
      .eq('device_type', 'mobile');
    if (queryError) throw new Error(`Could not load push subscriptions: ${queryError.message}`);
    const rows = (subscriptions ?? []) as StoredPushSubscription[];

    // Reminders are a paid feature: only accounts with a current trial or
    // subscription receive them. Older sign-ups with no account are skipped.
    const userIds = Array.from(new Set(rows.map((row) => row.user_id).filter((id): id is string => Boolean(id))));
    const accessByUser = new Map<string, AccessRecord>();
    if (userIds.length > 0) {
      const { data: records, error: accessError } = await db
        .from('subscriptions')
        .select('user_id,trial_ends_at,plan,paid_through,subscription_status')
        .in('user_id', userIds);
      if (accessError) throw new Error(`Could not load access records: ${accessError.message}`);
      for (const record of (records ?? []) as Array<AccessRecord & { user_id: string }>) {
        accessByUser.set(record.user_id, record);
      }
    }
    const runAt = new Date();

    let sent = 0;
    let removed = 0;
    let failed = 0;
    let skipped = 0;
    for (const row of rows) {
      const record = row.user_id ? accessByUser.get(row.user_id) : undefined;
      if (!record || !evaluateAccess(record, runAt).hasAccess) {
        skipped += 1;
        continue;
      }
      let localDate: string;
      try {
        localDate = getLocalDate(new Date(), row.time_zone);
      } catch (error) {
        console.error(`Invalid time zone for push subscription ${row.endpoint}:`, error);
        failed += 1;
        continue;
      }
      if (localDate === row.last_sent_local_date) continue;

      const { data: claimed, error: claimError } = await db
        .from('push_subscriptions')
        .update({ last_sent_local_date: localDate, updated_at: new Date().toISOString() })
        .eq('endpoint', row.endpoint)
        .neq('last_sent_local_date', localDate)
        .select('endpoint')
        .maybeSingle();
      if (claimError) {
        console.error(`Could not claim daily reminder for ${row.endpoint}:`, claimError.message);
        failed += 1;
        continue;
      }
      if (!claimed) continue;

      const gregorianDate = new Date(`${localDate}T00:00:00.000Z`);
      const mercedoniusDate = formatMercedoniusDate(convertGregorianTo13Month(gregorianDate, 'UTC'));
      try {
        await webpush.sendNotification({
          endpoint: row.endpoint,
          keys: { p256dh: row.p256dh_key, auth: row.auth_key },
        }, JSON.stringify({
          title: 'A new Mercedonius day',
          body: `Today is ${mercedoniusDate}.`,
          date: localDate,
        }), { TTL: 86400 });
        sent += 1;
      } catch (error) {
        const status = getPushErrorStatus(error);
        if (status === 404 || status === 410) {
          const { error: deleteError } = await db.from('push_subscriptions')
            .delete()
            .eq('endpoint', row.endpoint);
          if (deleteError) {
            console.error(`Could not remove expired push subscription ${row.endpoint}:`, deleteError.message);
            failed += 1;
          } else {
            removed += 1;
          }
        } else {
          const { error: releaseError } = await db.from('push_subscriptions')
            .update({ last_sent_local_date: EMPTY_LOCAL_DATE, updated_at: new Date().toISOString() })
            .eq('endpoint', row.endpoint)
            .eq('last_sent_local_date', localDate);
          if (releaseError) {
            console.error(`Could not release failed reminder claim for ${row.endpoint}:`, releaseError.message);
          }
          console.error(`Push delivery failed for ${row.endpoint}:`, error);
          failed += 1;
        }
      }
    }

    return NextResponse.json({ ok: failed === 0, sent, removed, failed, skipped }, { status: failed ? 500 : 200 });
  } catch (error) {
    console.error('Daily reminder run failed:', error);
    return NextResponse.json({ error: 'Daily reminder run failed.' }, { status: 500 });
  }
}
