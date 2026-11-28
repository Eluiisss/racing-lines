import { interpolate } from "remotion";
import { ARCHIVE } from "../../lib/archive";
import { CENTER, VIDEO } from "../../theme";
import { CURRENT_YEAR, SIGNATURE } from "../../timeline";
import { EASE, clamp01, lerp, ramp } from "../../lib/ease";

/**
 * Scene 4 · Signature — geometry + motion (frame pixels 1080×1920, scene-local frames 0–74).
 *
 * Every visual beat is derived from SIGNATURE in src/timeline.ts (the sound cues sit on the same
 * numbers). Font metrics are MEASURED from renders on this machine: FONT_FAMILY resolves to
 * Cascadia Mono (advance 0.586em; caps/digits 0.71em tall; with line-height = font-size the digit
 * tops sit at 0.15em and the baseline at 0.85em).
 */

export const MONO = { advance: 0.586, cap: 0.71, top: 0.15, baseline: 0.85 } as const;

/** Advance width of a single-line monospace string (Chrome adds letter-spacing after every glyph). */
export const advanceWidth = (text: string, size: number, trackingEm = 0) => text.length * (MONO.advance + trackingEm) * size;

/** Ink width: the advance width without the trailing letter-spacing. */
export const inkWidth = (text: string, size: number, trackingEm = 0) => advanceWidth(text, size, trackingEm) - trackingEm * size;

const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/* ------------------------------------------------------------------------------------------ */
/* Horizontal grid — same edges, year column and trunk as Scene 2's commit tree                */
/* ------------------------------------------------------------------------------------------ */
export const COL = {
  left: 90,
  right: 990,
  /** Years are right-aligned on this x. */
  yearRight: 230,
  trunkX: 262,
  /** Make / model text column. */
  text: 310,
} as const;

/* ------------------------------------------------------------------------------------------ */
/* Toolbar: ORDER label + two chips (the site's `.toolbar__group`, stacked as on mobile)       */
/* ------------------------------------------------------------------------------------------ */
export const TOOLBAR = {
  ruleTop: 442,
  labelBaseline: 486,
  chipTop: 510,
  chipHeight: 92,
  ruleBottom: 628,
  gap: 12,
  textSize: 44,
  trackingEm: 0.06,
  arrowW: 18,
  arrowGap: 16,
  radius: 3,
} as const;

export const CHIP_W = (COL.right - COL.left - TOOLBAR.gap) / 2;
export const chipX = (k: 0 | 1) => COL.left + k * (CHIP_W + TOOLBAR.gap);
export const CHIP_LABELS = ["Oldest first", "Newest first"] as const;
/** Text baseline inside a chip (caps centred). */
export const CHIP_BASELINE = TOOLBAR.chipTop + TOOLBAR.chipHeight / 2 + (MONO.cap * TOOLBAR.textSize) / 2;
/** Left edge of the arrow + label group, centred in the chip. */
export const chipContentLeft = (k: 0 | 1) => {
  const content = TOOLBAR.arrowW + TOOLBAR.arrowGap + inkWidth(CHIP_LABELS[k].toUpperCase(), TOOLBAR.textSize, TOOLBAR.trackingEm);
  return chipX(k) + (CHIP_W - content) / 2;
};

/* ------------------------------------------------------------------------------------------ */
/* Compact commit log (one row per car)                                                        */
/* ------------------------------------------------------------------------------------------ */
export const LOG = {
  slot0: 758,
  pitch: 165,
  nodeR: 20,
  trunkTop: 668,
  trunkTail: 60,
  yearSize: 56,
  titleSize: 48,
  metaSize: 24,
  hashSize: 24,
  /** Offsets from the node centre. */
  metaBaseline: -36,
  hashHeight: 34,
  hashPadX: 11,
} as const;

export const slotY = (slot: number) => LOG.slot0 + slot * LOG.pitch;
/** Dashed row separators: midway between a title baseline and the next row's meta caps. */
export const DIVIDER_OFFSET = (LOG.pitch - 36) / 2;
export const TITLE_BASELINE = (MONO.cap * LOG.titleSize) / 2;
export const HASH_W = inkWidth("0000000", LOG.hashSize) + 2 * LOG.hashPadX;

/** YearCounter column width at a given size (advance + its -0.02em tracking). */
export const counterWidth = (size: number) => 4 * (MONO.advance - 0.02) * size;

