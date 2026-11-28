import { COMMIT_TREE } from "../../timeline";
import { EASE, clamp01, lerp, ramp } from "../../lib/ease";

/**
 * Geometry + motion for Scene 2 (commit tree). Frame pixels (1080×1920), scene-local frames.
 * Everything the Signature scene needs to mirror (counter block, rows) is defined here.
 *
 * Font metrics are MEASURED from renders on this machine: FONT_FAMILY resolves to Cascadia Mono
 * (advance 0.5859em; digits/caps ≈ 0.70em tall; in a line box of height = font-size the baseline
 * sits at 0.85em and the digit tops at 0.15em).
 */

/** Monospace advance width in em (Cascadia Mono = 1200/2048). */
export const ADVANCE = 0.5859;
/** Cap / digit height in em. */
export const CAP = 0.7;

/** Width of a single-line monospace string, including the trailing letter-spacing Chrome adds. */
export const textWidth = (text: string, size: number, trackingEm = 0) => text.length * (ADVANCE + trackingEm) * size;

/* ------------------------------------------------------------------------------------------ */
/* Horizontal grid                                                                            */
/* ------------------------------------------------------------------------------------------ */
export const GRID = {
  /** Left edge of the counter, the branch bars and the rail-year column. */
  left: 90,
  /** Right edge of the branch bars and card frames. */
  right: 990,
  /** Rail years are right-aligned on this x (ink spans ≈ 80–226 at 64px). */
  yearRight: 230,
  /** Trunk / node centre. */
  trunkX: 262,
  /** Card frame left edge (dashed connector runs node → here). */
  cardLeft: 310,
  /** Card content inset. */
  cardPad: 26,
} as const;

export const CARD_CONTENT_LEFT = GRID.cardLeft + GRID.cardPad;
export const CARD_CONTENT_RIGHT = GRID.right - GRID.cardPad;

/* ------------------------------------------------------------------------------------------ */
/* Fixed header: counter block + title-block table + branch bar                               */
/* ------------------------------------------------------------------------------------------ */
export const COUNTER = {
  /** YearCounter `size` (font-size = line box height). */
  size: 220,
  weight: 600,
  /** Left edge / top of the YearCounter line box. */
  left: GRID.left,
  top: 236,
  /** Visible digit window (the odometer is clipped to it). Digits ink: top+33 → top+187. */
  windowTop: 253,
  windowBottom: 439,
  /** "YEAR" micro label baseline. */
  labelBaseline: 242,
} as const;

/** Width of one odometer column: advance + YearCounter's -0.02em tracking (measured 124.5px). */
export const COUNTER_COL = (ADVANCE - 0.02) * COUNTER.size;
export const COUNTER_RIGHT = COUNTER.left + COUNTER_COL * 4;

export const TABLE = {
  left: 640,
  right: GRID.right,
  top: COUNTER.windowTop,
  bottom: COUNTER.windowBottom,
  keyX: 656,
  dividerX: 744,
  valueX: 760,
} as const;

export const BRANCH_BAR = {
  top: 468,
  height: 52,
} as const;

/** The tree scrolls beneath this line (bottom edge of the top branch bar). */
export const CLIP_Y = BRANCH_BAR.top + BRANCH_BAR.height;

/* ------------------------------------------------------------------------------------------ */
/* Rows (one per car). Offsets are relative to the node centre y.                             */
/* ------------------------------------------------------------------------------------------ */
export const ROW = {
  /** Tree distance between consecutive nodes. */
  pitch: 370,
  /** Screen y of node 0 before the camera moves. Node 1 lands one pitch below it; from node 2 on
   *  the camera snaps one pitch per commit so every new node lands on LAND_Y (≈ 1300: the active
   *  row sits in the lower-middle of the sheet and the end-of-branch bar finishes near SAFE.bottom). */
  firstY: 930,
  nodeR: 22,
  cardTop: -196,
  cardBottom: 106,
  /** Hash badge + commit message, two lines at TYPE_ROW.meta: `hash type(scope):` / `subject`. */
  hashTop: -176,
  hashHeight: 40,
  metaBaseline: -145,
  meta2Baseline: -108,
  separatorY: -88,
  /** make · country code + badges. */
  labelBaseline: -44,
  chipHeight: 32,
  /** Model name and the rail year share this baseline (caps centred on the node). */
  titleBaseline: 22,
  /** Designation + tag. */
  descBaseline: 72,
} as const;

