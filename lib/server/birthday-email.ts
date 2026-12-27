import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';
import nodemailer, { type Transporter } from 'nodemailer';

export const SITE_URL = 'https://mercedonius.sae963.com';

export class MailConfigError extends Error {}

/** The same SMTP mailbox Supabase uses for sign-in codes, set as environment variables. */
export function createMailer(env: Record<string, string | undefined> = process.env): { mailer: Transporter; from: string } {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, EMAIL_FROM } = env;
  const missing = Object.entries({ SMTP_HOST, SMTP_USER, SMTP_PASSWORD, EMAIL_FROM }).filter(([, v]) => !v?.trim()).map(([k]) => k);
  if (missing.length > 0) throw new MailConfigError(`Birthday emails need ${missing.join(', ')}.`);
  const port = Number(env.SMTP_PORT || 465);
  return {
    mailer: nodemailer.createTransport({
      host: SMTP_HOST!.trim(),
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: { user: SMTP_USER!.trim(), pass: SMTP_PASSWORD! },
      connectionTimeout: 10_000,
      socketTimeout: 20_000,
    }),
    from: EMAIL_FROM!.trim(),
  };
}

/** Proves a "stop" link came from an email we sent to this account. */
export function stopKey(userId: string): string {
  return createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY!)
    .update(`mercedonius-birthday-stop:${userId}`)
    .digest('hex');
}

export function isStopKey(userId: string, key: string): boolean {
  const expected = Buffer.from(stopKey(userId));
  const given = Buffer.from(key);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function stopUrl(userId: string): string {
  return `${SITE_URL}/api/birthday-email/stop?u=${userId}&k=${stopKey(userId)}`;
}
