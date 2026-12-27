import test from 'node:test';
import assert from 'node:assert/strict';
import { getLahiriAyanamsa, getSiderealSign } from '../lib/astronomy/sidereal';

const near = (actual: number, expected: number, tolerance: number) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test('Lahiri ayanamsa matches its official definition and published values', () => {
  near(getLahiriAyanamsa(new Date('1956-03-21T00:00:00Z')), 23 + 15 / 60 + 0.658 / 3600, 0.015);
  near(getLahiriAyanamsa(new Date('2000-01-01T12:00:00Z')), 23 + 51 / 60 + 11 / 3600, 0.001);
  near(getLahiriAyanamsa(new Date('2026-01-01T00:00:00Z')), 24 + 13 / 60 + 19 / 3600, 0.015);
});

test('ayanamsa grows about 50.3 arcseconds a year', () => {
  const year = getLahiriAyanamsa(new Date('2027-01-01T00:00:00Z')) - getLahiriAyanamsa(new Date('2026-01-01T00:00:00Z'));
  near(year * 3600, 50.3, 0.2);
});

test('the Sun on 27 December 2026 is in sidereal Sagittarius', () => {
  assert.equal(getSiderealSign(275.87, new Date('2026-12-27T12:00:00Z')).name, 'Sagittarius');
});

test('the Sun enters sidereal Capricorn (Makar Sankranti) on 14 January', () => {
  // Tropical longitude of the Sun at 12:00 UTC on 13 and 15 January 2026.
  assert.equal(getSiderealSign(293.2, new Date('2026-01-13T12:00:00Z')).name, 'Sagittarius');
  assert.equal(getSiderealSign(295.2, new Date('2026-01-15T12:00:00Z')).name, 'Capricorn');
});
