/**
 * Beat sheet + sound cue sheet: the single source of truth for timing (30 fps, 360 frames = 12.0 s).
 *
 * Scene-local frames (what `useCurrentFrame()` returns inside a scene's <Sequence>) are listed per
 * scene. Audio cues use ABSOLUTE frames and are derived from the same numbers, so picture and sound
 * stay locked when a beat moves. If you move a beat, move it here.
 */

export const FPS = 30;
export const DURATION = 360;

/** "Collapse to the current year" target. Hard-coded so renders are deterministic. */
export const CURRENT_YEAR = 2026;

export const SCENES = {
  /** 0.0–3.0 s — grid texture, crosshair converges, first ink lines (never resolved). */
  coldOpen: { from: 0, durationInFrames: 90, sheet: "01 · Datum" },
  /** 3.0–6.0 s — commit-tree timeline, nodes pop chronologically, year counter rolls, camera pans down. */
  commitTree: { from: 90, durationInFrames: 90, sheet: "02 · Chrono tree" },
  /** 6.0–9.5 s — quick cuts: blurred line drawings drawing on, never finished. */
  drawingCuts: { from: 180, durationInFrames: 105, sheet: "03 · Elevations" },
  /** 9.5–12.0 s — order toggle gesture, collapse to the current year, JL signature draws itself. */
  signature: { from: 285, durationInFrames: 75, sheet: "04 · Head" },
} as const;

export type SceneKey = keyof typeof SCENES;
export const SCENE_ORDER: SceneKey[] = ["coldOpen", "commitTree", "drawingCuts", "signature"];

/* ------------------------------------------------------------------------------------------ */
/* Scene 1 · Cold open (local frames 0–89)                                                    */
/* ------------------------------------------------------------------------------------------ */
export const COLD_OPEN = {
  /** Sheet corner ticks snap in. */
  cornerTicks: [0, 8],
  /** Background grid lines grow out from the centre (driven globally in <Paper reveal>). */
  gridReveal: [2, 26],
  /** Crosshair halves slide in from the frame edges and converge on the datum. */
  converge: [10, 38],
  /** The frame the crosshair locks (latch click). */
  lock: 38,
  /** Reticle circle + ticks draw around the datum after the lock. */
  reticle: [34, 50],
  /** Coordinate readouts count up and settle on the lock. */
  readout: [14, 38],
  /** Small ink lines start drawing — the drawing must NOT resolve before the cut at 90. */
  ink: [42, 90],
  /** Dimension lines snap in (tick sounds). */
  dimension1: 58,
  dimension2: 72,
} as const;

/* ------------------------------------------------------------------------------------------ */
/* Scene 2 · Commit tree (local frames 0–89)                                                  */
/* ------------------------------------------------------------------------------------------ */
export const COMMIT_TREE = {
  /** Trunk line draws down ahead of the nodes. */
  trunk: [0, 80],
  /** Node i pops exactly when the counter reaches ARCHIVE[i].year. */
  nodeFrames: [8, 24, 40, 56, 72],
  /**
   * Year counter keyframes, piecewise-LINEAR between points (the audio click track is generated
   * from these exact numbers: one click per integer year crossed). 1886 = Benz Patent-Motorwagen.
   */
  counterFrames: [2, 8, 24, 40, 56, 72],
  counterYears: [1886, 1963, 1983, 2007, 2017, 2021],
} as const;

/** Year shown by the counter at a scene-2 local frame (fractional; floor() it for display). */
export const counterYearAt = (localFrame: number): number => {
  const f = COMMIT_TREE.counterFrames;
  const y = COMMIT_TREE.counterYears;
  if (localFrame <= f[0]) return y[0];
  for (let i = 1; i < f.length; i++) {
    if (localFrame <= f[i]) {
      const t = (localFrame - f[i - 1]) / (f[i] - f[i - 1]);
      return y[i - 1] + (y[i] - y[i - 1]) * t;
    }
  }
  return y[y.length - 1];
};