/** Index of the newest car (the branch HEAD). */
export const HEAD_INDEX = ARCHIVE.length - 1;

/* ------------------------------------------------------------------------------------------ */
/* Camera: hard cut in at 1.15×, pulls back to 1.0 (EASE.out) onto the whole UI block          */
/* ------------------------------------------------------------------------------------------ */
/** The UI block (toolbar top rule → trunk tail) is centred on the frame; the zoom is anchored on
 *  its centre. 1.15× is the largest cut-in that keeps the 900 px-wide block inside the frame on the
 *  cut frame (COL.left 90 → x 22, COL.right 990 → x 1058; y 364–1556), so nothing is cropped. */
export const UI_TOP = TOOLBAR.ruleTop;
export const UI_BOTTOM = slotY(ARCHIVE.length - 1) + LOG.trunkTail;
export const CAMERA = { anchorX: VIDEO.width / 2, anchorY: (UI_TOP + UI_BOTTOM) / 2, from: 1.15 } as const;

export const cameraScale = (f: number) =>
  lerp(CAMERA.from, 1, ramp(f, SIGNATURE.pullBack[0], SIGNATURE.pullBack[1], EASE.out));

/** UI-space point → frame point. */
export const toFrame = (x: number, y: number, f: number) => {
  const s = cameraScale(f);
  return { x: CAMERA.anchorX + (x - CAMERA.anchorX) * s, y: CAMERA.anchorY + (y - CAMERA.anchorY) * s, s };
};

export const cameraTransform = (f: number) => {
  const s = cameraScale(f);
  return `translate(${CAMERA.anchorX} ${CAMERA.anchorY}) scale(${s}) translate(${-CAMERA.anchorX} ${-CAMERA.anchorY})`;
};

/* ------------------------------------------------------------------------------------------ */
/* Reorder (oldest → newest first). Index = ARCHIVE index; row i moves from slot i to 4 − i.    */
/*                                                                                              */
/* A full reversal makes every pair of rows cross, so text is given CLEAR LANES: rows rank by   */
/* priority (HEAD, then the Ford GT riser, the pivot P207, Trueno, Beetle). A row's text is     */
/* faded out whenever a higher-priority row's visible text is within ~0.6 of a slot, so two     */
/* labels never overprint; rows sinking to the bottom also fade their text out mid-flight (only */
/* their nodes travel), and a node is hidden while a higher-priority node passes over it.       */
/* One row lifts on each of the first four reorder ticks (reorder-ticks.wav ≈ R0 … R0 + 3), in  */
/* destination order, HEAD first; its dot pops to full (the site's hover state) as it lifts.    */
/* ------------------------------------------------------------------------------------------ */
const R0 = SIGNATURE.reorder[0];
export const REORDER: Record<number, { start: number; dur: number; sink: boolean }> = {
  4: { start: R0, dur: 6, sink: false }, // Valkyrie → top (HEAD, front)
  3: { start: R0 + 1, dur: 5, sink: false }, // Ford GT → 2nd (front)
  1: { start: R0 + 2, dur: 5, sink: true }, // Sprinter Trueno → 4th (sinks)
  0: { start: R0 + 3, dur: 5, sink: true }, // Beetle → bottom (sinks), lands on reorder[1]
};

/** 0→1 reorder progress of row i (EASE.snap: lift, dash, settle). */
export const reorderProgress = (i: number, f: number) => {
  const r = REORDER[i];
  return r ? ramp(f, r.start, r.start + r.dur, EASE.snap) : 0;
};

/** 0 → 1 → 0 over row i's flight, on TIME: in during the slow lift, out during the settle. */
export const flightAt = (i: number, f: number) => {
  const r = REORDER[i];
  if (!r) {
    return 0;
  }
  const t = (f - r.start) / r.dur;
  if (t <= 0 || t >= 1) {
    return 0;
  }
  return smooth(Math.min(t / 0.3, (1 - t) / 0.28));
};

/** Text priority, front → back (also the reverse of the draw order). */
const PRIORITY = [4, 3, 2, 1, 0] as const;
/** Slot distance below which a lower-priority label is fully hidden / fully shown again. */
const LANE: [number, number] = [0.6, 0.95];
const NODE_LANE: [number, number] = [0.2, 0.4];

/** Slot (fractional) of row i at frame f during the reorder (before the collapse pulls it up). */
const sortedSlot = (i: number, f: number) => lerp(i, ARCHIVE.length - 1 - i, reorderProgress(i, f));

