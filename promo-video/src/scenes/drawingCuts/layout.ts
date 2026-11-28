import type { Box } from "../../lib/drawing";
import { EASE, clamp01, lerp, ramp } from "../../lib/ease";
import { VIDEO } from "../../theme";

/**
 * Geometry + motion helpers for Scene 3 (drawing cuts). Frame pixels (1080×1920), CUT-local frames
 * (each cut is its own <Sequence>, so frame 0 is the hard cut / engine start).
 *
 * Font metrics as measured for the commit tree (the site's mono stack renders with a 0.5859em
 * advance and ≈0.70em caps here).
 */

export const ADVANCE = 0.5859;
export const CAP = 0.7;

/** Width of a single-line monospace string, including the trailing letter-spacing Chrome adds. */
export const textWidth = (text: string, size: number, trackingEm = 0) => text.length * (ADVANCE + trackingEm) * size;

/** Shared text column (same left/right edges as the commit tree's GRID). */
export const COL = {
  left: 90,
  right: 990,
} as const;

/* ------------------------------------------------------------------------------------------ */
/* Camera: drawing units → frame pixels                                                        */
/* ------------------------------------------------------------------------------------------ */

/** screen = u · s + t */
export type Cam = { s: number; tx: number; ty: number };

/** A camera pose: the drawing point `focus` (viewBox units) sits at frame point (ax, ay), `s` px per unit. */
export type Pose = { s: number; ax: number; ay: number };

export const camFrom = (focus: readonly [number, number], p: Pose): Cam => ({
  s: p.s,
  tx: p.ax - focus[0] * p.s,
  ty: p.ay - focus[1] * p.s,
});

export const toScreen = (c: Cam, u: readonly [number, number]): [number, number] => [c.tx + u[0] * c.s, c.ty + u[1] * c.s];
export const sx = (c: Cam, ux: number) => c.tx + ux * c.s;
export const sy = (c: Cam, uy: number) => c.ty + uy * c.s;

/**
 * Camera move inside a cut: an EASE.out sweep across the WHOLE cut, so it is at full speed on the
 * cut frame (the snap) and settles over the first third, blended with a linear share (`creep`) so
 * the camera is still visibly travelling into the hard cut out instead of drifting to a stop.
 */
export const poseAt = (f: number, from: Pose, to: Pose, duration: number, creep = 0.36): Pose => {
  const x = ramp(f, 0, duration - 1, EASE.linear);
  const t = (1 - creep) * EASE.out(x) + creep * x;
  return { s: lerp(from.s, to.s, t), ax: lerp(from.ax, to.ax, t), ay: lerp(from.ay, to.ay, t) };
};

/** Union of the frame rect (+margin) seen through every camera, in viewBox units (static per cut). */
export const visibleRegion = (cams: Cam[], margin = 80): Box => {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const c of cams) {
    x0 = Math.min(x0, (-margin - c.tx) / c.s);
    x1 = Math.max(x1, (VIDEO.width + margin - c.tx) / c.s);
    y0 = Math.min(y0, (-margin - c.ty) / c.s);
    y1 = Math.max(y1, (VIDEO.height + margin - c.ty) / c.s);
  }
  return [x0, y0, x1 - x0, y1 - y0];
};

/* ------------------------------------------------------------------------------------------ */
/* Focus "breath": blur sigma across a cut                                                     */
/* ------------------------------------------------------------------------------------------ */

/** Soft on the cut → pulls focus to `sharp` at `at` (fraction of the cut) → drifts back to `end`. */
export const breath = (f: number, duration: number, start: number, sharp: number, end: number, at = 0.36) => {
  const peak = (duration - 1) * at;
  if (f <= peak) {
    return lerp(start, sharp, ramp(f, 0, peak, EASE.out));
  }
  return lerp(sharp, end, ramp(f, peak, duration - 1, EASE.site));
};

/** 0→1 over [from, to] but already partly done ON `from` (a beat shows on its own frame). */
export const onBeat = (f: number, from: number, to: number, easing = EASE.out) => (f < from ? 0 : ramp(f, from - 1, to, easing));

/** Linear 0→1 helper for type-on. */
export const lin = (f: number, from: number, to: number) => ramp(f, from, to, EASE.linear);

export { clamp01, lerp };