/* ------------------------------------------------------------------------------------------ */
/* Scene 3 · Drawing cuts (local frames 0–104)                                                */
/* ------------------------------------------------------------------------------------------ */
export const DRAWING_CUTS = [
  {
    id: "beetle",
    slug: "volkswagen-beetle-1963",
    from: 0,
    durationInFrames: 27,
    view: "Front elevation",
    drawing: "svg/cars/beetle-front.svg",
    engineCue: "audio/engine-beetle.wav",
  },
  {
    id: "ae86",
    slug: "toyota-sprinter-trueno-ae86",
    from: 27,
    durationInFrames: 26,
    view: "Side elevation",
    drawing: "svg/cars/ae86-side.svg",
    engineCue: "audio/engine-ae86.wav",
  },
  {
    id: "fordgt",
    slug: "ford-gt-2017",
    from: 53,
    durationInFrames: 26,
    view: "X-ray · V6 cutaway",
    drawing: "svg/cars/fordgt-v6-cover.svg",
    /** Revealed inside the X-ray lens. */
    drawingInside: "svg/cars/fordgt-v6-internals.svg",
    engineCue: "audio/engine-fordgt.wav",
  },
  {
    id: "valkyrie",
    slug: "aston-martin-valkyrie-amr-pro",
    from: 79,
    durationInFrames: 26,
    view: "Side elevation",
    drawing: "svg/cars/valkyrie-side.svg",
    engineCue: "audio/engine-valkyrie.wav",
  },
] as const;

/* ------------------------------------------------------------------------------------------ */
/* Scene 4 · Toggle → collapse → signature (local frames 0–74)                                */
/* ------------------------------------------------------------------------------------------ */
export const SIGNATURE = {
  /** Hard cut in at ≤1.15× (nothing cropped), camera pulls back onto the toolbar + compact log. */
  pullBack: [0, 7],
  /** Order chip pressed: "Oldest first" → "Newest first" (UI click). Tap brackets close in from 5. */
  toggle: 9,
  chipSlide: [9, 15],
  /** Rows re-sort to newest-first (one lift per reorder tick: 10 / 11 / 12 / 13, HEAD first). */
  reorder: [10, 18],
  /** Rows collapse into a single node at the centre; they land on 28 (collapse thump). */
  collapse: [19, 28],
  /** Counter rolls 2021 → CURRENT_YEAR, landing on 28 with the collapse. */
  yearRoll: [21, 28],
  /** CURRENT_YEAR holds full-size and static (28–37, 10 frames) … */
  yearHold: [28, 37],
  /** … then the counter + HEAD node implode into the datum point. */
  implode: [37, 40],
  /** Grid, rulers and HUD fade away so the end card holds on white (handled in Backdrop). */
  paperFade: [19, 37],
  /** One thin crosshair bursts from the datum and opens out to frame the mark. */
  crosshairOut: [40, 51],
  /** JL outlines trace themselves (first pen starts once the counter has gone). */
  logoStroke: [41, 52],
  /** Hatch → solid #000 fill (solid from logoFill[1]). */
  logoFill: [50, 54],
  /** Hold the finished solid mark on white (54–74, 21 frames). */
  hold: [54, 75],
} as const;

/* ------------------------------------------------------------------------------------------ */
/* Sound cue sheet (ABSOLUTE frames). Files live in assets/audio (Remotion public dir).       */
/* ------------------------------------------------------------------------------------------ */
export type Cue = {
  id: string;
  /** Path relative to assets/ (use with staticFile()). */
  file: string;
  /** Absolute start frame. */
  from: number;
  /** Optional hard trim (frames). Omit to play the clip to its natural end. */
  durationInFrames?: number;
  /** Base gain 0–1. */
  volume: number;
  /** Linear fade over the last N frames of the trimmed window. */
  fadeOutFrames?: number;
};

/** Engine balance for phone speakers (the Valkyrie's 1.1 kHz limiter scream needs the least gain). */
const ENGINE_VOLUME: Record<(typeof DRAWING_CUTS)[number]["id"], number> = {
  beetle: 0.9,
  ae86: 0.8,
  fordgt: 0.75,
  valkyrie: 0.5,
};

const S1 = SCENES.coldOpen.from;
const S2 = SCENES.commitTree.from;
const S3 = SCENES.drawingCuts.from;
const S4 = SCENES.signature.from;

