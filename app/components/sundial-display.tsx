'use client';

/**
 * Sundial Display — the ornate gold dial (sundial-labels.png) with its eight
 * rim buttons as LIVE hotspots. Clicking a button shows live, engine-derived
 * data for the selected date over the central triangle (all-seeing eye).
 *
 * The CALENDAR panel adapts to the calendar page's current view mode
 * (Dual View / 13-Month / Gregorian) — it reports what the user is viewing.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  convertGregorianTo13Month,
  formatDateForDisplay,
  formatMercedoniusDate,
} from '@lib/date-utils';
import {
  getCalendarDayWithAstronomy,
  getTraditionalZodiacSign,
  getMoonIconForDate,
  getMoonNameForDate,
  getMoonIlluminationForDate,
  getMoonAgeForDate,
  getEclipsesForYear,
  getSunTropicalSignForUtcDay,
  getMoonTropicalSign,
} from '@lib/calendar-service';
import { getWeekdayReferenceForDate, PLANET_GLYPHS } from '@data/astrology';
import { useAccess } from './access-context';
import {
  getSeasonalInstants,
  formatUtcInstant,
  seasonForHemisphere,
  seasonalDisplayForHemisphere,
  isLikelySouthernTimeZone,
  type SeasonalInstant,
} from '@lib/astronomy/seasons';

/** Calendar page view mode (which grid the user is viewing). */
export type SundialViewMode = 'dual' | 'mercedonius' | 'gregorian';

interface DialButton {
  id: string;
  /** Emoji marker for the centre panel title */
  icon: string;
  label: string;
  /** Label center as percentages of the 550px dial image. */
  cxPct: number;
  cyPct: number;
  /** Align the uniform pill with the painted rim label. */
  rotationDeg: number;
}

/**
 * Uniform pill hotspots follow the label centers and angles in sundial-labels.png.
 */
const DIAL_BUTTONS: DialButton[] = [
  { id: 'frequency', icon: '🎵', label: 'Frequency', cxPct: 50.18, cyPct: 12.64, rotationDeg: 0.1 },
  { id: 'calendar', icon: '📅', label: 'Calendar', cxPct: 77.18, cyPct: 25.45, rotationDeg: 43.5 },
  { id: 'planetary', icon: '🪐', label: 'Planetary', cxPct: 86.73, cyPct: 52.91, rotationDeg: 88.8 },
  { id: 'lunar', icon: '🌙', label: 'Lunar', cxPct: 75.18, cyPct: 70, rotationDeg: -43.3 },
  { id: 'zodiac', icon: '♈', label: 'Zodiac', cxPct: 53.27, cyPct: 84.18, rotationDeg: 0 },
  { id: 'seasonal', icon: '🌿', label: 'Seasonal', cxPct: 22, cyPct: 70.36, rotationDeg: 43 },
  { id: 'eclipse', icon: '🌑', label: 'Eclipse', cxPct: 14.09, cyPct: 44.18, rotationDeg: -90.6 },
  { id: 'chakra', icon: '🔯', label: 'Chakra', cxPct: 24.64, cyPct: 22.09, rotationDeg: -45.9 },
];

interface DialPanelData {
  icon: string;
  title: string;
  subtitle: string;
  rows: Array<[string, string]>;
  note?: string;
}

interface SundialDisplayProps {
  selectedDate: Date;
  /** Current calendar-page view mode — drives the CALENDAR panel. */
  viewMode: SundialViewMode;
  /**
   * Observer latitude (degrees, south negative). When known it decides the
   * season hemisphere; otherwise timeZone (IANA) is used as a heuristic.
   */
  latitude?: number | null;
  /** IANA time zone of the observer (browser zone once resolved post-mount). */
  timeZone?: string | null;
}

