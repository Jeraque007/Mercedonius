/**
 * Seasonal Instants — COMPUTED, not tabulated (redesign Point 4)
 * ==============================================================
 *
 * An equinox/solstice is defined by the instant the Sun's apparent
 * ecliptic longitude λ crosses 0° / 90° / 180° / 270°. The yearly instants
 * come from NASA JPL's DE440 for 2000–2050 (data/seasonal-instants.ts) and
 * from Meeus ch. 27 otherwise (within about 2.5 minutes of DE440, 1850–2149).
 * findSolarLongitudeCrossing() solves any other longitude by bisection on
 * λ(t) (Meeus ch. 25 model, good to several minutes).
 *
 * Replaces the former fixed "noon UTC on Mar 20/Jun 21/…" placeholders —
 * every event carries provenance 'live' and the exact computed time.
 */

import { getSunEclipticPosition } from './sun';
import { normalizeDegrees } from './coordinates';
import type { AstronomicalEvent } from './types';
import { JPL_SEASONAL_INSTANTS } from '../../data/seasonal-instants';
import type { DataProvenance } from '../provenance';

export interface SeasonalInstant {
  type: 'equinox' | 'solstice';
  /** Target ecliptic longitude (deg) defining the event. */
  longitudeDeg: number;
  season: string;
  label: string;
  icon: string;
  instant: Date;
}

export const SEASONAL_TARGETS: ReadonlyArray<{
  type: 'equinox' | 'solstice';
  longitudeDeg: number;
  season: string;
  label: string;
  icon: string;
}> = [
  { type: 'equinox', longitudeDeg: 0, season: 'Spring', label: 'Vernal Equinox (Spring)', icon: '🌍' },
  { type: 'solstice', longitudeDeg: 90, season: 'Summer', label: 'Summer Solstice (Summer)', icon: '☀️' },
  { type: 'equinox', longitudeDeg: 180, season: 'Autumn', label: 'Autumnal Equinox (Autumn)', icon: '🌍' },
  { type: 'solstice', longitudeDeg: 270, season: 'Winter', label: 'Winter Solstice (Winter)', icon: '☀️' },
];

/** Signed difference (−180..180] of the Sun's λ from the target. */
function lambdaDelta(instant: Date, targetDeg: number): number {
  return normalizeDegrees(getSunEclipticPosition(instant).longitudeDeg - targetDeg + 180) - 180;
}

/**
 * First instant strictly after `from` at which λ crosses `targetDeg`
 * (ascending), searched within `windowDays`. Returns null when no crossing
 * lies inside the window.
 *
 * λ advances ≈0.986°/day, so the crossing is first ESTIMATED from the
 * forward angular offset to the target, then bisected over a ±15-day
 * neighbourhood of that estimate (≈±15° — far inside the ±180° wrap-free
 * range). NOTE: a naive full-window end check cannot work for windows ≥
 * 1 year — λ wraps back to its starting sign by the window's end, which
 * silently returned null for every seasonal instant.
 */
export function findSolarLongitudeCrossing(
  targetDeg: number,
  from: Date,
  windowDays: number
): Date | null {
  const DAY_MS = 86400000;
  const fromMs = from.getTime();

  // Forward angular offset to the target (0 ≤ offset < 360).
  const offsetDeg = normalizeDegrees(targetDeg - getSunEclipticPosition(from).longitudeDeg);

  // Rough arrival estimate at the mean solar rate (0.9856°/day); the real
  // rate deviates by at most a few days over half an orbit.
  const estimateMs = fromMs + (offsetDeg / 0.9856) * DAY_MS;

  // ±15-day search window around the estimate, clamped to [from, from+window].
  const lo = Math.max(fromMs, estimateMs - 15 * DAY_MS);
  const hi = Math.min(estimateMs + 15 * DAY_MS, fromMs + windowDays * DAY_MS);
  if (hi <= lo) return null; // estimate lies outside the allowed window

  // Require a sign change inside the window; otherwise the crossing has
  // already passed (d0 ≥ 0) or is not reached within windowDays (d1 < 0).
  let low = lo;
  let high = hi;
  const d0 = lambdaDelta(new Date(low), targetDeg);
  const d1 = lambdaDelta(new Date(high), targetDeg);
  if (d0 >= 0 || d1 < 0) return null;

  // Bisect: λ increases monotonically ⇒ delta crosses zero once.
  for (let i = 0; i < 40 && high - low > 250; i++) {
    const mid = (low + high) / 2;
    if (lambdaDelta(new Date(mid), targetDeg) < 0) low = mid;
    else high = mid;
  }
  return new Date((low + high) / 2);
}

