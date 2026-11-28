import React from "react";
import { COLOR, FONT_FAMILY, TYPE } from "../theme";

/**
 * Mechanical odometer for years (shared by the commit-tree and signature scenes so the counter
 * looks identical in both). `value` may be fractional.
 *
 * Two timing modes:
 * - Without `rate` (legacy): each integer year snaps in with a short roll over the last
 *   `rollShare` of its interval.
 * - With `rate` (years per frame, rate-aware): a roll lasts `rollFrames` whole frames, so every
 *   sampled frame lands on a deliberate step of the roll. Years shorter than `rollFrames + 1`
 *   frames don't roll at all: the digits snap from rest to rest, so fast counts never get
 *   caught mid-roll at random.
 * An integer `value` always shows resting digits.
 */
export type YearCounterProps = {
  value: number;
  /** Digit height in px. */
  size?: number;
  color?: string;
  weight?: number;
  digits?: number;
  /** Fraction of each year's interval spent rolling (0.35 = snap in the last 35%). Ignored when `rate` is set. */
  rollShare?: number;
  /** Count speed in years per frame (≥ 0). Enables frame-based, rate-aware rolling. */
  rate?: number;
  /** With `rate`: frames one roll takes (the in-between frames are evenly spaced steps). */
  rollFrames?: number;
  style?: React.CSSProperties;
};

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

/** Roll progress (0 = rest, 1 = next year) for a fractional year. */
const rollAt = (frac: number, rollShare: number, rate: number | undefined, rollFrames: number) => {
  let t: number;
  if (rate === undefined) {
    t = (frac - (1 - rollShare)) / rollShare;
  } else {
    if (rate <= 0 || 1 / rate < rollFrames + 1 - 1e-6) {
      // Too fast to show a readable roll: clean snaps.
      return 0;
    }
    // Frames left until the next year lands; the roll occupies the last `rollFrames` of them.
    const toNext = (1 - frac) / rate;
    t = 1 - toNext / rollFrames;
  }
  t = Math.min(1, Math.max(0, t));
  // Mechanical snap, no overshoot.
  return t * t * (3 - 2 * t);
};

export const YearCounter: React.FC<YearCounterProps> = ({
  value,
  size = TYPE.display,
  color = COLOR.ink,
  weight = 700,
  digits = 4,
  rollShare = 0.35,
  rate,
  rollFrames = 3,
  style,
}) => {
  // Guard against float noise just below an integer (e.g. 2020.9999999 → 2021 at rest).
  const v = Math.abs(value - Math.round(value)) < 1e-6 ? Math.round(value) : value;
  const whole = Math.floor(v);
  const frac = v - whole;
  const roll = rollAt(frac, rollShare, rate, rollFrames);

  const columns: number[] = [];
  for (let k = digits - 1; k >= 0; k--) {
    const place = 10 ** k;
    const d = Math.floor(whole / place) % 10;
    // A higher digit rolls only while every lower digit is 9 and rolling over.
    const lowerAllNines = whole % place === place - 1;
    const pos = d + (k === 0 || lowerAllNines ? roll : 0);
    columns.push(pos);
  }

  const lineHeight = size * 1.0;
  return (
    <div
      style={{
        display: "inline-flex",
        fontFamily: FONT_FAMILY,
        fontSize: size,
        fontWeight: weight,
        color,
        lineHeight: `${lineHeight}px`,
        height: lineHeight,
        overflow: "hidden",
        letterSpacing: "-0.02em",
        fontVariantNumeric: "tabular-nums",
        ...style,
      }}
    >
      {columns.map((pos, i) => (
        <div key={i} style={{ position: "relative", height: lineHeight, overflow: "hidden" }}>
          <div style={{ translate: `0px ${-pos * lineHeight}px` }}>
            {DIGITS.map((ch, j) => (
              <div key={j} style={{ height: lineHeight }}>
                {ch}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