/** Where every node from the 2nd on lands (camera target). */
export const LAND_Y = ROW.firstY + ROW.pitch;

export const TYPE_ROW = {
  year: 64,
  title: 64,
  label: 30,
  desc: 30,
  /** Hash + commit message: legible on a phone for the active row (≥ TYPE.label). */
  meta: 30,
  chip: 22,
  tag: 22,
  /** Year-gap dimension on the rail (texture). */
  dim: 22,
} as const;

/* ------------------------------------------------------------------------------------------ */
/* Motion                                                                                     */
/* ------------------------------------------------------------------------------------------ */
const N = COMMIT_TREE.nodeFrames;

/** Camera moves (EASE.snap) take this long and land exactly on the node's pop frame. */
export const MOVE_FRAMES = 8;
/** After the last landing the camera keeps creeping (px / frame) so the hold never freezes. */
export const HOLD_DRIFT = 0.6;

/** Camera offset (px the tree has scrolled up) at a local frame. Nodes 0–1 fill the screen,
 *  then one snap per commit for nodes 2–4, then a slow creep until the cut. */
export const cameraAt = (f: number): number => {
  let c = 0;
  for (let i = 2; i < N.length; i++) {
    c += ROW.pitch * ramp(f, N[i] - MOVE_FRAMES, N[i], EASE.snap);
  }
  const last = N[N.length - 1];
  c += HOLD_DRIFT * Math.max(0, f - last) * ramp(f, last, last + 8, EASE.linear);
  return c;
};

/** Screen y of a tree-space y (tree y 0 = node 0). */
export const treeToScreen = (treeY: number, f: number) => ROW.firstY + treeY - cameraAt(f);

/** Screen y of node `i` at frame f. */
export const nodeScreenY = (i: number, f: number) => treeToScreen(i * ROW.pitch, f);

/** Trunk run-out between the last card and the end-of-branch bar. */
export const END_GAP = 130;

/** End-of-branch bar top, tree space. */
export const END_BAR_TREE_Y = 4 * ROW.pitch + ROW.cardBottom + END_GAP;

/** Pen speed between nodes (tree px / frame): one pitch per node interval. */
const PEN_SPEED = ROW.pitch / (N[1] - N[0]);
/** The pen passes each node this far below its centre when the ring starts sweeping. */
const PEN_LEAD = 30;

/**
 * Trunk tip in tree space. Frame 0: a first segment hangs below the branch bar; a fast stroke
 * reaches node 0 by the time its ring sweeps (the counter's 1886→1963 rush); then a steady pen
 * passes every node 3 frames before it pops; it decelerates into the end-of-branch bar at 80.
 */
export const trunkTipAt = (f: number): number => {
  const first = N[0] - 3;
  const last = N[N.length - 1] - 3;
  const start = CLIP_Y + 120 - ROW.firstY;
  if (f <= first) {
    // Linear, like the counter's 1886 → 1963 rush it accompanies.
    return lerp(start, PEN_LEAD, ramp(f, 0, first, EASE.linear));
  }
  if (f <= last) {
    return PEN_LEAD + (f - first) * PEN_SPEED;
  }
  const atLast = PEN_LEAD + (last - first) * PEN_SPEED;
  const end = COMMIT_TREE.trunk[1];
  // Cubic Hermite: leaves the last node at exactly the pen speed and comes to rest on the bar.
  const T = end - last;
  const t = clamp01((f - last) / T);
  const D = END_BAR_TREE_Y - atLast;
  return atLast + (t * t * t - 2 * t * t + t) * PEN_SPEED * T + (3 * t * t - 2 * t * t * t) * D;
};

/** Opacity for content approaching the header edge: 1 below CLIP_Y + 70 → 0 at CLIP_Y + 10. */
export const fadeByY = (y: number) => clamp01((y - (CLIP_Y + 10)) / 60);

/** Index of the newest committed node at frame f (-1 before the first pop). */
export const headIndexAt = (f: number) => {
  let h = -1;
  N.forEach((n, i) => {
    if (f >= n) h = i;
  });
  return h;
};

/** 0→1 over [from, to] but already partly done ON `from` (so a beat shows on its own frame). */
export const onBeat = (f: number, from: number, to: number, easing = EASE.out) =>
  f < from ? 0 : ramp(f, from - 1, to, easing);
