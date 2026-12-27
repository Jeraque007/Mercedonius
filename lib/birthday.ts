/**
 * Birthday email: which day it is due and what it says. Pure helpers; sending
 * is in app/api/cron/birthday-emails/route.ts.
 */

import { weekdayOfGregorian, gregorianToMercedonius, isValidMercedoniusDate, mercedoniusToGregorian, isGregorianLeapYear, type GregorianDate } from './mercedonius/engine';
import { formatMercedoniusDate } from './date-utils';
import { DAYS_OF_WEEK, getGregorianMonthName } from './month-config';

/** "YYYY-MM-DD" → date parts. */
export function parseIsoDate(iso: string): GregorianDate {
  const [year, month, day] = iso.split('-').map(Number);
  return { year, month, day };
}

/** Month and day as one number, e.g. 14 March → 314 (the database column birth_month_day). */
export function monthDay(d: GregorianDate): number {
  return d.month * 100 + d.day;
}

/** Birthdays kept on this local date. People born on 29 February get 28 February in ordinary years. */
export function birthdaysOn(today: GregorianDate): number[] {
  const key = monthDay(today);
  return key === 228 && !isGregorianLeapYear(today.year) ? [228, 229] : [key];
}

function gregorianLabel(d: GregorianDate): string {
  return `${getGregorianMonthName(d.month)} ${d.day}, ${d.year}`;
}

const dayNumber = (d: GregorianDate) => Date.UTC(d.year, d.month - 1, d.day) / 86_400_000;

/**
 * This year's Gregorian date of the Mercedonius birthday: the same month and
 * day in the 13-month calendar, nearest to today. Null for someone born on a
 * Leap Day when no Leap Day is near.
 */
export function mercedoniusBirthdayNear(born: GregorianDate, today: GregorianDate): GregorianDate | null {
  const birth = gregorianToMercedonius(born);
  const thisYear = gregorianToMercedonius(today).year;
  let best: GregorianDate | null = null;
  for (const year of [thisYear - 1, thisYear, thisYear + 1]) {
    const candidate = { ...birth, year };
    if (!isValidMercedoniusDate(candidate)) continue;
    const g = mercedoniusToGregorian(candidate);
    if (!best || Math.abs(dayNumber(g) - dayNumber(today)) < Math.abs(dayNumber(best) - dayNumber(today))) best = g;
  }
  return best && Math.abs(dayNumber(best) - dayNumber(today)) <= 7 ? best : null;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface BirthdayMessage {
  subject: string;
  text: string;
  html: string;
}

export function birthdayMessage(born: GregorianDate, today: GregorianDate, site: string, stopUrl: string): BirthdayMessage {
  const lines = [`Today is ${formatMercedoniusDate(gregorianToMercedonius(today))} (${gregorianLabel(today)}).`];
  try {
    lines.push(
      `You were born on ${formatMercedoniusDate(gregorianToMercedonius(born))}, a ${DAYS_OF_WEEK[weekdayOfGregorian(born)]}.`,
    );
    const near = mercedoniusBirthdayNear(born, today);
    if (near) {
      lines.push(
        dayNumber(near) === dayNumber(today)
          ? 'This year your birthday falls on the same day in both calendars.'
          : `In the 13-month calendar, your birthday this year is ${gregorianLabel(near)}.`,
      );
    }
  } catch (error) {
    // Birth years before 1800 are outside the calendar's range: send the greeting alone.
    if (!(error instanceof RangeError)) throw error;
  }
  const why = 'You get this email once a year because you saved your birth date in Mercedonius.';

  return {
    subject: 'Happy birthday from Mercedonius',
    text: [
      'Happy birthday!', ...lines, `Open Mercedonius: ${site}`, '', why, `Stop birthday emails: ${stopUrl}`, `Privacy policy: ${site}/privacy`,
    ].join('\n\n'),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:24px 12px;background:#0a0a12">
<table role="presentation" align="center" width="100%" style="max-width:480px;margin:0 auto;background:#101a38;border:1px solid #d4af37;border-radius:14px;font-family:Arial,sans-serif">
<tr><td style="padding:32px 28px;text-align:center;color:#f5ecd2;font-size:17px;line-height:1.55">
<img src="${escapeHtml(site)}/icons/icon-192.png" width="96" height="96" alt="" style="display:block;margin:0 auto 16px">
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:30px;color:#f8dc84">Happy birthday!</h1>
${lines.map((l) => `<p style="margin:0 0 12px">${escapeHtml(l)}</p>`).join('\n')}
<p style="margin:24px 0 0"><a href="${escapeHtml(site)}" style="display:inline-block;padding:12px 22px;background:#d4af37;color:#0a0a12;font-weight:bold;text-decoration:none;border-radius:8px">Open Mercedonius</a></p>
</td></tr></table>
<p style="max-width:480px;margin:16px auto 0;text-align:center;font-family:Arial,sans-serif;font-size:13px;line-height:1.5;color:#b8c0d0">${why}<br>
<a href="${escapeHtml(stopUrl)}" style="color:#f8dc84">Stop birthday emails</a> · <a href="${escapeHtml(site)}/privacy" style="color:#f8dc84">Privacy policy</a></p>
</body></html>`,
  };
}