/** Per-row text + node visibility (0–1) from the clear-lane rule above. */
export const laneAt = (f: number) => {
  const text: number[] = [];
  const node: number[] = [];
  const shown: { s: number; t: number }[] = [];
  const nodes: number[] = [];
  for (const i of PRIORITY) {
    const s = sortedSlot(i, f);
    const r = REORDER[i];
    let t = r?.sink ? 1 - flightAt(i, f) : 1;
    for (const o of shown) {
      if (o.t > 0.5) {
        t = Math.min(t, smooth((Math.abs(s - o.s) - LANE[0]) / (LANE[1] - LANE[0])));
      }
    }
    let n = 1;
    for (const o of nodes) {
      n = Math.min(n, smooth((Math.abs(s - o) - NODE_LANE[0]) / (NODE_LANE[1] - NODE_LANE[0])));
    }
    text[i] = t;
    node[i] = n;
    shown.push({ s, t });
    nodes.push(s);
  }
  return { text, node };
};

/** Opacity of row i's content (its clear-lane visibility). */
export const depthAt = (i: number, f: number) => laneAt(f).text[i];

/** Paper halo (px, each side) round the glyphs of rows travelling in front. */
export const haloAt = (i: number, f: number) => {
  const r = REORDER[i];
  return r && !r.sink ? 7 * flightAt(i, f) : 0;
};

/** Inner-dot scale: 0.45 at rest (the site's resting dot), 1 while picked up; HEAD stays 1. */
export const dotAt = (i: number, f: number) => {
  if (i === HEAD_INDEX) {
    return 1;
  }
  const r = REORDER[i];
  if (!r) {
    return 0.45;
  }
  const up = f >= r.start ? ramp(f, r.start - 0.5, r.start + 1, EASE.out) : 0;
  const down = ramp(f, r.start + r.dur - 0.5, r.start + r.dur + 3, EASE.site);
  return 0.45 + 0.55 * up * (1 - down);
};

/* ------------------------------------------------------------------------------------------ */
/* Collapse: text strips away, the branch slides to the frame centre while every commit is     */
/* pulled up the trunk into HEAD, landing on the collapse thump (collapse[1]).                 */
/* ------------------------------------------------------------------------------------------ */
const C0 = SIGNATURE.collapse[0];
const C1 = SIGNATURE.collapse[1];

/** Branch translation: HEAD's node travels from its slot to the frame centre. */
export const BRANCH_MOVE: [number, number] = [C0, C0 + 5];
export const branchProgress = (f: number) => ramp(f, BRANCH_MOVE[0], BRANCH_MOVE[1], EASE.snap);
export const branchOffset = (f: number) => {
  const t = branchProgress(f);
  return { x: (CENTER.x - COL.trunkX) * t, y: (CENTER.y - LOG.slot0) * t };
};

/** Gap between HEAD's node centre and the counter window's bottom edge (the trunk stub). */
export const STUB = 60;

/** Rows pulled into HEAD (EASE.in: they gather, then rush in on the thump). */
export const collapseProgress = (f: number) => ramp(f, C0 + 1, C1, EASE.in);

/** Text, separators and toolbar clear at the start of the collapse (a clean fade, no un-typing). */
export const textOut = (f: number) => ramp(f, C0, C0 + 2.5, EASE.linear);

/** Slot (fractional) of row i at frame f, in branch space. */
export const rowSlot = (i: number, f: number) => lerp(sortedSlot(i, f), 0, collapseProgress(f));

/* ------------------------------------------------------------------------------------------ */
/* HEAD counter: HEAD's year label grows into the big odometer above the centre node            */
/* ------------------------------------------------------------------------------------------ */
export const COUNTER = {
  size: 220,
  weight: 600,
  /** Line-box top (digits ink from top + 0.15em to top + 0.85em). */
  top: 697,
  windowTop: 714,
  windowBottom: 900,
  labelBaseline: 703,
} as const;
export const COUNTER_W = counterWidth(COUNTER.size);
export const COUNTER_LEFT = CENTER.x - COUNTER_W / 2;

/** Year label grows into the counter. */
export const MORPH: [number, number] = [C0, C0 + 5];
/** Counter window, carets and HEAD label draw on once it has grown. */
export const COUNTER_FRAME: [number, number] = [C0 + 3, C0 + 7];

