/**
 * Internal Moon Position Calculations
 *
 * Contains the low-level algorithms for lunar phase, ecliptic position,
 * and distance calculations.
 */

import { deg2rad, rad2deg, normalizeDegrees, eclipticToEquatorial } from './coordinates';

/** Mean lunar cycle (synodic month) in days */
export const LUNAR_CYCLE_DAYS = 29.530588853;


/** J2000 JD constant */
export const J2000_JD_CMD = 2451545.0;

/**
 * Moon's phase from its real position relative to the Sun.
 *
 * The elongation (Moon's longitude minus the Sun's) gives the phase:
 * 0° new, 90° first quarter, 180° full, 270° last quarter. Each of the
 * eight names covers 45° centred on its point, so "Full Moon" means within
 * about 1.8 days either side of the exact full moon. Illumination is the
 * lit fraction of the disc, (1 − cos ψ) / 2, where ψ is the true angular
 * distance between Moon and Sun (latitude included).
 */
export function getMoonPhase(date: Date): { phase: string; illumination: number; ageDays: number; icon: string; name: string } {
  const moon = calcMoonEcliptic(date);
  const sunLon = apparentSunLongitude(date);
  const elongation = normalizeDegrees(moon.longitudeDeg - sunLon);

  const cosPsi = Math.cos(deg2rad(moon.latitudeDeg)) * Math.cos(deg2rad(elongation));
  const illumination = 50 * (1 - cosPsi);
  const ageDays = (elongation / 360) * LUNAR_CYCLE_DAYS;
  const phaseIndex = Math.floor(normalizeDegrees(elongation + 22.5) / 45) % 8;

  const PHASES = [
    { name: 'New Moon', icon: '🌑' },
    { name: 'Waxing Crescent', icon: '🌒' },
    { name: 'First Quarter', icon: '🌓' },
    { name: 'Waxing Gibbous', icon: '🌔' },
    { name: 'Full Moon', icon: '🌕' },
    { name: 'Waning Gibbous', icon: '🌖' },
    { name: 'Last Quarter', icon: '🌗' },
    { name: 'Waning Crescent', icon: '🌘' },
  ];

  return {
    phase: PHASES[phaseIndex].name,
    illumination: Math.round(illumination * 10) / 10,
    ageDays: Math.round(ageDays * 10) / 10,
    icon: PHASES[phaseIndex].icon,
    name: PHASES[phaseIndex].name,
  };
}

/**
 * Sun's apparent ecliptic longitude (Meeus ch. 25, low precision), kept
 * here so the Moon module needs no import from sun.ts (which imports this
 * module).
 */
function apparentSunLongitude(date: Date): number {
  const T = (date.getTime() / 86400000 + 2440587.5 - J2000_JD_CMD) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = deg2rad(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const C =
    Math.sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * M) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * M) * 0.000289;
  const omega = deg2rad(125.04 - 1934.136 * T);
  return normalizeDegrees(L0 + C - 0.00569 - 0.00478 * Math.sin(omega));
}

/** TT − UT in seconds, close enough for 2000–2050 (about 64–75 s). */
const DELTA_T_SECONDS = 69;

// Periodic terms of Meeus, "Astronomical Algorithms" (2nd ed.), ch. 47,
// tables 47.A and 47.B: multiples of D, M, M', F and the coefficient
// (longitude in 1e-6 degree, distance in 1e-3 km, latitude in 1e-6 degree).
// Terms with |coefficient| below about 500 (longitude/latitude) are left
// out; the truncation error is a few hundredths of a degree at most.
type Term = [number, number, number, number, number];

const LONGITUDE_TERMS: Term[] = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314],
  [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332],
  [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322],
  [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034],
  [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888], [2, 1, 0, 0, -6766],
  [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665],
  [0, 1, -2, 0, -2689], [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390],
  [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236], [0, 1, 2, 0, -2120],
  [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
  [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110],
  [3, 0, -1, 0, -892], [2, 1, 1, 0, -810], [4, -1, -2, 0, 759],
  [0, 2, -1, 0, -713], [2, 2, -1, 0, -700], [2, 1, -2, 0, 691],
  [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537],
  [4, -1, 0, 0, 520], [1, 0, -2, 0, -487],
];

