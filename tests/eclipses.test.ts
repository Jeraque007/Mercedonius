/**
 * Tests for the NASA eclipse catalogue and the functions built on it.
 *
 * Run: npx tsx --test tests/eclipses.test.ts
 *
 * Covers: catalogue completeness (every year 2021–2040 has 4–7 eclipses),
 * each eclipse falling at new moon (solar) or full moon (lunar) by the app's
 * own moon model, which catches copying mistakes in dates, TD→UTC
 * conversion, per-day lookup and the empty result outside the catalogue.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { NASA_ECLIPSES } from '../lib/eclipse-catalogue';
import {
  getEclipses,
  getNextEclipse,
  getAstronomicalEventsForDate,
  isEclipseYearCovered,
  eclipseName,
  tdToUtc,
} from '../lib/eclipses';
import { getMoonPhase } from '../lib/astronomy/moon-internal';
import { getCalendarDayWithAstronomy } from '../lib/astronomy/calendar-day-astronomy';

const SYNODIC = 29.530588;

describe('NASA eclipse catalogue', () => {
  test('holds 44 solar and 45 lunar eclipses, sorted by time', () => {
    assert.equal(NASA_ECLIPSES.filter((e) => e.kind === 'solar').length, 44);
    assert.equal(NASA_ECLIPSES.filter((e) => e.kind === 'lunar').length, 45);
    for (let i = 1; i < NASA_ECLIPSES.length; i++) {
      assert.ok(NASA_ECLIPSES[i - 1].td < NASA_ECLIPSES[i].td, NASA_ECLIPSES[i].td);
    }
  });

  test('every year 2021–2040 has between 4 and 7 eclipses', () => {
    for (let y = 2021; y <= 2040; y++) {
      const n = getEclipses(y).length;
      assert.ok(n >= 4 && n <= 7, `${y}: ${n}`);
    }
  });

  test('solar eclipses fall at new moon and lunar eclipses at full moon', () => {
    for (const e of NASA_ECLIPSES) {
      const age = getMoonPhase(tdToUtc(e.td)).ageDays;
      const fromTarget =
        e.kind === 'solar'
          ? Math.min(age, SYNODIC - age)
          : Math.abs(age - SYNODIC / 2);
      assert.ok(fromTarget < 1.2, `${e.kind} ${e.td}: moon age ${age.toFixed(2)} d`);
    }
  });

  test('magnitudes agree with the eclipse type', () => {
    for (const e of NASA_ECLIPSES) {
      if (e.kind === 'solar') {
        if (e.type === 'total' || e.type === 'hybrid') assert.ok(e.magnitude >= 1, e.td);
        if (e.type === 'annular' || e.type === 'partial') assert.ok(e.magnitude < 1, e.td);
        assert.equal(e.centralDurationSeconds === null, e.type === 'partial', e.td);
      } else {
        if (e.type === 'total') assert.ok(e.magnitude >= 1 && e.totalDurationSeconds != null, e.td);
        if (e.type === 'partial') assert.ok(e.magnitude > 0 && e.magnitude < 1, e.td);
        if (e.type === 'penumbral') assert.ok(e.magnitude < 0, e.td);
      }
    }
  });
});

describe('eclipse lookups', () => {
  test('TD is converted to UTC by subtracting 70 seconds', () => {
    assert.equal(tdToUtc('2026-08-12T17:47:05').toISOString(), '2026-08-12T17:45:55.000Z');
  });

  test('2026 has the four NASA eclipses', () => {
    const list = getEclipses(2026).map((e) => `${e.date.toISOString().slice(0, 10)} ${eclipseName(e)}`);
    assert.deepEqual(list, [
      '2026-02-17 Annular Solar Eclipse',
      '2026-03-03 Total Lunar Eclipse',
      '2026-08-12 Total Solar Eclipse',
      '2026-08-28 Partial Lunar Eclipse',
    ]);
  });

  test('the eclipse day carries a catalogue event; the next day does not', () => {
    const events = getAstronomicalEventsForDate(new Date(Date.UTC(2027, 7, 2, 0, 0)));
    assert.equal(events.length, 1);
    assert.equal(events[0].type, 'solar_eclipse');
    assert.equal(events[0].label, 'Total Solar Eclipse');
    assert.equal(events[0].provenance, 'catalogue');
    assert.match(events[0].detail ?? '', /totality 6m 23s/);
    assert.equal(getAstronomicalEventsForDate(new Date(Date.UTC(2027, 7, 3))).length, 0);
  });

  test('ordinary full and new moons are no longer reported as eclipses', () => {
    // Full moon 2026-12-24 and new moon 2026-12-09: no eclipse on either.
    assert.equal(getAstronomicalEventsForDate(new Date(Date.UTC(2026, 11, 24))).length, 0);
    assert.equal(getAstronomicalEventsForDate(new Date(Date.UTC(2026, 11, 9))).length, 0);
  });

  test('day astronomy reports the eclipse status for that day', () => {
    assert.equal(getCalendarDayWithAstronomy(new Date(Date.UTC(2026, 7, 12, 12)), 'UTC').eclipseStatus, 'solar');
    assert.equal(getCalendarDayWithAstronomy(new Date(Date.UTC(2026, 2, 3, 12)), 'UTC').eclipseStatus, 'lunar');
    assert.equal(getCalendarDayWithAstronomy(new Date(Date.UTC(2026, 11, 24, 12)), 'UTC').eclipseStatus, 'none');
  });

  test('next eclipse after Christmas 2026 is the annular eclipse of 6 Feb 2027', () => {
    const next = getNextEclipse(new Date(Date.UTC(2026, 11, 25)));
    assert.ok(next);
    assert.equal(next.date.toISOString().slice(0, 10), '2027-02-06');
    assert.equal(eclipseName(next), 'Annular Solar Eclipse');
  });

  test('years outside the catalogue return nothing instead of guesses', () => {
    assert.deepEqual(getEclipses(2019), []);
    assert.deepEqual(getEclipses(2045), []);
    assert.equal(isEclipseYearCovered(2045), false);
    assert.equal(isEclipseYearCovered(2030), true);
    assert.equal(getNextEclipse(new Date(Date.UTC(2041, 0, 1))), null);
  });
});
