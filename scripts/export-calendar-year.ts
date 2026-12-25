/**
 * Export one Mercedonius year, day by day, as JSON for print calendars.
 *
 *   npx tsx scripts/export-calendar-year.ts 2780 out.json
 *
 * Everything comes from the app's own engine, so a printed calendar always
 * agrees with the app: Gregorian ↔ Mercedonius dates, weekdays, the weekday
 * planet and chakra, Sun and Moon positions at 12:00 UTC, the Moon's phase,
 * and the year's events (principal moon phases, equinoxes and solstices,
 * NASA eclipses) with their UTC instants.
 */
import { writeFileSync } from 'node:fs';
import {
  gregorianToMercedonius,
  jdnToGregorian,
  mercedoniusYearLength,
  mercedoniusYearStartJDN,
  weekdayFromJDN,
  type GregorianDate,
} from '../lib/mercedonius/engine';
import { getMoonTropicalSign, getSunConstellation, getSunTropicalSignForUtcDay } from '../lib/astronomy';
import { getMoonPhase } from '../lib/astronomy/moon-internal';
import { findPhaseInstant, type LunarPhaseKind } from '../lib/astronomy/lunar-phases';
import { getSeasonalInstants } from '../lib/astronomy/seasons';
import { describeEclipse, eclipseName, getEclipses } from '../lib/eclipses';
import { WEEKDAY_REFERENCES } from '../data/astrology';
import { MONTH_NAMES } from '../lib/month-config';

const [aucArg, outPath] = process.argv.slice(2);
const AUC = Number(aucArg);
if (!Number.isInteger(AUC) || !outPath) {
  console.error('usage: npx tsx scripts/export-calendar-year.ts <AUC year> <out.json>');
  process.exit(1);
}

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SEASON_NAMES: Record<number, string> = {
  0: 'March Equinox',
  90: 'June Solstice',
  180: 'September Equinox',
  270: 'December Solstice',
};
const PHASE_NAMES: Record<LunarPhaseKind, string> = {
  new_moon: 'New Moon',
  first_quarter: 'First Quarter',
  full_moon: 'Full Moon',
  last_quarter: 'Last Quarter',
};

const iso = (g: GregorianDate) =>
  `${g.year}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
const utcMidnight = (g: GregorianDate) => new Date(Date.UTC(g.year, g.month - 1, g.day));

const startJDN = mercedoniusYearStartJDN(AUC);
const length = mercedoniusYearLength(AUC);
const first = jdnToGregorian(startJDN);
const afterLast = jdnToGregorian(startJDN + length);
const windowStart = utcMidnight(first);
const windowEnd = utcMidnight(afterLast);

interface ExportEvent {
  kind: 'moon' | 'season' | 'eclipse';
  name: string;
  instant: string;
  detail?: string;
  visibility?: string;
}

const events: ExportEvent[] = [];
for (const kind of Object.keys(PHASE_NAMES) as LunarPhaseKind[]) {
  let from = new Date(windowStart.getTime() - DAY_MS);
  for (;;) {
    const found = findPhaseInstant(kind, from);
    if (!found || found >= windowEnd) break;
    if (found >= windowStart) events.push({ kind: 'moon', name: PHASE_NAMES[kind], instant: found.toISOString() });
    from = new Date(found.getTime() + 2 * DAY_MS);
  }
}
for (const year of new Set([first.year, afterLast.year])) {
  for (const s of getSeasonalInstants(year)) {
    if (s.instant >= windowStart && s.instant < windowEnd) {
      events.push({ kind: 'season', name: SEASON_NAMES[s.longitudeDeg], instant: s.instant.toISOString() });
    }
  }
  for (const e of getEclipses(year)) {
    if (e.date >= windowStart && e.date < windowEnd) {
      events.push({
        kind: 'eclipse',
        name: eclipseName(e),
        instant: e.date.toISOString(),
        detail: describeEclipse(e),
        visibility: e.visibility,
      });
    }
  }
}
events.sort((a, b) => a.instant.localeCompare(b.instant));

const days = [];
for (let i = 0; i < length; i++) {
  const jdn = startJDN + i;
  const g = jdnToGregorian(jdn);
  const m = gregorianToMercedonius(g);
  const weekday = WEEKDAYS[weekdayFromJDN(jdn)];
  const ref = WEEKDAY_REFERENCES.find((r) => r.day === weekday)!;
  const noon = new Date(utcMidnight(g).getTime() + DAY_MS / 2);
  const sun = getSunTropicalSignForUtcDay(noon);
  const moonSign = getMoonTropicalSign(noon);
  const sunConstellation = getSunConstellation(noon).constellationResult;
  const moon = getMoonPhase(noon);
  const dayIso = iso(g);
  days.push({
    index: i + 1,
    gregorian: dayIso,
    aucYear: m.year,
    month: m.month,
    monthName: m.month === 0 ? '' : MONTH_NAMES[m.month - 1],
    day: m.day,
    specialDay: m.month === 0 ? (m.day === 1 ? 'Year Day' : 'Leap Day') : '',
    weekday,
    dies: ref.dies,
    planet: ref.planet,
    chakraSanskrit: ref.chakraSanskrit,
    chakraEnglish: ref.chakraEnglish,
    frequencyHz: ref.frequencyHz,
    sunSign: { name: sun.name, icon: sun.icon },
    sunConstellation: { name: sunConstellation.name, icon: sunConstellation.icon },
    moonSign: { name: moonSign.name, icon: moonSign.icon },
    moonPhase: moon.name,
    moonIllumination: moon.illumination,
    events: events.filter((e) => e.instant.slice(0, 10) === dayIso),
  });
}

writeFileSync(
  outPath,
  JSON.stringify({ aucYear: AUC, firstDay: iso(first), lastDay: days[days.length - 1].gregorian, length, events, days }, null, 1)
);
console.log(`AUC ${AUC}: ${length} days, ${iso(first)} – ${days[days.length - 1].gregorian}, ${events.length} events`);
