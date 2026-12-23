import { MONTH_NAMES } from '../month-config';
import {
  aucYearForGregorianDate,
  mercedoniusToGregorian,
  isMercedoniusLeapYear,
} from './engine';

const DAYS_PER_NAMED_MONTH = 28;
const FEED_PAST_YEARS = 2;
const FEED_FUTURE_YEARS = 5;

function escapeIcalText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function foldIcalLine(line: string): string {
  const folded: string[] = [];
  let segment = '';
  let segmentBytes = 0;

  for (const character of line) {
    const characterBytes = Buffer.byteLength(character, 'utf8');
    if (segmentBytes + characterBytes > 75) {
      folded.push(segment);
      segment = ` ${character}`;
      segmentBytes = 1 + characterBytes;
    } else {
      segment += character;
      segmentBytes += characterBytes;
    }
  }
  folded.push(segment);
  return folded.join('\r\n');
}

function icalDate(date: { year: number; month: number; day: number }): string {
  return `${String(date.year).padStart(4, '0')}${String(date.month).padStart(2, '0')}${String(date.day).padStart(2, '0')}`;
}

function eventForDate(aucYear: number, month: number, day: number, stamp: string): string[] {
  const date = mercedoniusToGregorian({ year: aucYear, month, day });
  const monthName = month === 0 ? (day === 1 ? 'Year Day' : 'Leap Day') : MONTH_NAMES[month - 1];
  const summary = month === 0
    ? `${monthName}, ${aucYear} AUC`
    : `${monthName} ${day}, ${aucYear} AUC`;
  const uid = `mercedonius-${aucYear}-${month}-${day}@sae963.com`;

  return [
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icalDate(date)}`,
    `DTEND;VALUE=DATE:${icalDate(nextGregorianDate(date))}`,
    `SUMMARY:${escapeIcalText(summary)}`,
    `DESCRIPTION:${escapeIcalText(`Mercedonius 13-month calendar date: ${summary}.`)}`,
    'END:VEVENT',
  ];
}

function nextGregorianDate(date: { year: number; month: number; day: number }) {
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day + 1));
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

export function createMercedoniusIcal(now = new Date()): string {
  const startYear = aucYearForGregorianDate({
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
    day: now.getUTCDate(),
  }) - FEED_PAST_YEARS;
  const endYear = startYear + FEED_PAST_YEARS + FEED_FUTURE_YEARS;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'PRODID:-//Mercedonius//13-Month Calendar//EN',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcalText('Mercedonius 13-Month Calendar')}`,
    `X-WR-CALDESC:${escapeIcalText('Mercedonius 13-month calendar dates, including Intercalaris and year-boundary days. Dates are placed on their corresponding phone-calendar days; no separate Gregorian events are included.')}`,
  ];

  for (let aucYear = startYear; aucYear <= endYear; aucYear += 1) {
    for (let month = 1; month <= MONTH_NAMES.length; month += 1) {
      for (let day = 1; day <= DAYS_PER_NAMED_MONTH; day += 1) {
        lines.push(...eventForDate(aucYear, month, day, stamp));
      }
    }
    lines.push(...eventForDate(aucYear, 0, 1, stamp));
    if (isMercedoniusLeapYear(aucYear)) {
      lines.push(...eventForDate(aucYear, 0, 2, stamp));
    }
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(foldIcalLine).join('\r\n')}\r\n`;
}
