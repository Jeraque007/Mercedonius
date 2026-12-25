/**
 * Constellation band lookup + moon phase naming/illumination.
 *
 * Regression targets (from production screenshots, 2026-10-18):
 *  - the sundial's Zodiac panel showed "Sun constellation: Libra" at λ≈205°;
 *    the IAU constellation there is Virgo (Libra starts at λ 217.9°).
 *  - the Lunar panel showed "Waxing Crescent 69.9%"; illumination must be
 *    ~50% near first quarter, not ~71% (sine-of-age bug).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getSunConstellation, getSunTropicalSignForUtcDay } from '../lib/astronomy/sun';
import { getMoonPhase } from '../lib/astronomy/moon';
import { findPhaseInstant, type LunarPhaseKind } from '../lib/astronomy/lunar-phases';
import { NASA_ECLIPSES } from '../lib/eclipse-catalogue';
import { tdToUtc } from '../lib/eclipses';

const utc = (iso: string) => new Date(iso);

test('Sun constellation follows real IAU ecliptic bands (13 constellations)', () => {
  // Each date sits mid-band (≥2° from any boundary) to be robust to the
  // engine's apparent-vs-mean longitude nuances.
  const cases: Array<[string, string]> = [
    ['2026-10-18T12:00Z', 'Virgo'], // λ≈205° — the sundial-panel regression
    ['2026-11-05T12:00Z', 'Libra'],
    ['2026-11-26T12:00Z', 'Scorpius'], // narrow ~6° band (Sun spends ~6 days here)
    ['2026-12-05T12:00Z', 'Ophiuchus'],
    ['2026-12-25T12:00Z', 'Sagittarius'],
    ['2026-02-05T12:00Z', 'Capricornus'],
    ['2026-02-25T12:00Z', 'Aquarius'],
    ['2026-03-15T12:00Z', 'Pisces'],
    ['2026-04-30T12:00Z', 'Aries'],
    ['2026-05-20T12:00Z', 'Taurus'],
    ['2026-06-25T12:00Z', 'Gemini'],
    ['2026-07-30T12:00Z', 'Cancer'],
    ['2026-09-01T12:00Z', 'Leo'],
  ];
  for (const [iso, expected] of cases) {
    const { constellationResult } = getSunConstellation(utc(iso));
    assert.equal(
      constellationResult.name,
      expected,
      `${iso}: expected ${expected}, got ${constellationResult.name} (λ=${constellationResult.eclipticLongitudeDeg.toFixed(1)}°)`,
    );
  }
});

test('calendar tropical signs match the workbook UTC-day boundary convention', () => {
  const cases: Array<[string, string, string]> = [
    ['2027-03-20T00:00:00Z', '♈', 'Aries'],
    ['2027-04-19T12:00:00Z', '♈', 'Aries'],
    ['2027-04-20T12:00:00Z', '♉', 'Taurus'],
    ['2027-06-20T12:00:00Z', '♊', 'Gemini'],
    ['2027-06-21T12:00:00Z', '♋', 'Cancer'],
    ['2027-09-22T12:00:00Z', '♍', 'Virgo'],
    ['2027-09-23T12:00:00Z', '♎', 'Libra'],
    ['2027-12-21T12:00:00Z', '♐', 'Sagittarius'],
    ['2027-12-22T12:00:00Z', '♑', 'Capricorn'],
    ['2028-01-19T12:00:00Z', '♑', 'Capricorn'],
    ['2028-01-20T12:00:00Z', '♒', 'Aquarius'],
    ['2028-02-18T12:00:00Z', '♒', 'Aquarius'],
    ['2028-02-19T12:00:00Z', '♓', 'Pisces'],
  ];

  for (const [iso, icon, name] of cases) {
    const sign = getSunTropicalSignForUtcDay(utc(iso));
    assert.equal(sign.icon, icon, `${iso}: icon`);
    assert.equal(sign.name, name, `${iso}: name`);
  }
});

test('moon phase at NASA eclipses: new at every solar, full at every lunar', () => {
  for (const e of NASA_ECLIPSES) {
    const p = getMoonPhase(tdToUtc(e.td));
    if (e.kind === 'solar') {
      assert.equal(p.name, 'New Moon', e.td);
      assert.ok(p.illumination < 0.5, `${e.td}: ${p.illumination}%`);
    } else {
      assert.equal(p.name, 'Full Moon', e.td);
      assert.ok(p.illumination > 99.5, `${e.td}: ${p.illumination}%`);
    }
  }
});

test('principal phase instants match published times to within 5 minutes', () => {
  // Published UTC times (US Naval Observatory phases of the Moon).
  const cases: Array<[LunarPhaseKind, string, string]> = [
    ['new_moon', '2024-04-05T00:00Z', '2024-04-08T18:21Z'],
    ['full_moon', '2025-03-10T00:00Z', '2025-03-14T06:55Z'],
    ['new_moon', '2027-07-30T00:00Z', '2027-08-02T10:05Z'],
    ['full_moon', '2027-08-14T00:00Z', '2027-08-17T07:29Z'],
    ['full_moon', '2028-01-09T00:00Z', '2028-01-12T04:03Z'],
  ];
  for (const [kind, from, expected] of cases) {
    const found = findPhaseInstant(kind, utc(from));
    assert.ok(found, `${kind} after ${from}`);
    const minutes = Math.abs(found.getTime() - utc(expected).getTime()) / 60000;
    assert.ok(minutes <= 5, `${kind} ${expected}: off by ${minutes.toFixed(1)} min`);
  }
});

test('2026-10-18 noon: first quarter, about half lit', () => {
  // First quarter is 2026-10-18 ~16:13 UTC.
  const p = getMoonPhase(utc('2026-10-18T12:00Z'));
  assert.equal(p.name, 'First Quarter');
  assert.ok(Math.abs(p.illumination - 50) < 5, `illumination: ${p.illumination}%`);
  assert.ok(p.ageDays > 6.5 && p.ageDays < 8, `age: ${p.ageDays} d`);
});