const DISTANCE_TERMS: Term[] = [
  [0, 0, 1, 0, -20905355], [2, 0, -1, 0, -3699111], [2, 0, 0, 0, -2955968],
  [0, 0, 2, 0, -569925], [0, 1, 0, 0, 48888], [0, 0, 0, 2, -3149],
  [2, 0, -2, 0, 246158], [2, -1, -1, 0, -152138], [2, 0, 1, 0, -170733],
  [2, -1, 0, 0, -204586], [0, 1, -1, 0, -129620], [1, 0, 0, 0, 108743],
  [0, 1, 1, 0, 104755], [2, 0, 0, -2, 10321], [0, 0, 1, -2, 79661],
  [4, 0, -1, 0, -34782], [0, 0, 3, 0, -23210], [4, 0, -2, 0, -21636],
  [2, 1, -1, 0, 24208], [2, 1, 0, 0, 30824], [1, 0, -1, 0, -8379],
  [1, 1, 0, 0, -16675], [2, -1, 1, 0, -12831], [2, 0, 2, 0, -10445],
  [4, 0, 0, 0, -11650], [2, 0, -3, 0, 14403], [0, 1, -2, 0, -7003],
  [2, -1, -2, 0, 10056], [1, 0, 1, 0, 6322], [2, -2, 0, 0, -9884],
  [0, 1, 2, 0, 5751], [2, -2, -1, 0, -4950], [2, 0, 1, -2, 4130],
  [4, -1, -1, 0, -3958], [3, 0, -1, 0, 3258], [2, 1, 1, 0, 2616],
  [4, -1, -2, 0, -1897], [0, 2, -1, 0, -2117], [2, 2, -1, 0, 2354],
  [4, 0, 1, 0, -1423], [0, 0, 4, 0, -1117], [4, -1, 0, 0, -1571],
  [1, 0, -2, 0, -1739],
];

const LATITUDE_TERMS: Term[] = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693],
  [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271],
  [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266],
  [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463],
  [2, -1, 0, 1, 2211], [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870],
  [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794], [0, 0, 0, 3, -1749],
  [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
  [0, 1, 1, -1, -1410], [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335],
  [0, 0, 3, 1, 1107], [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833],
];

/**
 * Moon's geocentric ecliptic longitude and latitude (degrees, mean equinox
 * of date) and distance (km), from Meeus ch. 47. Accurate to roughly
 * 0.01°–0.02° in longitude, which puts phase instants within a few minutes.
 */
export function calcMoonEcliptic(date: Date) {
  const jde = date.getTime() / 86400000 + 2440587.5 + DELTA_T_SECONDS / 86400;
  const T = (jde - J2000_JD_CMD) / 36525;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;

  const Lp = normalizeDegrees(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000);
  const D = normalizeDegrees(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000);
  const M = normalizeDegrees(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000);
  const Mp = normalizeDegrees(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000);
  const F = normalizeDegrees(93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000);
  const A1 = normalizeDegrees(119.75 + 131.849 * T);
  const A2 = normalizeDegrees(53.09 + 479264.29 * T);
  const A3 = normalizeDegrees(313.45 + 481266.484 * T);
  const E = 1 - 0.002516 * T - 0.0000074 * T2;

  const sum = (terms: Term[], fn: (x: number) => number) => {
    let total = 0;
    for (const [d, m, mp, f, coeff] of terms) {
      const eccentricity = m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E;
      total += coeff * eccentricity * fn(deg2rad(d * D + m * M + mp * Mp + f * F));
    }
    return total;
  };

  const sl =
    sum(LONGITUDE_TERMS, Math.sin) +
    3958 * Math.sin(deg2rad(A1)) +
    1962 * Math.sin(deg2rad(Lp - F)) +
    318 * Math.sin(deg2rad(A2));
  const sb =
    sum(LATITUDE_TERMS, Math.sin) -
    2235 * Math.sin(deg2rad(Lp)) +
    382 * Math.sin(deg2rad(A3)) +
    175 * Math.sin(deg2rad(A1 - F)) +
    175 * Math.sin(deg2rad(A1 + F)) +
    127 * Math.sin(deg2rad(Lp - Mp)) -
    115 * Math.sin(deg2rad(Lp + Mp));
  const sr = sum(DISTANCE_TERMS, Math.cos);

  return {
    longitudeDeg: normalizeDegrees(Lp + sl / 1e6),
    latitudeDeg: sb / 1e6,
    distanceKm: 385000.56 + sr / 1000,
  };
}

/**
 * Convert Moon's ecliptic coordinates to equatorial coordinates (returns RA/Dec).
 */
export function moonEclipticToEquatorial(longitudeDeg: number, latitudeDeg: number, jd: number) {
  // Reuse the ecliptic to equatorial conversion from coordinates module
  const { raDeg, decDeg } = eclipticToEquatorial(longitudeDeg, latitudeDeg, jd);
  return { raDeg, decDeg };
}

/**
 * Decorator: getMoonEquatorialPosition re-exports from coordinates module
 */
export function getMoonEquatorialPosition(date: Date) {
  const jd = (date.getTime() / 86400000) + 2440587.5;
  const ecliptic = calcMoonEcliptic(date);
  const { raDeg, decDeg } = eclipticToEquatorial(ecliptic.longitudeDeg, ecliptic.latitudeDeg, jd);

  return {
    raDeg,
    decDeg,
    eclipticLongitudeDeg: ecliptic.longitudeDeg,
    eclipticLatitudeDeg: ecliptic.latitudeDeg,
    distanceKm: Math.round(ecliptic.distanceKm),
  };
}
