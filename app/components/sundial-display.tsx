'use client';

/**
 * Sundial Display — the ornate gold dial (sundial-labels.png) with eight
 * raised rim buttons drawn over its label ring (see sundial-buttons.tsx).
 * Pressing a button shows that section's live data for the selected date in
 * the round block at the centre of the dial.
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
import { eclipseName, getNextEclipse, isEclipseYearCovered } from '@lib/eclipses';
import { getWeekdayReferenceForDate, PLANET_GLYPHS } from '@data/astrology';
import { useAccess } from './access-context';
import { DIAL_BUTTONS, DIAL_SIZE, DialButtonDefs, DialIconShape, DialRimButton } from './sundial-buttons';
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

interface DialPanelData {
  title: string;
  subtitle: string;
  rows: Array<[string, string]>;
  /** The one or two facts shown inside the dial on small screens; `rows` then sits below it. */
  highlights: Array<[string, string]>;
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

  // Real eclipses (NASA catalogue, 2021–2040) for the selected year.
  const eclipseYear = selectedDate.getUTCFullYear();
  const eclipsesThisYear = useMemo(() => getEclipsesForYear(eclipseYear), [eclipseYear]);
  const nextEclipse = useMemo(() => getNextEclipse(selectedDate), [selectedDate]);

  // ── Panel definitions ────────────────────────────────────────────────────
  const panels = useMemo<Record<string, DialPanelData>>(() => {
    const mer = convertGregorianTo13Month(selectedDate);
    // Mercedonius is the PRIMARY field in Standard AUC format.
    const merLabel = formatMercedoniusDate(mer);
    const gregLabel = formatDateForDisplay(selectedDate);

    // ── Astronomy for the selected day itself (as in the Mercedonius
    //    workbook): "November 8, 2779" is 18 October 2026, so it shows
    //    18 October's sky, not 8 November's.
    const astroDate = selectedDate;
    const astroDay = getCalendarDayWithAstronomy(astroDate, timeZone ?? undefined);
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
      solar: '☀️ Solar eclipse today',
      lunar: '🌙 Lunar eclipse today',
      both: '☀️🌙 Solar + lunar eclipse today',
    };

    return {
      frequency: {
        title: 'Frequency',
        subtitle: 'Weekday frequency reference',
        rows: [
          ['Day', planetaryDay.day],
          ['Planet', `${glyph} ${planetaryDay.planet}`],
          ['Frequency', `${planetaryDay.frequencyHz.toFixed(1)} Hz`],
        ],
        highlights: [
          ['Planet', `${glyph} ${planetaryDay.planet}`],
          ['Frequency', `${planetaryDay.frequencyHz.toFixed(1)} Hz`],
        ],
      },
      chakra: {
        title: 'Chakra',
        subtitle: 'Weekday chakra correspondence',
        rows: [
          ['Day', planetaryDay.day],
          ['Dies', planetaryDay.dies],
          ['Chakra Sanskrit', planetaryDay.chakraSanskrit],
          ['Chakra English', planetaryDay.chakraEnglish],
          ['Frequency', `${planetaryDay.frequencyHz.toFixed(1)} Hz`],
        ],
        highlights: [
          ['Sanskrit', planetaryDay.chakraSanskrit],
          ['English', planetaryDay.chakraEnglish],
        ],
      },
      zodiac: {
        title: 'Zodiac',
        subtitle: 'IAU constellation bands on the ecliptic',
        rows: [
          ['Sun constellation (IAU)', sunConstText],
          ['Sun sign (tropical)', `${sunTropical.icon} ${sunTropical.name}`],
          ['Longitude (UTC day-end)', `λ ${sunTropical.eclipticLongitudeDeg.toFixed(1)}°`],
          ['Traditional sign', traditionalSign.sign],
        ],
        highlights: [
          ['Sun constellation', `${sunConst.icon} ${sunConst.name}`],
          ['Sun sign', `${sunTropical.icon} ${sunTropical.name}`],
        ],
      },
      calendar: {
        title: 'Calendar',
        subtitle: 'Mercedonius and Gregorian civil dates',
        rows: calendarRows,
        highlights: calendarRows.slice(0, 2),
        note: 'Civil dates per explicit zone · engine-derived.',
      },
      planetary: {
        title: 'Planetary',
        subtitle: 'Weekday ruling planet (Chaldean order)',
        rows: [
          ['Day', planetaryDay.day],
          ['Planet', `${glyph} ${planetaryDay.planet}`],
          ['Dies', planetaryDay.dies],
          ['Origin', planetaryDay.origin],
        ],
        highlights: [
          ['Planet', `${glyph} ${planetaryDay.planet}`],
          ['Dies', planetaryDay.dies],
        ],
      },
      lunar: {
        title: 'Lunar',
        subtitle: 'Moon phase for the selected date',
        rows: [
          ['Phase', `${moonPhase.icon} ${moonPhase.name}`],
          ['Illumination', `${moonPhase.illumination.toFixed(1)}%`],
          ['Age', `${moonPhase.ageDays.toFixed(1)} d`],
          ['Distance', `${Math.round(astroDay.moonDistanceKm).toLocaleString()} km`],
          ['Moon sign (tropical)', `${moonTropical.icon} ${moonTropical.name}`],
        ],
        highlights: [
          ['Phase', `${moonPhase.icon} ${moonPhase.name}`],
          ['Illumination', `${moonPhase.illumination.toFixed(1)}%`],
        ],
      },
      seasonal: {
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
        highlights: [
          ['Season now', seasonText],
          ['Next', nextSeasonal ? nextSeasonal.label : '—'],
        ],
        note: isSouthernHemisphere
          ? 'Southern Hemisphere — equinox/solstice names flipped for local seasons; instants identical.'
          : undefined,
      },
      eclipse: {
        title: 'Eclipse',
        subtitle: `Eclipses in ${eclipseYear}`,
        rows: [
          ['This date', eclipseStatusText[astroDay.eclipseStatus] ?? 'None'],
          ...eclipsesThisYear.map(
            (e): [string, string] => [
              `${e.type === 'solar' ? '☀️' : '🌙'} ${eclipseName(e).replace(' Eclipse', '')}`,
              `${e.date.toISOString().slice(0, 10)} · ${e.date.toISOString().slice(11, 16)} UTC`,
            ]
          ),
          ...(eclipsesThisYear.length === 0
            ? [['This year', isEclipseYearCovered(eclipseYear) ? 'None' : 'Outside 2021–2040'] as [string, string]]
            : []),
          [
            'Next eclipse',
            nextEclipse
              ? `${eclipseName(nextEclipse)}, ${nextEclipse.date.toISOString().slice(0, 10)}`
              : 'Not in catalogue (after 2040)',
          ],
        ],
        highlights: [
          ['This date', astroDay.eclipseStatus === 'none' ? 'None' : 'Eclipse today'],
          ['Next eclipse', nextEclipse ? nextEclipse.date.toISOString().slice(0, 10) : 'After 2040'],
        ],
        note: 'Source: NASA GSFC eclipse predictions (F. Espenak). Times are greatest eclipse in UTC; visibility depends on where you are.',
      },
    };
  }, [selectedDate, viewMode, latitude, timeZone, isSouthernHemisphere, dayAstronomy, planetaryDay, traditionalSign, seasonInfo, eclipseYear, eclipsesThisYear, nextEclipse]);

  const panel = panels[activeSection];

  return (
    <>
    <section className="sundial-dial-page">
      {/* Ornate gold dial; its painted labels are covered by the buttons below. */}
      <img
        src="/calendar/sundial-labels.png"
        alt=""
        className="dial-image"
      />

      <svg
        className="dial-buttons"
        viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
        role="group"
        aria-label="Sundial sections"
      >
        <DialButtonDefs />
        {DIAL_BUTTONS.map((btn) => (
          <DialRimButton
            key={btn.id}
            button={btn}
            active={activeSection === btn.id}
            locked={!accessLoading && !hasAccess}
            onPress={guard(() => {
              setActiveSection(btn.id);
              setShowDialTip(false);
            })}
          />
        ))}
      </svg>

      {/* Round block over the eye: shows the section whose button is pressed.
          key={activeSection} remounts it on every switch, so no rows from the
          previous section can linger and the reveal animation replays. */}
      {panel && (
        <div className="dial-center-panel" key={activeSection} aria-live="polite">
          <svg className="dial-panel-emblem" viewBox="-14 -14 28 28" aria-hidden="true">
            <circle r="12.5" className="dial-panel-emblem-ring" />
            <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <DialIconShape id={activeSection as (typeof DIAL_BUTTONS)[number]['id']} />
            </g>
          </svg>
          <div className="dial-panel-head">{panel.title}</div>
          <div className="dial-panel-sub">{panel.subtitle}</div>
          {/* Small screens: the main facts only. The full list is under the dial. */}
          <div className="dial-panel-highlights">
            {panel.highlights.map(([key, value]) => (
              <div className="dial-highlight" key={key}>
                <span className="dial-highlight-key">{key}</span>
                <span className="dial-highlight-value">{value}</span>
              </div>
            ))}
          </div>
          <div className="dial-panel-rows">
            {panel.rows.map(([key, value], i) => (
              /* Index-suffixed keys: row labels can repeat (e.g. two
                 partial lunar eclipses in one year). */
              <div className="dial-panel-row" key={`${key}-${i}`}>
                <span className="dial-row-key">{key}</span>
                <span className="dial-row-value">{value}</span>
              </div>
            ))}
            {panel.note && <div className="dial-panel-note">{panel.note}</div>}
          </div>
        </div>
      )}
    </section>
    {/* Small screens only (see globals.css): every fact at a readable size. */}
    {panel && (
      <section className="dial-details" aria-label={`${panel.title} details`}>
        <h3 className="dial-details-title">{panel.title}</h3>
        <p className="dial-details-sub">{panel.subtitle}</p>
        <dl className="dial-details-rows">
          {panel.rows.map(([key, value], i) => (
            <div className="dial-details-row" key={`${key}-${i}`}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {panel.note && <p className="dial-details-note">{panel.note}</p>}
      </section>
    )}
    {showDialTip && (
      <aside className="sundial-interaction-tip" role="note">
        <span aria-hidden="true">✦</span>
        <p>Press any button on the dial’s rim to show that section in the centre.</p>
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