/**
 * 2021 → CURRENT_YEAR, linear on exactly the frames the flip clicks were synthesized for. At
 * 5 years over 7 frames every rendered frame of the roll samples a different point of the digit
 * wheel, so with HEAD_ROLL_SHARE = 1 (the whole interval rolls) the odometer visibly rolls.
 */
export const HEAD_ROLL_SHARE = 1;
export const headYear = (f: number) =>
  interpolate(f, [SIGNATURE.yearRoll[0], SIGNATURE.yearRoll[1]], [ARCHIVE[HEAD_INDEX].year, CURRENT_YEAR], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

/** CURRENT_YEAR holds still (SIGNATURE.yearHold), then counter + node implode into the centre point. 1 = full size. */
export const IMPLODE: [number, number] = [SIGNATURE.implode[0], SIGNATURE.implode[1]];
export const implodeScale = (f: number) => 1 - ramp(f, IMPLODE[0], IMPLODE[1], EASE.in);

/** What is left of HEAD: a datum point at the frame centre, the crosshair's origin. */
export const datumOpacity = (f: number) =>
  f < IMPLODE[1] - 0.6 ? 0 : 1 - ramp(f, IMPLODE[1] + 1, IMPLODE[1] + 3, EASE.linear);

/* ------------------------------------------------------------------------------------------ */
/* End card: the JL mark centred on the frame, framed by one thin crosshair                    */
/* ------------------------------------------------------------------------------------------ */
export const LOGO = {
  /** Source viewBox 0 0 389 161. */
  vbW: 389,
  vbH: 161,
  width: 640,
} as const;
export const LOGO_SCALE = LOGO.width / LOGO.vbW;
export const LOGO_H = LOGO.vbH * LOGO_SCALE;
export const LOGO_BOX = {
  x: CENTER.x - LOGO.width / 2,
  y: CENTER.y - LOGO_H / 2,
  w: LOGO.width,
  h: LOGO_H,
} as const;

/**
 * Pen windows for the four outlines (signature order: J hook, J stem + swoosh, outer L, inner L),
 * as fractions of SIGNATURE.logoStroke. They mirror the four strokes of audio/pen-logo.wav
 * (PEN_STROKES in audio/clips/foley.mjs), so each pen lands with its own sound.
 */
export const PEN_FRACTIONS: [number, number][] = [
  [0, 0.63],
  [0.15, 0.73],
  [0.3, 0.92],
  [0.45, 1],
];
const L0 = SIGNATURE.logoStroke[0];
const LT = SIGNATURE.logoStroke[1] - L0;
export const PENS: [number, number][] = PEN_FRACTIONS.map(([a, b]) => [L0 + a * LT, L0 + b * LT]);
/** A pen's ink fades up over its first few % so a stroke never shows as a lone speck. */
export const PEN_FADE = [0.06, 0.035, 0.035, 0.035] as const;

/**
 * Seal: the hatch sweeps across the letterforms on the seal thud (logoFill[0]), then the lines
 * thicken and close up into solid #000 exactly on logoFill[1] (where the seal's ring lands); the
 * outline relaxes to the source's hairline on the same frame.
 */
const F0 = SIGNATURE.logoFill[0];
const F1 = SIGNATURE.logoFill[1];
export const HATCH_SWEEP: [number, number] = [F0 - 1, F0 + 1];
export const HATCH_DRAW = 0.8;
/** Hatch lines close up: thin until F0 + 2, solid from F1. */
export const HATCH_FILL: [number, number] = [F0 + 2, F1];
export const OUTLINE_SETTLE: [number, number] = [F1 - 0.5, F1];

/** Clear gap between the mark's box and the crosshair arms. */
export const CROSS_GAP = 60;
/** Arm heads race from the datum to the frame edges (the frame after the implode shows a "+")… */
export const CROSS_HEAD: [number, number] = [SIGNATURE.crosshairOut[0], SIGNATURE.crosshairOut[1]];
/** …while their inner ends pull back from the datum to the clear box round the mark. */
export const CROSS_TAIL: [number, number] = [IMPLODE[1] + 1, IMPLODE[1] + 6];
/** Corner ticks around the mark snap in with the seal. */
export const TICK_PAD = 30;
export const TICK_SIZE = 22;
export const TICKS_IN: [number, number] = [F0 - 1, F0 + 2];
