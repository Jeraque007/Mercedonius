import { NextRequest, NextResponse } from 'next/server';
import { birthdayMessage, birthdaysOn, monthDay, parseIsoDate } from '@lib/birthday';
import { getLocalDate } from '@lib/push-reminder-time';
import { createServiceDatabaseClient, ServiceUnavailableError } from '@lib/server/access';
import { createMailer, MailConfigError, SITE_URL, stopUrl } from '@lib/server/birthday-email';
import { hasCronAuthorization } from '@lib/server/cron-auth';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** Stop starting new emails after this long, so a run never dies halfway through one. */
const TIME_BUDGET_MS = 35_000;

interface BirthdayRow {
  id: string;
  birth_date: string;
  time_zone: string | null;
  birthday_email_year: number | null;
}

function localDate(now: Date, timeZone: string | null): string {
  try {
    return getLocalDate(now, timeZone || 'UTC');
  } catch {
    return getLocalDate(now, 'UTC');
  }
}

/**
 * GET /api/cron/birthday-emails — daily at 06:00 UTC (vercel.json).
 * Emails everyone whose birthday is today where they live, once a year.
 */
export async function GET(req: NextRequest) {
  if (!hasCronAuthorization(req)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  try {
    const { mailer, from } = createMailer();
    const db = createServiceDatabaseClient();
    const now = new Date();
    const started = Date.now();

    // It can be yesterday, today or tomorrow somewhere in the world.
    const nearby = [-1, 0, 1].flatMap((d) =>
      birthdaysOn(parseIsoDate(new Date(now.getTime() + d * 86_400_000).toISOString().slice(0, 10))));
    const { data, error } = await db
      .from('users')
      .select('id,birth_date,time_zone,birthday_email_year')
      .eq('birthday_email', true)
      .in('birth_month_day', [...new Set(nearby)])
      .order('birthday_email_year', { ascending: true, nullsFirst: true })
      .limit(1000);
    if (error) throw new Error(`Could not load birthdays: ${error.message}`);

    let sent = 0;
    let failed = 0;
    let left = 0;
    for (const row of (data ?? []) as BirthdayRow[]) {
      const today = parseIsoDate(localDate(now, row.time_zone));
      const born = parseIsoDate(row.birth_date);
      if (!birthdaysOn(today).includes(monthDay(born)) || born.year >= today.year) continue;
      if (row.birthday_email_year === today.year) continue;
      if (Date.now() - started > TIME_BUDGET_MS) {
        left += 1;
        continue;
      }

      // Claim this year first, so two runs at once cannot both send.
      const { data: claimed, error: claimError } = await db
        .from('users')
        .update({ birthday_email_year: today.year })
        .eq('id', row.id)
        .eq('birthday_email', true)
        .or(`birthday_email_year.is.null,birthday_email_year.neq.${today.year}`)
        .select('id')
        .maybeSingle();
      if (claimError) {
        console.error('[birthday] could not claim', row.id, claimError.message);
        failed += 1;
        continue;
      }
      if (!claimed) continue;

      try {
        // The verified sign-in address, never users.email, which the account holder can edit.
        const { data: account, error: accountError } = await db.auth.admin.getUserById(row.id);
        if (accountError?.status === 404) continue; // The account was deleted.
        if (accountError) throw new Error(accountError.message);
        if (!account.user.email || !account.user.email_confirmed_at) continue;
        const stop = stopUrl(row.id);
        await mailer.sendMail({
          from,
          to: account.user.email,
          ...birthdayMessage(born, today, SITE_URL, stop),
          headers: { 'List-Unsubscribe': `<${stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        });
        sent += 1;
      } catch (sendError) {
        console.error('[birthday] could not send to', row.id, sendError instanceof Error ? sendError.message : sendError);
        failed += 1;
        await db.from('users').update({ birthday_email_year: row.birthday_email_year }).eq('id', row.id);
      }
    }
    mailer.close();
    if (left > 0) console.error('[birthday] ran out of time; not sent:', left);
    return NextResponse.json({ ok: failed + left === 0, sent, failed, left }, { status: failed + left ? 500 : 200 });
  } catch (error) {
    if (error instanceof MailConfigError || error instanceof ServiceUnavailableError) {
      console.error('[birthday]', error.message);
      return NextResponse.json({ error: 'Birthday emails are not configured.' }, { status: 503 });
    }
    console.error('[birthday] run failed:', error);
    return NextResponse.json({ error: 'Birthday email run failed.' }, { status: 500 });
  }
}