export function SundialDisplay({ selectedDate, viewMode, latitude = null, timeZone = null }: SundialDisplayProps) {
  const [activeSection, setActiveSection] = useState<string>('calendar');
  // Switching dial sections is a paid feature; the dial itself stays visible.
  const { guard, hasAccess, loading: accessLoading } = useAccess();
  const [showDialTip, setShowDialTip] = useState(true);

  useEffect(() => {
    setActiveSection('calendar');
  }, [viewMode]);

  // Seasons are hemisphere-dependent: the engine computes astronomical
  // (northern-convention) instants; south of the equator the NAMES flip
  // (March equinox opens autumn, December solstice is summer, …) while the
  // instants stay identical. A known latitude wins; otherwise the observer's
  // IANA time zone is used as a curated heuristic.
  const isSouthernHemisphere =
    latitude != null ? latitude < 0 : timeZone != null ? isLikelySouthernTimeZone(timeZone) : false;

  // ── Live, engine-derived data for the selected date ──────────────────────
  const dayAstronomy = useMemo(
    () => getCalendarDayWithAstronomy(selectedDate, timeZone ?? undefined),
    [selectedDate, timeZone]
  );
  const planetaryDay = useMemo(() => getWeekdayReferenceForDate(selectedDate), [selectedDate]);
  const traditionalSign = useMemo(() => getTraditionalZodiacSign(selectedDate), [selectedDate]);

  // Current season: the most recent seasonal instant at/before the date.
  const seasonInfo = useMemo((): { last: SeasonalInstant | null; next: SeasonalInstant | null } => {
    const y = selectedDate.getUTCFullYear();
    const instants = [
      ...getSeasonalInstants(y - 1),
      ...getSeasonalInstants(y),
      ...getSeasonalInstants(y + 1),
    ].sort((a, b) => a.instant.getTime() - b.instant.getTime());
    let last: SeasonalInstant | null = null;
    let next: SeasonalInstant | null = null;
    for (const s of instants) {
      if (s.instant.getTime() <= selectedDate.getTime()) last = s;
      else if (!next) next = s;
    }
    return { last, next };
  }, [selectedDate]);

  // Eclipse candidates for the selected year (illustrative list — labelled as such).
  const eclipseCandidates = useMemo(
    () => getEclipsesForYear(selectedDate.getUTCFullYear()).slice(0, 4),
    [selectedDate]
  );

  // ── Panel definitions ────────────────────────────────────────────────────
  const panels = useMemo<Record<string, DialPanelData>>(() => {
    const mer = convertGregorianTo13Month(selectedDate);
    // Mercedonius is the PRIMARY field in Standard AUC format.
    const merLabel = formatMercedoniusDate(mer);
    const gregLabel = formatDateForDisplay(selectedDate);

    // ── Astronomy date. When viewing the 13-month grid, the Mercedonius
    //    month NAME does not match the calendrical Gregorian equivalent
    //    (Mercedonius Nov 8 = Gregorian Oct 18). Compute astronomy for the
    //    Gregorian date matching the Mercedonius month name + day so the
    //    display matches what the user selected.
    const MERCEDONIUS_TO_GREGORIAN_MONTH: ReadonlyMap<number, number> = new Map([
      [1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 8],
      [7, 9], [8, 10], [9, 11], [10, 12], [11, 1], [12, 2],
    ]);
    const gregMonth = MERCEDONIUS_TO_GREGORIAN_MONTH.get(mer.month);
    const astroDate =
      gregMonth !== undefined
        ? new Date(selectedDate.getUTCFullYear(), gregMonth - 1, mer.day)
        : selectedDate;

    // ── Astronomy computed on astroDate so it matches the Mercedonius
    //    month name the user selected, not the calendrical equivalent.
    const astroDay = getCalendarDayWithAstronomy(astroDate);
    const sunConst = astroDay.sunConstellation;
    const sunTropical = getSunTropicalSignForUtcDay(selectedDate);
    const moonTropical = getMoonTropicalSign(astroDate);
    const moonPhase = astroDay.moonPhase;
    const sunConstText = `${sunConst.icon} ${sunConst.name}${sunConst.isNearBoundary ? ' (near boundary)' : ''}`;
    // Season names follow the OBSERVER'S hemisphere (engine computes the
    // astronomical instants once; a southern observer sees them flipped).
    const seasonText = seasonInfo.last
      ? seasonForHemisphere(seasonInfo.last.season, isSouthernHemisphere)
      : '—';
    const lastSeasonal = seasonInfo.last
      ? seasonalDisplayForHemisphere(seasonInfo.last, isSouthernHemisphere)
      : null;
    const nextSeasonal = seasonInfo.next
      ? seasonalDisplayForHemisphere(seasonInfo.next, isSouthernHemisphere)
      : null;
    const glyph = PLANET_GLYPHS[planetaryDay.planet] ?? '';

    // CALENDAR reflects WHAT THE USER IS VIEWING (Dual / 13-Month / Gregorian).
    const calendarRows: Array<[string, string]> = [];
    if (viewMode === 'dual' || viewMode === 'mercedonius') {
      calendarRows.push(['Mercedonius date', merLabel]);
    }
    if (viewMode === 'dual' || viewMode === 'gregorian') {
      calendarRows.push(['Gregorian date', gregLabel]);
    }
    calendarRows.push(['Day of week', dayAstronomy.dayOfWeek]);
    calendarRows.push(['Season', seasonText]);
    calendarRows.push(['Sun constellation', sunConstText]);
    if (viewMode !== 'mercedonius') {
      calendarRows.push(['Gregorian year', String(selectedDate.getUTCFullYear())]);
    }

    const eclipseStatusText: Record<string, string> = {
      none: 'None',
      solar: '☀️ Solar (candidate)',
      lunar: '🌙 Lunar (candidate)',
      both: '🌒🌙 Solar + Lunar (candidates)',
    };

    return {
      frequency: {
        icon: '🎵',
        title: 'Frequency',
        subtitle: 'Weekday frequency reference',
        rows: [
          ['Day', planetaryDay.day],
          ['Planet', `${glyph} ${planetaryDay.planet}`],
          ['Frequency', `${planetaryDay.frequencyHz.toFixed(1)} Hz`],
        ],
      },
      chakra: {
        icon: '🔯',
        title: 'Chakra',
        subtitle: 'Weekday chakra correspondence',
        rows: [
          ['Day', planetaryDay.day],
          ['Dies', planetaryDay.dies],
          ['Chakra Sanskrit', planetaryDay.chakraSanskrit],
          ['Chakra English', planetaryDay.chakraEnglish],
          ['Frequency', `${planetaryDay.frequencyHz.toFixed(1)} Hz`],
        ],
      },
      zodiac: {
        icon: '♈',
        title: 'Zodiac',
        subtitle: 'IAU constellation bands on the ecliptic',
        rows: [
          ['Sun constellation (IAU)', sunConstText],
          ['Sun sign (tropical)', `${sunTropical.icon} ${sunTropical.name}`],
          ['Longitude (UTC day-end)', `λ ${sunTropical.eclipticLongitudeDeg.toFixed(1)}°`],
          ['Traditional sign', traditionalSign.sign],
        ],
      },
      calendar: {
        icon: '📅',
        title: 'Calendar',
        subtitle: 'Mercedonius and Gregorian civil dates',
        rows: calendarRows,
        note: 'Civil dates per explicit zone · engine-derived.',
      },
      planetary: {
        icon: '🪐',
        title: 'Planetary',
        subtitle: 'Weekday ruling planet (Chaldean order)',
        rows: [
          ['Day', planetaryDay.day],
          ['Planet', `${glyph} ${planetaryDay.planet}`],
          ['Dies', planetaryDay.dies],
          ['Origin', planetaryDay.origin],
        ],
      },
      lunar: {
        icon: '🌙',
        title: 'Lunar',
        subtitle: 'Moon phase for the selected date',
        rows: [
          ['Phase', `${moonPhase.icon} ${moonPhase.name}`],
          ['Illumination', `${moonPhase.illumination.toFixed(1)}%`],
          ['Age', `${moonPhase.ageDays.toFixed(1)} d`],
          ['Distance', `${Math.round(astroDay.moonDistanceKm).toLocaleString()} km`],
          ['Moon sign (tropical)', `${moonTropical.icon} ${moonTropical.name}`],
        ],
      },
      seasonal: {
        icon: '🌿',
        title: 'Seasonal',
        subtitle: 'Live-computed equinox & solstice instants',
        rows: [
          [
            'Last',
            seasonInfo.last && lastSeasonal
              ? `${seasonInfo.last.icon} ${lastSeasonal.label} · ${formatUtcInstant(seasonInfo.last.instant)}`
              : '—',
          ],
          [
            'Next',
            seasonInfo.next && nextSeasonal
              ? `${seasonInfo.next.icon} ${nextSeasonal.label} · ${formatUtcInstant(seasonInfo.next.instant)}`
              : '—',
          ],
        ],
        note: isSouthernHemisphere
          ? 'Southern Hemisphere — equinox/solstice names flipped for local seasons; instants identical.'
          : undefined,
      },
      eclipse: {
        icon: '🌑',
        title: 'Eclipse',
        subtitle: 'Eclipse candidates for this date & year',
        rows: [
          ['Status (this date)', eclipseStatusText[astroDay.eclipseStatus] ?? 'None'],
          ...eclipseCandidates.map(
            (e): [string, string] => [
              e.type === 'solar' ? '☀️ Solar candidate' : '🌙 Lunar candidate',
              `${e.date.getUTCFullYear()}-${String(e.date.getUTCMonth() + 1).padStart(2, '0')}-${String(e.date.getUTCDate()).padStart(2, '0')}`,
            ]
          ),
        ],
        note: '⚠ Illustrative candidates — not real eclipse predictions.',
      },
    };
  }, [selectedDate, viewMode, latitude, timeZone, isSouthernHemisphere, dayAstronomy, planetaryDay, traditionalSign, seasonInfo, eclipseCandidates]);

  const panel = panels[activeSection];

  return (
    <>
    <section className="sundial-dial-page">
      {/* Ornate gold dial with baked rim labels — the buttons illustrated */}
      <img
        src="/calendar/sundial-labels.png"
        alt="Mercedonius sundial dial"
        className="dial-image"
      />

      {/* Invisible live hotspots exactly over the baked rim labels */}
      {DIAL_BUTTONS.map((btn) => {
        return (
          <button
            key={btn.id}
            type="button"
            className="dial-hotspot"
            onClick={guard(() => {
              setActiveSection(btn.id);
              setShowDialTip(false);
            })}
            style={{
              left: `${btn.cxPct}%`,
              top: `${btn.cyPct}%`,
              transform: `translate(-50%, -50%) rotate(${btn.rotationDeg}deg)`,
            }}
            aria-label={!accessLoading && !hasAccess ? `${btn.label} (locked: subscribe to unlock)` : btn.label}
            title={!accessLoading && !hasAccess ? `${btn.label} 🔒` : btn.label}
            data-active={activeSection === btn.id ? 'true' : 'false'}
          />
        );
      })}

      {/* Live data over the central triangle (all-seeing eye).
          key={activeSection} forces a full DOM teardown on every switch so
          no rows from a previous panel (e.g. Eclipse's long candidate list)
          can ever bleed into the next one via React reconciliation. */}
      {panel && (
        <div className="dial-center-panel" key={activeSection}>
          <div className="dial-panel-head">
            {panel.icon} {panel.title}
          </div>
          <div className="dial-panel-sub">{panel.subtitle}</div>
          <div className="dial-panel-rows">
            {panel.rows.map(([key, value], i) => (
              /* Index-suffixed keys: eclipse rows share label text
                 ("Solar candidate" ×N) — duplicate keys make React leave
                 stale nodes on screen when switching panels. */
              <div className="dial-panel-row" key={`${key}-${i}`}>
                <span className="dial-row-key">{key}</span>
                <span className="dial-row-value">{value}</span>
              </div>
            ))}
          </div>
          {panel.note && <div className="dial-panel-note">{panel.note}</div>}
        </div>
      )}
    </section>
    {showDialTip && (
      <aside className="sundial-interaction-tip" role="note">
        <span aria-hidden="true">✦</span>
        <p>Tap any gold label to reveal that section’s live data in the centre.</p>
        <button
          type="button"
          className="sundial-tip-dismiss"
          onClick={() => setShowDialTip(false)}
          aria-label="Dismiss sundial tip"
        >
          Got it
        </button>
      </aside>
    )}
    </>
  );
}