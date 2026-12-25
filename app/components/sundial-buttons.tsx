'use client';

/**
 * The eight rim buttons of the sundial, drawn as raised capsules that follow
 * the curve of the dial's gold label ring.
 *
 * Geometry is in the 550 × 550 pixel space of /calendar/sundial-labels.png,
 * measured from the artwork: the dial's centre is at (273, 266) and the dark
 * label band runs from radius 182 to 216. Each capsule covers the painted
 * label beneath it completely, so the name and icon shown are always the
 * ones drawn here: the icon comes first in reading order, inside the capsule.
 *
 * Labels on the lower half (Lunar, Zodiac, Seasonal) run anticlockwise so
 * their text stays upright, as on the original dial.
 */

import React from 'react';

export const DIAL_SIZE = 550;
const CX = 273;
const CY = 266;
const R_INNER = 182;
const R_OUTER = 216;
const R_MID = (R_INNER + R_OUTER) / 2;
const CAP = (R_OUTER - R_INNER) / 2;
/** Half the angular length of a capsule, in degrees (dividers sit at ±22.5°). */
const HALF_SPAN = 20.5;

export type DialIconId =
  | 'frequency'
  | 'calendar'
  | 'planetary'
  | 'lunar'
  | 'zodiac'
  | 'seasonal'
  | 'eclipse'
  | 'chakra';

export interface DialButtonDef {
  id: DialIconId;
  label: string;
  /** Centre of the capsule, degrees clockwise from 12 o'clock. */
  angle: number;
}

export const DIAL_BUTTONS: readonly DialButtonDef[] = [
  { id: 'frequency', label: 'Frequency', angle: 0 },
  { id: 'calendar', label: 'Calendar', angle: 45 },
  { id: 'planetary', label: 'Planetary', angle: 90 },
  { id: 'lunar', label: 'Lunar', angle: 135 },
  { id: 'zodiac', label: 'Zodiac', angle: 180 },
  { id: 'seasonal', label: 'Seasonal', angle: 225 },
  { id: 'eclipse', label: 'Eclipse', angle: 270 },
  { id: 'chakra', label: 'Chakra', angle: 315 },
];

/** Point at `deg` clockwise from 12 o'clock, radius `r`. */
function polar(deg: number, r: number): [number, number] {
  const t = (deg * Math.PI) / 180;
  return [CX + r * Math.sin(t), CY - r * Math.cos(t)];
}

const f = (n: number) => n.toFixed(2);

/** Capsule outline: an arc band from a1 to a2 (a1 < a2) with round ends. */
function capsulePath(a1: number, a2: number): string {
  const [ox1, oy1] = polar(a1, R_OUTER);
  const [ox2, oy2] = polar(a2, R_OUTER);
  const [ix2, iy2] = polar(a2, R_INNER);
  const [ix1, iy1] = polar(a1, R_INNER);
  return [
    `M ${f(ox1)} ${f(oy1)}`,
    `A ${R_OUTER} ${R_OUTER} 0 0 1 ${f(ox2)} ${f(oy2)}`,
    `A ${CAP} ${CAP} 0 0 1 ${f(ix2)} ${f(iy2)}`,
    `A ${R_INNER} ${R_INNER} 0 0 0 ${f(ix1)} ${f(iy1)}`,
    `A ${CAP} ${CAP} 0 0 1 ${f(ox1)} ${f(oy1)}`,
    'Z',
  ].join(' ');
}

/** True for buttons whose text runs anticlockwise (lower half). */
function readsAnticlockwise(angle: number): boolean {
  return angle > 90 && angle < 270;
}

/** Arc along the band's middle, in reading direction. */
function textArc(from: number, to: number, anticlockwise: boolean): string {
  const [x1, y1] = polar(from, R_MID);
  const [x2, y2] = polar(to, R_MID);
  return `M ${f(x1)} ${f(y1)} A ${R_MID} ${R_MID} 0 0 ${anticlockwise ? 0 : 1} ${f(x2)} ${f(y2)}`;
}

/** Simple line icons drawn in a 20 × 20 box centred on (0, 0). */
export function DialIconShape({ id }: { id: DialIconId }) {
  switch (id) {
    case 'frequency':
      return <path d="M-8 0 C-6 -7 -4 -7 -2 0 S2 7 4 0 S7 -5 8 -2" fill="none" />;
    case 'calendar':
      return (
        <g fill="none">
          <rect x="-7" y="-6" width="14" height="13" rx="2" />
          <path d="M-7 -2 H7 M-3.5 -8.5 V-4.5 M3.5 -8.5 V-4.5" />
          <path d="M-4 1.5 h1 M-0.5 1.5 h1 M3 1.5 h1 M-4 4.5 h1 M-0.5 4.5 h1" strokeLinecap="round" />
        </g>
      );
    case 'planetary':
      return (
        <g fill="none">
          <circle r="4.5" />
          <ellipse rx="9" ry="3" transform="rotate(-20)" />
        </g>
      );
    case 'lunar':
      return <path d="M2.5 -7.5 A8 8 0 1 0 6.5 4.5 A6.5 6.5 0 1 1 2.5 -7.5 Z" fill="none" />;
    case 'zodiac':
      // Pisces, as painted on the original dial.
      return <path d="M-6 -7.5 C-2 -3 -2 3 -6 7.5 M6 -7.5 C2 -3 2 3 6 7.5 M-4 0 H4" fill="none" />;
    case 'seasonal':
      return (
        <g fill="none">
          <circle r="3.8" />
          <path d="M0 -8.5 V-6 M0 6 V8.5 M-8.5 0 H-6 M6 0 H8.5 M-6 -6 L-4.3 -4.3 M4.3 4.3 L6 6 M-6 6 L-4.3 4.3 M4.3 -4.3 L6 -6" />
        </g>
      );
    case 'eclipse':
      return (
        <g>
          <circle r="7" fill="none" />
          <path d="M0 -7 A7 7 0 0 1 0 7 A4.5 7 0 0 0 0 -7 Z" stroke="none" fill="currentColor" />
        </g>
      );
    case 'chakra':
      return <path d="M0 -8 L6.9 4 H-6.9 Z M0 8 L-6.9 -4 H6.9 Z" fill="none" strokeLinejoin="round" />;
  }
}

