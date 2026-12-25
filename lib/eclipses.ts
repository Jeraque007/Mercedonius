/**
 * Eclipses from the NASA catalogue
 * ================================
 *
 * Real eclipse predictions for 2021–2040, taken from NASA GSFC's tables
 * (see lib/eclipse-catalogue.ts for sources). Outside those years the
 * functions here return nothing instead of guessing; callers can check
 * isEclipseYearCovered() to say so.
 *
 * Times: NASA prints greatest eclipse in Terrestrial Dynamical Time (TD).
 * UTC = TD − ΔT, and ΔT is about 69–72 seconds over 2021–2040, so this
 * module subtracts a fixed 70 s. The result is good to a few seconds,
 * far finer than anything the app displays.
 */

import type { AstronomicalEvent } from './astronomical-events';
import {
  NASA_ECLIPSES,
  NASA_ECLIPSE_SOURCE,
  NASA_ECLIPSE_YEARS,
  type NasaEclipse,
} from './eclipse-catalogue';

/** ΔT = TD − UTC, in seconds, for the catalogue's years. */
export const DELTA_T_SECONDS = 70;

const DAY_MS = 86_400_000;

export interface EclipseEvent {
  type: 'solar' | 'lunar';
  /** NASA's classification: total, annular, hybrid, partial or penumbral. */
  subtype: NasaEclipse['type'];
  /** The instant of greatest eclipse (UTC). */
  date: Date;
  /** Solar: eclipse magnitude. Lunar: umbral magnitude (negative if penumbral). */
  magnitude: number;
  maxMagnitude: number;
  /** Greatest eclipse, ms since the epoch (UTC). */
  maxTime: number;
  /** Solar: central duration. Lunar: totality, or the partial phase if not total. */
  durationSeconds?: number;
  /** NASA's region of visibility. */
  visibility: string;
  /**
   * Lunar: start and end of the umbral (partial) phase. Solar, and
   * penumbral lunar eclipses: both equal greatest eclipse, because the
   * catalogue gives no global contact times for them.
   */
  startDate: Date;
  endDate: Date;
  /** Total, annular or hybrid solar eclipses, and total lunar eclipses. */
  isMajor: boolean;
  saros: number;
  source: string;
}

/** Converts a NASA TD timestamp to the UTC instant. */
export function tdToUtc(td: string): Date {
  return new Date(Date.parse(`${td}Z`) - DELTA_T_SECONDS * 1000);
}

function toEclipseEvent(e: NasaEclipse): EclipseEvent {
  const max = tdToUtc(e.td);
  let durationSeconds: number | undefined;
  let start = max;
  let end = max;

  if (e.kind === 'solar') {
    durationSeconds = e.centralDurationSeconds ?? undefined;
  } else {
    durationSeconds = e.totalDurationSeconds ?? e.partialDurationSeconds ?? undefined;
    if (e.partialDurationSeconds != null) {
      const half = (e.partialDurationSeconds * 1000) / 2;
      start = new Date(max.getTime() - half);
      end = new Date(max.getTime() + half);
    }
  }

  return {
    type: e.kind,
    subtype: e.type,
    date: max,
    magnitude: e.magnitude,
    maxMagnitude: e.magnitude,
    maxTime: max.getTime(),
    durationSeconds,
    visibility: e.region,
    startDate: start,
    endDate: end,
    isMajor: e.kind === 'solar' ? e.type !== 'partial' : e.type === 'total',
    saros: e.saros,
    source: NASA_ECLIPSE_SOURCE.name,
  };
}

const ALL_ECLIPSES: readonly EclipseEvent[] = NASA_ECLIPSES.map(toEclipseEvent);

/** True when the NASA catalogue covers every eclipse of this Gregorian year. */
export function isEclipseYearCovered(year: number): boolean {
  return year >= NASA_ECLIPSE_YEARS.first && year <= NASA_ECLIPSE_YEARS.last;
}

/** All catalogued eclipses whose greatest eclipse falls in this UTC year. */
export function getEclipses(year: number): EclipseEvent[] {
  return ALL_ECLIPSES.filter((e) => e.date.getUTCFullYear() === year);
}

/** The first catalogued eclipse at or after `date`, or null past 2040. */
export function getNextEclipse(date: Date): EclipseEvent | null {
  return ALL_ECLIPSES.find((e) => e.maxTime >= date.getTime()) ?? null;
}

/** Catalogued eclipses whose greatest eclipse falls on this UTC day. */
export function getEclipsesOnUtcDay(date: Date): EclipseEvent[] {
  const dayStart = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return ALL_ECLIPSES.filter((e) => e.maxTime >= dayStart && e.maxTime < dayStart + DAY_MS);
}

const SUBTYPE_NAMES: Record<NasaEclipse['type'], string> = {
  total: 'Total',
  annular: 'Annular',
  hybrid: 'Hybrid',
  partial: 'Partial',
  penumbral: 'Penumbral',
};

/** e.g. "Total Solar Eclipse", "Penumbral Lunar Eclipse". */
export function eclipseName(e: Pick<EclipseEvent, 'type' | 'subtype'>): string {
  return `${SUBTYPE_NAMES[e.subtype]} ${e.type === 'solar' ? 'Solar' : 'Lunar'} Eclipse`;
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function formatUtcTime(d: Date): string {
  return `${d.toISOString().slice(11, 16)} UTC`;
}

/** One-line summary: time, magnitude, duration and where it is seen. */
export function describeEclipse(e: EclipseEvent): string {
  const parts = [`Greatest eclipse ${formatUtcTime(e.date)}`];
  parts.push(
    e.type === 'solar'
      ? `magnitude ${e.magnitude.toFixed(3)}`
      : `umbral magnitude ${e.magnitude.toFixed(3)}`
  );
  if (e.durationSeconds != null) {
    const what =
      e.type === 'solar'
        ? e.subtype === 'annular'
          ? 'annular phase'
          : 'totality'
        : e.subtype === 'total'
          ? 'totality'
          : 'partial phase';
    parts.push(`${what} ${formatDuration(e.durationSeconds)}`);
  }
  return `${parts.join(', ')}. Visible from: ${e.visibility}. Source: ${e.source}.`;
}

/**
 * Eclipse events on the UTC day of `date`. `year` is kept for callers
 * that pass it; the day alone decides the result.
 */
export function getAstronomicalEventsForDate(date: Date, _year?: number): AstronomicalEvent[] {
  return getEclipsesOnUtcDay(date).map((e) => ({
    type: e.type === 'solar' ? 'solar_eclipse' : 'lunar_eclipse',
    date: e.date,
    utcTime: e.maxTime,
    label: eclipseName(e),
    icon: e.type === 'solar' ? '🌑☀️' : '🌕🌎',
    isMajor: e.isMajor,
    provenance: 'catalogue',
    detail: describeEclipse(e),
  }));
}
