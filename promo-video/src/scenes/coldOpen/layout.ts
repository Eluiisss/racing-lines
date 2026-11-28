import { COLD_OPEN, SCENES } from "../../timeline";
import { EASE, clamp01, hash01, lerp, ramp } from "../../lib/ease";
import { PAPER_ORIGIN } from "../../components/Paper";

/**
 * Scene 1 · Cold open: geometry + motion. Scene-local frames (= absolute frames for this scene).
 *
 * Everything below is in DATUM-LOCAL pixels (origin = the datum point, +y down) unless stated.
 * The datum is pinned to a node of the paper's 200px grid, so the crosshair axes register exactly
 * with a grid line pair for the whole scene, and the readouts match the paper rulers.
 */

export const LAST = SCENES.coldOpen.durationInFrames - 1; // 89
export const LOCK = COLD_OPEN.lock; // 38

/* ---------------------------------------------------------------------------------------- */
/* Datum + camera                                                                           */
/* ---------------------------------------------------------------------------------------- */

/** Mirrors the drift <PaperLayer> applies (src/components/Backdrop.tsx): px per frame. */
export const PAPER_DRIFT = { x: 0.15, y: -0.5 } as const;

/** Datum in frame pixels at frame 0: the frame centre, which is a major-grid node. */
export const DATUM_FRAME = { x: 540, y: 960 } as const;

/** Datum in paper coordinates: the values the rulers read under it (round majors, on the grid). */
export const DATUM_PAPER = { x: DATUM_FRAME.x + PAPER_ORIGIN.x, y: DATUM_FRAME.y + PAPER_ORIGIN.y } as const;

/** Datum in frame pixels: rides on the drifting paper. */
export const datumAt = (f: number) => ({
  x: DATUM_FRAME.x + PAPER_DRIFT.x * f,
  y: DATUM_FRAME.y + PAPER_DRIFT.y * f,
});

/**
 * Slow push-in toward the datum. Three depth planes scale at slightly different rates
 * (construction < ink < instrument) for a little parallax against the unscaled paper.
 */
export const PUSH = { back: 0.045, ink: 0.06, front: 0.07 } as const;
export const zoomAt = (f: number, plane: keyof typeof PUSH) => 1 + PUSH[plane] * ramp(f, 0, LAST, EASE.linear);

/* ---------------------------------------------------------------------------------------- */
/* Drawing (P207 side elevation, front wheel)                                               */
/* ---------------------------------------------------------------------------------------- */

type Bbox = [number, number, number, number];

export const P207 = {
  file: "svg/cars/p207-side.svg",
  /** Hub-cap centre (manifest `hub`, r 20.06 — fits the drawn cap with rms 0.00). The datum. */
  hub: [270.5, 499.99] as [number, number],
  /** Wheel face circle (manifest `face`) = the dashed sidewall ring (fit rms 0.48). */
  face: { cx: 264.7, cy: 499.99, r: 156.48 },
  /** Tyre outline: closed ellipse; its lowest point is the ground contact (manifest `ground`). */
  tyre: { bbox: [103.71, 331.13, 343.09, 326.12] as Bbox, ground: [275.25, 657.25] as [number, number] },
  /** Wheel-arch lip, traced as one chain: front flank (bottom-left → up) then the arc over the top. */
  arch: [
    [70.45, 323.21, 94.48, 245.39],
    [164.93, 295.59, 319.34, 245.56],
  ] as Bbox[],
} as const;

/** Drawing units → px at zoom 1 (the whole car would be ~4.4 frame widths wide). */
export const SCALE = 2.45;

/** Drawing point → datum-local px (at zoom 1). */
export const toLocal = (x: number, y: number) => ({ x: (x - P207.hub[0]) * SCALE, y: (y - P207.hub[1]) * SCALE });

/* ---------------------------------------------------------------------------------------- */
/* Ink bloom (42 → 89)                                                                      */
/* ---------------------------------------------------------------------------------------- */

/**
 * The wheel blooms out of the hub, then the bloom turns: a spiral wavefront. Beyond the hub every
 * stroke also waits for a sweep that runs COUNTER-clockwise from half past seven (the way a
 * left-facing car's wheel turns when it rolls forward), so at the cut the upper-left sector —
 * where the readouts live — is still blank paper.
 */
export const INK = {
  start: COLD_OPEN.ink[0],
  /** Radial wavefront: radius at `start`, speed (drawing units, units / frame). */
  r0: 6,
  radialSpeed: 4,
  /** Angular sweep: start angle (deg, 90 = 6 o'clock, 180 = 9 o'clock), speed (deg / frame, counter-clockwise). */
  sweepFrom: 130,
  sweepSpeed: 10,
  /** The sweep fades in between these radii: the hub blooms evenly, the spokes sweep. */
  sweepR: [22, 40] as [number, number],
  /** Pen speed along each run (drawing units / frame). */
  penSpeed: 2.6,
  /** Detail lags the contours (frames). */
  tierLag: { 1: 4, 2: 2, 3: 0 } as Record<1 | 2 | 3, number>,
  jitter: 1.5,
  /** Only strokes inside the rim bloom (the tyre and arch are traced by the contour pens). */
  maxR: 136,
} as const;