/** Shared gradients and filters; render once inside the dial's <svg>. */
export function DialButtonDefs() {
  return (
    <defs>
      {/* Across the band: dark edges, lighter crown, so each capsule reads as raised. */}
      <radialGradient id="dialBtnFill" gradientUnits="userSpaceOnUse" cx={CX} cy={CY} r={R_OUTER}>
        <stop offset={R_INNER / R_OUTER} stopColor="#06102a" />
        <stop offset={(R_MID + 4) / R_OUTER} stopColor="#1d3770" />
        <stop offset="1" stopColor="#050b1f" />
      </radialGradient>
      <radialGradient id="dialBtnFillActive" gradientUnits="userSpaceOnUse" cx={CX} cy={CY} r={R_OUTER}>
        <stop offset={R_INNER / R_OUTER} stopColor="#2a1a02" />
        <stop offset={(R_MID - 3) / R_OUTER} stopColor="#5c3d07" />
        <stop offset="1" stopColor="#1e1302" />
      </radialGradient>
      <linearGradient id="dialBtnRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff3b0" />
        <stop offset="0.45" stopColor="#e2b23a" />
        <stop offset="1" stopColor="#8a5a12" />
      </linearGradient>
      <filter id="dialBtnRaised" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2.5" stdDeviation="2" floodColor="#000" floodOpacity="0.75" />
      </filter>
      <filter id="dialBtnPressed" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="0.6" stdDeviation="0.8" floodColor="#000" floodOpacity="0.6" />
        <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#fbbf24" floodOpacity="0.7" />
      </filter>
    </defs>
  );
}

interface DialRimButtonProps {
  button: DialButtonDef;
  active: boolean;
  locked: boolean;
  onPress: () => void;
}

/** One raised capsule button on the rim. */
export function DialRimButton({ button, active, locked, onPress }: DialRimButtonProps) {
  const { id, label, angle } = button;
  const anticlockwise = readsAnticlockwise(angle);
  const start = anticlockwise ? angle + HALF_SPAN : angle - HALF_SPAN;
  const dir = anticlockwise ? -1 : 1;

  // Icon sits just inside the leading end; text is centred in the rest.
  const iconAngle = start + dir * 6.2;
  const textFrom = start + dir * 11.5;
  const textTo = start + dir * (2 * HALF_SPAN - 2.5);
  const [ix, iy] = polar(iconAngle, R_MID);
  const iconRotation = anticlockwise ? iconAngle + 180 : iconAngle;
  const arcId = `dial-arc-${id}`;

  // A pressed button sinks a little towards the dial's centre.
  const [sx, sy] = polar(angle, active ? -1.6 : 0);
  const sink = `translate(${f(sx - CX)} ${f(sy - CY)})`;

  return (
    <g
      className="dial-rim-button"
      role="button"
      tabIndex={0}
      aria-pressed={active}
      aria-label={locked ? `${label} (locked: subscribe to unlock)` : label}
      data-active={active ? 'true' : 'false'}
      transform={sink}
      onClick={onPress}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPress();
        }
      }}
    >
      <title>{locked ? `${label} 🔒` : label}</title>
      <path id={arcId} d={textArc(textFrom, textTo, anticlockwise)} fill="none" stroke="none" />
      <path
        className="dial-rim-shape"
        d={capsulePath(angle - HALF_SPAN, angle + HALF_SPAN)}
        fill={active ? 'url(#dialBtnFillActive)' : 'url(#dialBtnFill)'}
        stroke="url(#dialBtnRim)"
        strokeWidth={active ? 2.6 : 2}
        filter={active ? 'url(#dialBtnPressed)' : 'url(#dialBtnRaised)'}
      />
      <g
        className="dial-rim-icon"
        transform={`translate(${f(ix)} ${f(iy)}) rotate(${f(iconRotation)})`}
      >
        <circle r="11" fill="rgba(0, 0, 0, 0.35)" stroke="url(#dialBtnRim)" strokeWidth="1.2" />
        <g
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          transform="scale(0.82)"
        >
          <DialIconShape id={id} />
        </g>
      </g>
      <text className="dial-rim-label" dy="0.35em">
        <textPath href={`#${arcId}`} startOffset="50%" textAnchor="middle">
          {label}
        </textPath>
      </text>
    </g>
  );
}
