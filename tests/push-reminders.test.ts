import assert from 'node:assert/strict';
import test from 'node:test';
import { getLocalDate } from '../lib/push-reminder-time';

test('daily reminder scheduling uses the subscriber time zone', () => {
  const localDate = getLocalDate(
    new Date('2026-10-30T06:00:00.000Z'),
    'Africa/Johannesburg'
  );
  assert.equal(localDate, '2026-10-30');
});

test('daily reminder scheduling handles a local date boundary', () => {
  const localDate = getLocalDate(
    new Date('2026-10-30T07:00:00.000Z'),
    'America/Los_Angeles'
  );
  assert.equal(localDate, '2026-10-30');
});

test('daily reminder scheduling rejects an unknown time zone', () => {
  assert.throws(() => getLocalDate(new Date(), 'Not/A_Time_Zone'), RangeError);
});
