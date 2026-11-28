import { Easing, interpolate } from "remotion";

/**
 * Easing presets. Engineering, not playful: crisp, decisive, never bouncy or springy-organic.
 * `site` is the live site's `--ease` (global.css).
 */
export const EASE = {
  site: Easing.bezier(0.2, 0.7, 0.2, 1),
  /** Decisive in-out for moves that start and stop on a mark (camera snaps, chip slides). */
  snap: Easing.bezier(0.7, 0, 0.2, 1),
  /** Fast out, long settle: line draws, pops, readouts locking. */
  out: Easing.bezier(0.16, 1, 0.3, 1),
  /** Accelerate away: things leaving frame, collapses. */
  in: Easing.bezier(0.6, 0, 0.9, 0.3),
  linear: Easing.linear,
} as const;

type EasingFn = (t: number) => number;

/**
 * 0→1 progress of `frame` between `from` and `to` (clamped). Safe when `to <= from` (acts as a step).
 */
export const ramp = (frame: number, from: number, to: number, easing: EasingFn = EASE.site): number => {
  if (to <= from) {
    return frame >= from ? 1 : 0;
  }
  return interpolate(frame, [from, to], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
};

/** Up then down: 0→1 over [inFrom, inTo], hold, 1→0 over [outFrom, outTo]. */
export const window01 = (
  frame: number,
  inFrom: number,
  inTo: number,
  outFrom: number,
  outTo: number,
  easing: EasingFn = EASE.site,
): number => Math.min(ramp(frame, inFrom, inTo, easing), 1 - ramp(frame, outFrom, outTo, easing));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Deterministic pseudo-random in [0, 1) from an integer/string seed (no Math.random in renders). */
export const hash01 = (seed: number | string): number => {
  let h = 0x811c9dc5;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

/** Zero-padded fixed-width number, e.g. pad(42.5, 6, 2) → "042.50". */
export const pad = (value: number, width: number, decimals = 0) => {
  const fixed = Math.abs(value).toFixed(decimals);
  const sign = value < 0 ? "-" : "";
  return sign + fixed.padStart(width - sign.length, "0");
};
