/**
 * Per-car reel: 18 s at 30 fps = 540 frames (NOT the brand reel's DURATION = 360 in
 * ../timeline.ts). Scenes are joined by short crossfades in a <TransitionSeries>, so each scene's
 * Sequence overlaps its neighbours by TRANSITION frames; each crossfade is centred on the scene
 * boundary (56, 150, 390).
 *
 *   0–55     Intro      `git checkout <hash>` types itself over the commit rail (frame 0 = empty sheet)
 *   56–149   Year       counter rolls up to the car's year; make · country land under it
 *   150–389  Elevation  the side view draws on + dimensions; commit node, name, year, hash underneath
 *   390–539  Signature  the JL mark signs itself at the centre, holds, then un-signs in reverse
 *                       (back to the empty sheet of frame 0 — the loop point)
 */
export const CAR_REEL = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 540,
} as const;

/** Crossfade length between scenes. */
export const TRANSITION = 12;

/** Scene Sequences in ABSOLUTE frames (from / length), overlapping by TRANSITION. */
export const SCENE = {
  intro: { from: 0, durationInFrames: 62 },
  year: { from: 50, durationInFrames: 106 },
  elevation: { from: 144, durationInFrames: 252 },
  signature: { from: 384, durationInFrames: 156 },
} as const;

/** Beats, ABSOLUTE frames. */
export const BEAT = {
  /** Intro: the rail draws across, the node pops on it, the command types, git answers. */
  railIn: [2, 14],
  nodeIn: [8, 14],
  command: [12, 30],
  answer: [32, 44],
  /** Year scene. */
  yearIn: [58, 70],
  count: [66, 118],
  origin: [120, 132],
  /** Side view: draw-on progress 0 → 1, while the camera pulls out from the front wheel. */
  ink: [156, 290],
  zoomOut: [160, 214],
  dimLength: [276, 298],
  dimWheelbase: [288, 310],
  /** Commit node, name, year and hash under the drawing (≈2 s of reading before the crossfade). */
  card: [292, 322],
  /**
   * Instagram cover / web poster: the end of the year scene — make · country has typed in (origin ends 132)
   * and the crossfade to the drawing has not started (144). Rendered from Covers/CarReelCover; scripts/render-ig-covers.mjs reads this line (keep `cover: <number>,`).
   */
  cover: 140,
  /** JL signature: pens sign, hatch seals to solid, hold, then the same motion in reverse. */
  signStart: 402,
  signDone: 420,
  unsignStart: 498,
} as const;

/** Frame on which the reverse ends (the mark is gone): mirrors the signing span. */
export const UNSIGN_END = BEAT.unsignStart + (BEAT.signDone - BEAT.signStart);

/** First year on the counter (Benz Patent-Motorwagen, as in the brand reel). */
export const COUNT_FROM_YEAR = 1886;

/**
 * Centred 4:5 (1080×1350) crop of the 9:16 master, for the web dossier (ffmpeg, see
 * scripts/render-car-reels.mjs). Everything essential lives inside CORE, which is inside both this
 * crop and the Reels safe area.
 */
export const CROP_4X5 = { width: 1080, height: 1350, x: 0, y: (1920 - 1350) / 2 } as const;
export const CORE = { left: 80, right: 1000, top: 330, bottom: 1590 } as const;

/** Seconds the camera stays on the front tyre (while it draws) before the zoom-out. Override per render with `axleHold`. */
export const AXLE_HOLD_DEFAULT = 1.2;
