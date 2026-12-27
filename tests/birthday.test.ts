import test from 'node:test';
import assert from 'node:assert/strict';
import { birthdayMessage, birthdaysOn, mercedoniusBirthdayNear, parseIsoDate } from '../lib/birthday';
import { gregorianToMercedonius } from '../lib/mercedonius/engine';

const d = parseIsoDate;
const SITE = 'https://example.org';

test('29 February birthdays are kept on 28 February in ordinary years', () => {
  assert.deepEqual(birthdaysOn(d('2027-02-28')), [228, 229]);
  assert.deepEqual(birthdaysOn(d('2028-02-28')), [228]);
  assert.deepEqual(birthdaysOn(d('2028-02-29')), [229]);
  assert.deepEqual(birthdaysOn(d('2027-03-14')), [314]);
});

test('the 13-month birthday keeps its month and day and stays close to the Gregorian one', () => {
  for (const born of ['1990-05-05', '1984-03-19', '1984-03-21', '1971-12-27', '2000-02-29']) {
    for (let year = 2027; year < 2035; year++) {
      const today = d(`${year}${born.slice(4) === '-02-29' ? '-02-28' : born.slice(4)}`);
      const g = mercedoniusBirthdayNear(d(born), today);
      const birth = gregorianToMercedonius(d(born));
      if (!g) {
        assert.equal(birth.month, 0, `${born} in ${year}`);
        continue;
      }
      const m = gregorianToMercedonius(g);
      assert.deepEqual([m.month, m.day], [birth.month, birth.day]);
    }
  }
});

test('the email gives both dates, the reason and a way to stop', () => {
  const m = birthdayMessage(d('1990-05-05'), d('2027-05-05'), SITE, `${SITE}/stop?u=1&k=2`);
  assert.match(m.text, /Happy birthday!/);
  assert.match(m.text, /2780 AUC \(May 5, 2027\)/);
  assert.match(m.text, /born on .+ AUC, a Saturday/);
  assert.ok(m.text.includes(`${SITE}/stop?u=1&k=2`));
  assert.ok(m.html.includes('/stop?u=1&amp;k=2'));
  assert.ok(m.html.includes('/privacy'));
});

test('a birth year outside the calendar still gets a greeting', () => {
  const m = birthdayMessage(d('1700-05-05'), d('2027-05-05'), SITE, SITE);
  assert.match(m.text, /Happy birthday!/);
  assert.ok(!m.text.includes('You were born'));
});
