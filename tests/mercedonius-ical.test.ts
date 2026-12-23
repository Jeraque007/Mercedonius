import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { MONTH_NAMES } from '../lib/month-config';
import {
  aucYearForGregorianDate,
  gregorianToMercedonius,
  mercedoniusYearLength,
} from '../lib/mercedonius/engine';
import { createMercedoniusIcal } from '../lib/mercedonius/ical';

describe('Mercedonius phone calendar feed', () => {
  test('contains only mapped Mercedonius dates for a rolling multi-year window', () => {
    const now = new Date('2026-10-29T00:00:00Z');
    const currentAucYear = aucYearForGregorianDate({ year: 2026, month: 10, day: 29 });
    const ical = createMercedoniusIcal(now);
    const unfolded = ical.replace(/\r\n[ \t]/g, '');
    const events = unfolded.split('BEGIN:VEVENT\r\n').slice(1);
    const expectedYears = Array.from({ length: 8 }, (_, index) => currentAucYear - 2 + index);
    const expectedEventCount = expectedYears.reduce((count, year) => count + mercedoniusYearLength(year), 0);

    assert.equal(ical.startsWith('BEGIN:VCALENDAR\r\n'), true);
    assert.equal(ical.endsWith('END:VCALENDAR\r\n'), true);
    assert.match(ical, /X-WR-CALNAME:Mercedonius 13-Month Calendar/);
    assert.doesNotMatch(ical, /RRULE:|Monthly Reading|Gregorian Calendar/i);
    assert.ok(ical.split('\r\n').every((line) => Buffer.byteLength(line, 'utf8') <= 75));
    assert.equal(events.length, expectedEventCount);

    const seenDates = new Set<string>();
    for (const event of events) {
      const start = event.match(/DTSTART;VALUE=DATE:(\d{8})/)?.[1];
      const summary = event.match(/SUMMARY:(.+)\r\n/)?.[1];
      assert.ok(start, 'each Mercedonius entry has an all-day phone-calendar date');
      assert.ok(summary, 'each entry has a Mercedonius date label');
      assert.equal(seenDates.has(start), false, `duplicate Gregorian date ${start}`);
      seenDates.add(start);

      const date = {
        year: Number(start.slice(0, 4)),
        month: Number(start.slice(4, 6)),
        day: Number(start.slice(6, 8)),
      };
      const mercedonius = gregorianToMercedonius(date);
      const expectedName = mercedonius.month === 0
        ? (mercedonius.day === 1 ? 'Year Day' : 'Leap Day')
        : MONTH_NAMES[mercedonius.month - 1];
      const expectedSummary = mercedonius.month === 0
        ? `${expectedName}, ${mercedonius.year} AUC`
        : `${expectedName} ${mercedonius.day}, ${mercedonius.year} AUC`;
      assert.equal(summary.replace(/\\([\\,;n])/g, '$1'), expectedSummary);
      assert.match(event, /DTEND;VALUE=DATE:\d{8}/);
      assert.match(event, new RegExp(`UID:mercedonius-${mercedonius.year}-${mercedonius.month}-${mercedonius.day}@`));
    }

    for (const name of MONTH_NAMES) {
      assert.ok(unfolded.includes(`SUMMARY:${name} 1\\,`));
    }
    assert.ok(unfolded.includes('SUMMARY:Intercalaris 28\\,'));
    assert.ok(unfolded.includes('SUMMARY:Year Day\\,'));
    assert.ok(unfolded.includes('SUMMARY:Leap Day\\,'));

    const monthNineDayOne = events.find((event) =>
      event.includes(`UID:mercedonius-${currentAucYear}-9-1@`)
    );
    assert.ok(monthNineDayOne, 'month 9 day 1 is present in the phone calendar feed');
    assert.match(monthNineDayOne, /DTSTART;VALUE=DATE:20261030/);
    assert.match(monthNineDayOne, /DTEND;VALUE=DATE:20261031/);
    assert.match(monthNineDayOne, /SUMMARY:November 1\\, 2779 AUC/);
  });
});