/** Counter-clockwise phase (deg, 0–360) of an angle from the sweep start. */
const sweepPhase = (deg: number) => (((INK.sweepFrom - deg) % 360) + 360) % 360;

/** Frame a run starting at (r, angle) — drawing units / deg — begins to draw (before tier lag + jitter). */
export const inkStartFrame = (r: number, deg: number) => {
  const w = ramp(r, INK.sweepR[0], INK.sweepR[1], EASE.linear);
  return INK.start + Math.max(0, r - INK.r0) / INK.radialSpeed + (w * sweepPhase(deg)) / INK.sweepSpeed;
};

/* ---------------------------------------------------------------------------------------- */
/* Contour pens: each dimension that lands sets two pens off from the point it measured      */
/* ---------------------------------------------------------------------------------------- */

export type ContourSpec = {
  /** First frame a pen moves. */
  start: number;
  /** Pen speed, drawing units per frame (constant: the cut lands mid-stroke). */
  speed: number;
  /** Frames to reach full speed (a pen touching down, not a line popping on). */
  accel: number;
  /**
   * Per-pen speed factors, in the order contourRunsFrom() returns the runs ([0] = along the
   * path direction, [1] = against it). Two plotter pens never run in perfect mirror image.
   */
  pens: [number, number];
};

/** Ø lands on 58 → the tyre outline is traced up both flanks from the ground contact. */
export const TYRE_PENS: ContourSpec = { start: COLD_OPEN.dimension1 + 1, speed: 7.2, accel: 4, pens: [1, 0.84] };
/** R lands on 72 → the arch lip is traced both ways from the point its arrow touches. */
export const ARCH_PENS: ContourSpec = { start: COLD_OPEN.dimension2, speed: 8.5, accel: 3, pens: [0.9, 1.2] };

/** Length drawn (drawing units) by pen `pen` of a contour at frame f. */
export const contourDrawn = (spec: ContourSpec, f: number, pen: number) => {
  const t = f - spec.start;
  if (t <= 0) {
    return 0;
  }
  const v = spec.speed * (spec.pens[pen] ?? 1);
  // Constant acceleration up to full speed, then constant speed.
  return t < spec.accel ? (v * t * t) / (2 * spec.accel) : v * (t - spec.accel / 2);
};

/* ---------------------------------------------------------------------------------------- */
/* Construction axes (2 → 20)                                                               */
/* ---------------------------------------------------------------------------------------- */

/** Already a short graduated cross on frame 0 (the poster frame), then grows out with the grid. */
export const axesAt = (f: number) => lerp(0.16, 1, ramp(f, 0, 20, EASE.out));

/* ---------------------------------------------------------------------------------------- */
/* Crosshair arms (10 → 38)                                                                 */
/* ---------------------------------------------------------------------------------------- */

export const ARM = {
  /** Locked: arm spans [gap, gap + length] from the datum. */
  gap: 22,
  length: 128,
  /** Parked in the sheet border from frame 0 (stub), deployed length while travelling (reach). */
  stub: 44,
  reach: 220,
  /** Pre-lock rest position: the latch closes the last few px on the lock frame. */
  preGap: 34,
  /** The arms run out of the sheet border (SHEET_INSET 44 → ≈ 490 / 900 px from the datum). */
  startH: 490,
  startV: 900,
} as const;

/**
 * Each arm first DEPLOYS out of the sheet border (`from` → `from + 3`, EASE.out: a crisp event),
 * then TRAVELS to the detent (`travel` → `to`, EASE.snap). A mechanical cascade on the sweep
 * cue (two slides, the right one ≈ 2 frames late): left arm 10, right arm 12, vertical arms 14.
 * The horizontal pair reaches the detent together on 33, the vertical pair on 36; all latch on 38.
 */
const [C0] = COLD_OPEN.converge;
export const ARM_L = { from: C0, travel: C0 + 2, to: 33 } as const;
export const ARM_R = { from: C0 + 2, travel: C0 + 4, to: 33 } as const;
export const ARM_V = { from: C0 + 4, travel: C0 + 6, to: 36 } as const;
const DEPLOY = 3;
const TAIL_LAG = 2;

type ArmSpan = { head: number; tail: number };

const armSpan = (f: number, start: number, span: { from: number; travel: number; to: number }): ArmSpan => {
  if (f >= LOCK) {
    return { head: ARM.gap, tail: ARM.gap + ARM.length };
  }
  // Parked stub → full reach out of the border.
  const out = lerp(ARM.stub, ARM.reach, ramp(f, span.from, span.from + DEPLOY, EASE.out));
  const run = start - ARM.reach - ARM.preGap;
  const headTravel = run * ramp(f, span.travel, span.to, EASE.snap);
  // The tail never leaves the border until the head pulls it, follows a couple of frames late
  // and travels further: the arm is long while it travels and compacts into the detent.
  const tailRun = start - ARM.length - ARM.preGap;
  const tailTravel = tailRun * ramp(f, span.travel + TAIL_LAG, span.to + TAIL_LAG, EASE.snap);
  return { head: start - out - headTravel, tail: start - tailTravel };
};