export const CUES: Cue[] = [
  // Bed: drafting-room air + mechanical hum with an air band (reads on phones); drops out as the
  // paper fades in the signature scene.
  { id: "bed", file: "audio/bed-drafting-room.wav", from: 0, durationInFrames: S4 + SIGNATURE.paperFade[1], volume: 1.0, fadeOutFrames: 16 },

  // Scene 1 — an accent on the corner-bracket snap (frame 1) so the reel opens on a sound.
  { id: "open-hit", file: "audio/cut-shutter.wav", from: S1 + 1, volume: 0.6 },
  { id: "grid-ticks", file: "audio/ruler-ticks.wav", from: S1 + COLD_OPEN.gridReveal[0], volume: 1.0 },
  { id: "crosshair-sweep", file: "audio/crosshair-sweep.wav", from: S1 + COLD_OPEN.converge[0], volume: 1.0 },
  { id: "crosshair-lock", file: "audio/latch-click.wav", from: S1 + COLD_OPEN.lock, volume: 0.8 },
  { id: "pen-scratch-1", file: "audio/pen-scratch-a.wav", from: S1 + COLD_OPEN.ink[0], durationInFrames: COLD_OPEN.ink[1] - COLD_OPEN.ink[0], volume: 0.9, fadeOutFrames: 3 },
  { id: "dim-tick-1", file: "audio/tick-small.wav", from: S1 + COLD_OPEN.dimension1, volume: 0.8 },
  { id: "dim-tick-2", file: "audio/tick-small.wav", from: S1 + COLD_OPEN.dimension2, volume: 0.8 },

  // Scene 2
  { id: "cut-2", file: "audio/cut-shutter.wav", from: S2, volume: 0.7 },
  { id: "trunk-stroke", file: "audio/pen-line.wav", from: S2 + COMMIT_TREE.trunk[0], volume: 0.7 },
  { id: "counter", file: "audio/counter-roll.wav", from: S2 + COMMIT_TREE.counterFrames[0], volume: 0.8 },
  ...COMMIT_TREE.nodeFrames.map((f, i) => ({
    id: `node-${i + 1}`,
    file: `audio/node-${i + 1}.wav`,
    from: S2 + f,
    volume: 0.85,
  })),
  // Short riser through the near-silent type-on before the engine drop (last 12 frames of scene 2).
  { id: "pre-drop", file: "audio/crosshair-sweep.wav", from: S3 - 12, durationInFrames: 12, volume: 0.5, fadeOutFrames: 1 },

  // Scene 3 — a hard cut accent + the engine of the car being drawn, cut with the picture. Engines are
  // rendered to exactly their window with a 5 ms baked fade, so no cue fade (no pre-cut gate).
  ...DRAWING_CUTS.flatMap((cut) => [
    { id: `cut-${cut.id}`, file: "audio/cut-shutter.wav", from: S3 + cut.from, volume: 0.65 },
    {
      id: `engine-${cut.id}`,
      file: cut.engineCue,
      from: S3 + cut.from,
      durationInFrames: cut.durationInFrames,
      volume: ENGINE_VOLUME[cut.id],
      fadeOutFrames: 0,
    },
  ]),
  { id: "pen-scratch-2", file: "audio/pen-scratch-b.wav", from: S3, durationInFrames: SCENES.drawingCuts.durationInFrames, volume: 0.8, fadeOutFrames: 1 },

  // Scene 4
  { id: "cut-4", file: "audio/cut-shutter.wav", from: S4, volume: 0.5 },
  { id: "pullback-air", file: "audio/air-pullback.wav", from: S4 + SIGNATURE.pullBack[0], volume: 0.8 },
  { id: "toggle", file: "audio/ui-toggle.wav", from: S4 + SIGNATURE.toggle, volume: 0.8 },
  { id: "reorder", file: "audio/reorder-ticks.wav", from: S4 + SIGNATURE.reorder[0], volume: 0.8 },
  { id: "collapse", file: "audio/collapse-sweep.wav", from: S4 + SIGNATURE.collapse[0], volume: 0.45 },
  { id: "year-flip", file: "audio/counter-flip.wav", from: S4 + SIGNATURE.yearRoll[0], volume: 0.8 },
  // The first pen's ink shows ~2 frames after logoStroke[0] (EASE.snap lift): the scratch starts with it.
  { id: "logo-pen", file: "audio/pen-logo.wav", from: S4 + SIGNATURE.logoStroke[0] + 2, volume: 0.75 },
  // Thud on the hatch sweep (logoFill[0]); the clip's ring is offset to the solid fill (logoFill[1]).
  { id: "seal", file: "audio/seal.wav", from: S4 + SIGNATURE.logoFill[0], volume: 0.65 },
];