// Meeus, Astronomical Algorithms, tables 27.B and 27.C (years 1000–3000).
const MEAN_JDE0: Record<number, readonly number[]> = {
  0: [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
  90: [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.0003],
  180: [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
  270: [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032],
};
const PERIODIC_TERMS: ReadonlyArray<readonly [number, number, number]> = [
  [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186], [182, 27.85, 445267.112],
  [156, 73.14, 45036.886], [136, 171.52, 22518.443], [77, 222.54, 65928.934], [74, 296.72, 3034.906],
  [70, 243.58, 9037.513], [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
  [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417], [18, 155.12, 67555.328],
  [17, 288.79, 4562.452], [16, 198.04, 62894.029], [14, 199.76, 31436.921], [12, 95.39, 14577.848],
  [12, 287.11, 31931.756], [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074],
];
/** Terrestrial Time minus Universal Time in seconds; values between years are interpolated. */
const DELTA_T_TABLE: ReadonlyArray<readonly [number, number]> = [
  [1799, 18.7], [1820, 16.5], [1840, 7.6], [1860, 9], [1870, 2.4], [1880, -3.2], [1890, -3.9], [1900, -2],
  [1910, 11.1], [1920, 21.6], [1940, 24.4], [1960, 33.1], [1970, 39.9], [1980, 50.5], [1990, 56.9],
  [2000, 63.8], [2010, 66.1], [2020, 69.4], [2030, 69.1], [2050, 71.4], [2075, 80.4], [2100, 95.9],
  [2150, 146.3], [2201, 223.4],
];

function deltaTSeconds(year: number): number {
  const last = DELTA_T_TABLE.length - 1;
  if (year <= DELTA_T_TABLE[0][0]) return DELTA_T_TABLE[0][1];
  if (year >= DELTA_T_TABLE[last][0]) return DELTA_T_TABLE[last][1];
  const i = DELTA_T_TABLE.findIndex(([y]) => y > year);
  const [y0, d0] = DELTA_T_TABLE[i - 1];
  const [y1, d1] = DELTA_T_TABLE[i];
  return d0 + ((d1 - d0) * (year - y0)) / (y1 - y0);
}

/** Equinox or solstice of a Gregorian year, to the nearest minute as almanacs print it. */
function seasonalInstant(year: number, longitudeDeg: number): Date {
  const exact = JPL_SEASONAL_INSTANTS[year]?.[longitudeDeg / 90];
  if (exact) return new Date(`${year}-${exact}:00Z`);

  const rad = Math.PI / 180;
  const y = (year - 2000) / 1000;
  const jde0 = MEAN_JDE0[longitudeDeg].reduce((sum, c, power) => sum + c * y ** power, 0);
  const T = (jde0 - 2451545) / 36525;
  const W = (35999.373 * T - 2.47) * rad;
  const lambda = 1 + 0.0334 * Math.cos(W) + 0.0007 * Math.cos(2 * W);
  const S = PERIODIC_TERMS.reduce((sum, [a, b, c]) => sum + a * Math.cos((b + c * T) * rad), 0);
  const jde = jde0 + (0.00001 * S) / lambda;
  const ms = (jde - 2440587.5) * 86400000 - deltaTSeconds(year) * 1000;
  const rounded = new Date(Math.round(ms / 60000) * 60000);
  // The March equinox's UTC date starts the year, so rounding must never move it to the next day.
  return rounded.getUTCDate() === new Date(ms).getUTCDate() ? rounded : new Date(Math.floor(ms / 60000) * 60000);
}

const SEASONAL_CACHE = new Map<number, SeasonalInstant[]>();

/** All four seasonal instants of a Gregorian year — live-computed, cached per year. */
export function getSeasonalInstants(year: number): SeasonalInstant[] {
  const cached = SEASONAL_CACHE.get(year);
  if (cached) return cached;

  const results: SeasonalInstant[] = SEASONAL_TARGETS.map((target) => ({
    ...target,
    instant: seasonalInstant(year, target.longitudeDeg),
  }));
  results.sort((a, b) => a.instant.getTime() - b.instant.getTime());
  SEASONAL_CACHE.set(year, results);
  return results;
}

/** Earliest seasonal instant at or after `after` (searches ±2 years). */
export function nextSeasonalInstant(after: Date): SeasonalInstant | null {
  let best: SeasonalInstant | null = null;
  for (let dy = -1; dy <= 2; dy++) {
    for (const s of getSeasonalInstants(after.getUTCFullYear() + dy)) {
      if (s.instant.getTime() >= after.getTime() && (!best || s.instant < best.instant)) {
        best = s;
      }
    }
  }
  return best;
}

/** Format helper: "2026-03-20 14:46 UTC" for event details. */
export function formatUtcInstant(instant: Date): string {
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${instant.getUTCFullYear()}-${p(instant.getUTCMonth() + 1)}-${p(instant.getUTCDate())} ` +
    `${p(instant.getUTCHours())}:${p(instant.getUTCMinutes())} UTC`;
}

/** Tag the shared AstronomicalEvent shape from computed seasonal instants. */
export function seasonalInstantToEvent(s: SeasonalInstant): AstronomicalEvent {
  const provenance: DataProvenance = 'live';
  return {
    type: s.type,
    date: s.instant,
    utcTime: s.instant.getTime(),
    label: s.label,
    icon: s.icon,
    isMajor: true,
    provenance,
    detail: `Computed λ = ${s.longitudeDeg}° crossing · ${formatUtcInstant(s.instant)} · ${s.season}`,
  };
}

// ── Hemisphere display helpers ────────────────────────────────────────────
// The engine computes seasons on the ASTRONOMICAL (northern) convention:
// λ=0 opens "Spring", λ=90 opens "Summer", and so on. South of the equator
// the seasons are mirrored, so the DISPLAY layer flips the names while the
// instants themselves stay identical. (An explicit observer latitude should
// decide the hemisphere; a time-zone heuristic stands in when it is unknown.)

/** Flip a northern-convention season name for a southern-hemisphere observer. */
export function seasonForHemisphere(season: string, isSouthernHemisphere: boolean): string {
  if (!isSouthernHemisphere) return season;
  switch (season) {
    case 'Spring': return 'Autumn';
    case 'Autumn': return 'Spring';
    case 'Summer': return 'Winter';
    case 'Winter': return 'Summer';
    default: return season;
  }
}

/** Display label + season for a seasonal instant in the observer's hemisphere. */
export function seasonalDisplayForHemisphere(
  instant: SeasonalInstant,
  isSouthernHemisphere: boolean
): { label: string; season: string } {
  if (!isSouthernHemisphere) return { label: instant.label, season: instant.season };
  const southernLabel: Record<string, string> = {
    'Vernal Equinox (Spring)': 'Autumnal Equinox (Autumn)', // March equinox: autumn begins in the south
    'Autumnal Equinox (Autumn)': 'Vernal Equinox (Spring)', // September equinox: spring begins in the south
    'Summer Solstice (Summer)': 'Winter Solstice (Winter)', // June solstice: winter in the south
    'Winter Solstice (Winter)': 'Summer Solstice (Summer)', // December solstice: summer in the south
  };
  return {
    label: southernLabel[instant.label] ?? instant.label,
    season: seasonForHemisphere(instant.season, true),
  };
}

/**
 * Heuristic: is this IANA time zone south of the equator? Used only when an
 * explicit observer latitude is unknown (a latitude always wins). This is a
 * curated list of canonical zones whose land area is in the southern
 * hemisphere — not a geocoder, just the common observer regions.
 */
const SOUTHERN_TZ_EXACT: ReadonlySet<string> = new Set([
  'Africa/Johannesburg', 'Africa/Windhoek', 'Africa/Maputo', 'Africa/Harare',
  'Africa/Lusaka', 'Africa/Blantyre', 'Africa/Gaborone', 'Africa/Maseru',
  'Africa/Mbabane', 'Africa/Dar_es_Salaam', 'Africa/Nairobi', 'Africa/Kigali',
  'Africa/Bujumbura', 'Africa/Lubumbashi', 'Africa/Kinshasa', 'Africa/Brazzaville',
  'America/Sao_Paulo', 'America/Bahia', 'America/Belem', 'America/Fortaleza',
  'America/Maceio', 'America/Recife', 'America/Araguaina', 'America/Manaus',
  'America/Campo_Grande', 'America/Cuiaba', 'America/Boa_Vista', 'America/Rio_Branco',
  'America/Santarem', 'America/Santiago', 'America/Montevideo', 'America/La_Paz',
  'America/Asuncion', 'America/Guayaquil', 'America/Easter', 'Pacific/Easter',
  'Pacific/Auckland', 'Pacific/Chatham', 'Pacific/Fiji', 'Pacific/Guadalcanal',
  'Pacific/Port_Moresby', 'Pacific/Norfolk', 'Pacific/Noumea', 'Pacific/Tongatapu',
  'Indian/Antananarivo', 'Indian/Mauritius', 'Indian/Reunion', 'Indian/Comoro',
  'Indian/Mayotte',
]);

const SOUTHERN_TZ_PREFIXES: readonly string[] = [
  'Australia/', 'Antarctica/', 'America/Argentina/',
];

export function isLikelySouthernTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  if (SOUTHERN_TZ_EXACT.has(timeZone)) return true;
  return SOUTHERN_TZ_PREFIXES.some((p) => timeZone.startsWith(p));
}