export const armL = (f: number) => armSpan(f, ARM.startH, ARM_L);
export const armR = (f: number) => armSpan(f, ARM.startH, ARM_R);
export const armV = (f: number) => armSpan(f, ARM.startV, ARM_V);

/** Registration jolt on the latch: ≤ 2px, one direction, settles in 2 frames (no overshoot). */
export const joltAt = (f: number) => {
  if (f === LOCK) return { x: 1.5, y: 1.5 };
  if (f === LOCK + 1) return { x: 0.5, y: 0.5 };
  return { x: 0, y: 0 };
};

/* ---------------------------------------------------------------------------------------- */
/* Readouts (14 → 38)                                                                       */
/* ---------------------------------------------------------------------------------------- */

/**
 * Readout value at frame f: rides the arm travel, then hunts in the last hundredths around the
 * target while the arms sit in the detent, and freezes EXACTLY on the latch.
 */
export const readoutAt = (f: number, axis: "x" | "y") => {
  const target = axis === "x" ? DATUM_PAPER.x : DATUM_PAPER.y;
  if (f >= LOCK) {
    return target;
  }
  // X settles with the later horizontal arm, Y with the vertical pair.
  const span = axis === "x" ? ARM_R : ARM_V;
  const travel = ramp(f, span.travel, span.to, EASE.snap);
  // Hunting: ± a few tenths around the target, decaying into the latch (deterministic). Never
  // exactly on target before the latch: only the lock may print the clean value.
  const amp = 0.6 * ramp(f, span.to - 5, span.to - 1, EASE.linear) * lerp(1, 0.15, ramp(f, span.to, LOCK - 1, EASE.linear));
  const h = hash01(`${axis}:${f}`) - 0.5;
  const hunt = amp > 0 ? Math.sign(h || 1) * Math.max(Math.abs(h) * 2 * amp, 0.04) : 0;
  return clamp01(travel) * target + hunt;
};

/* ---------------------------------------------------------------------------------------- */
/* Reticle (34 → 50)                                                                        */
/* ---------------------------------------------------------------------------------------- */

export const RETICLE = {
  /** Locked radius: clear of the hub-cap rings (≈ 76px). */
  r: 94,
  /** Loose ring while the arms settle: sweeps on wide, then closes in on the lock. */
  looseFrom: 128,
  looseTo: 108,
  /** Graduated outer ring (protractor): inner radius, minor/major tick length. */
  ringR: 120,
  ringMinor: 6,
  ringMajor: 13,
} as const;

/** Radius of the reticle at frame f (before the lock: loose, closing; from the lock: tight). */
export const reticleRadiusAt = (f: number) => {
  if (f >= LOCK) {
    return RETICLE.r;
  }
  // Quadratic: it closes faster and faster, and the latch takes the last (largest) step.
  return lerp(RETICLE.looseFrom, RETICLE.looseTo, ramp(f, COLD_OPEN.reticle[0] + 1, LOCK, (t) => t * t));
};

/* ---------------------------------------------------------------------------------------- */
/* Readouts + datum symbol                                                                  */
/* ---------------------------------------------------------------------------------------- */

/** Text block left of the datum (the sector the ink reaches last), right-aligned. */
export const READOUT = {
  size: 44,
  /** Right edge of the block (left of the datum). */
  right: -170,
  /** Baselines (cap height ≈ 0.7em). Both lines sit above the left arm. */
  xBaseline: -76,
  yBaseline: -18,
} as const;

/** "DATUM [A]" line on top of the readouts: boxed letter right-aligned with the block. */
export const DATUM_TAG = { box: 40, cy: -150, letter: 28, label: 26 } as const;

/**
 * Clearance around the text block (front-plane px): ink is interrupted here, as a drafter breaks
 * linework around an annotation. x0/x1/y0/y1 = left/right/top/bottom.
 */
export const TEXT_CLEARANCE = { x0: -450, x1: -152, y0: -188, y1: -3 } as const;

/* ---------------------------------------------------------------------------------------- */
/* Dimensions (58, 72)                                                                      */
/* ---------------------------------------------------------------------------------------- */

const face = toLocal(P207.face.cx, P207.face.cy);

export const DIM_FACE = {
  cx: face.x,
  cy: face.y,
  r: P207.face.r * SCALE,
  /** Dimension line offset below the circle. */
  lineY: face.y + P207.face.r * SCALE + 74,
  label: `Ø ${(P207.face.r * 2).toFixed(2)}`,
} as const;

/**
 * Radius from datum A to the arch lip along this bearing (deg, -90 = 12 o'clock). The contact
 * point and the value are measured on the drawing at runtime (see ArchDimension).
 */
export const DIM_ARCH = {
  bearing: -72,
  /** Leader: elbow distance beyond the arc and shelf length (px). */
  elbow: 46,
  shelf: 22,
} as const;
