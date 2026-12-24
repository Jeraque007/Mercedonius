import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { convertGregorianTo13Month, formatMercedoniusDate } from '../lib/date-utils';

/**
 * The Mercedonius date must follow the user's own calendar day, like the
 * Gregorian date and weekday shown beside it. 22 December 2026 is
 * December 26, 2779 AUC.
 */
describe('Mercedonius date follows the local calendar day', () => {
  test('Johannesburg just after midnight is already 22 December locally', () => {
    const instant = new Date('2026-12-21T23:30:00Z'); // 01:30 on 22 Dec in SAST
    assert.equal(formatMercedoniusDate(convertGregorianTo13Month(instant, 'Africa/Johannesburg')), 'December 26, 2779 AUC');
  });

  test('New York in the evening is still 22 December locally', () => {
    const instant = new Date('2026-12-23T01:00:00Z'); // 20:00 on 22 Dec in EST
    assert.equal(formatMercedoniusDate(convertGregorianTo13Month(instant, 'America/New_York')), 'December 26, 2779 AUC');
  });

  test('a UTC-midnight date converts to that date when read in UTC', () => {
    const instant = new Date('2026-12-22T00:00:00Z');
    assert.equal(formatMercedoniusDate(convertGregorianTo13Month(instant, 'UTC')), 'December 26, 2779 AUC');
  });
});
