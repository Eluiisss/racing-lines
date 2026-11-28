/**
 * The clip registry: every WAV the cue sheet needs, its generator and its finishing settings.
 * Shared by synth.mjs (renders) and analyze.mjs (measures).
 */
import * as F from "./foley.mjs";
import * as E from "./engines.mjs";

export const FPS = 30;

/**
 * Engine cue windows (frames) — mirrors src/timeline.ts DRAWING_CUTS[].durationInFrames. Each engine
 * clip is rendered to EXACTLY its window and bakes a 5 ms raised-cosine fade ending on its last
 * sample; the cues use fadeOutFrames = 0 (no per-frame staircase), so the engine runs right up to
 * the picture cut and the cut-shutter on the next frame masks the stop.
 */
export const ENGINE_WINDOW = { beetle: 27, ae86: 26, fordgt: 26, valkyrie: 26 };
export const ENGINE_FADE_FRAMES = 0;
const ENGINE_END_FADE = 0.005;
const engineLength = (id) => ENGINE_WINDOW[id] / FPS;

/**
 * name        → assets/audio/<name>.wav
 * peakDb      → in-file sample peak after normalisation (mix balance is set with the cue volumes)
 * hp          → DC/subsonic high-pass corner (Hz)
 * fadeIn/Out  → anti-click edge fades (ms)
 * endFade     → bake a raised-cosine fade (seconds) ending exactly at the clip end
 */
export const CLIPS = [
  // Scene 1 · Datum
  { name: "bed-drafting-room", render: F.bedDraftingRoom, peakDb: -24, hp: 20, fadeIn: 5, fadeOut: 5 },
  { name: "ruler-ticks", render: F.rulerTicks, peakDb: -3.5, hp: 40 },
  { name: "crosshair-sweep", render: F.crosshairSweep, peakDb: -7.2, hp: 60 },
  { name: "latch-click", render: F.latchClick, peakDb: -1.5, hp: 30, fadeIn: 2 },
  { name: "pen-scratch-a", render: F.penScratchA, peakDb: -5, hp: 200 },
  { name: "tick-small", render: F.tickSmall, peakDb: -3, hp: 60, fadeIn: 2 },
  // Scene 2 · Chrono tree
  { name: "cut-shutter", render: F.cutShutter, peakDb: -1.5, hp: 25, fadeIn: 2 },
  { name: "pen-line", render: F.penLine, peakDb: -7.5, hp: 150 },
  { name: "counter-roll", render: F.counterRoll, peakDb: -3.5, hp: 60, fadeIn: 2 },
  ...[0, 1, 2, 3, 4].map((i) => ({ name: `node-${i + 1}`, render: F.nodePop(i), peakDb: -4.5, hp: 40, fadeIn: 2 })),
  // Scene 3 · Elevations
  { name: "engine-beetle", render: (rng) => E.engineBeetle(rng, { length: engineLength("beetle") }), peakDb: -1.5, hp: 18, fadeIn: 12, endFade: ENGINE_END_FADE },
  { name: "engine-ae86", render: (rng) => E.engineAE86(rng, { length: engineLength("ae86") }), peakDb: -2.5, hp: 18, fadeIn: 12, endFade: ENGINE_END_FADE },
  { name: "engine-fordgt", render: (rng) => E.engineFordGT(rng, { length: engineLength("fordgt") }), peakDb: -3, hp: 18, fadeIn: 12, endFade: ENGINE_END_FADE },
  { name: "engine-valkyrie", render: (rng) => E.engineValkyrie(rng, { length: engineLength("valkyrie") }), peakDb: -4.2, hp: 18, fadeIn: 12, endFade: ENGINE_END_FADE },
  { name: "pen-scratch-b", render: F.penScratchB, peakDb: -4.5, hp: 200 },
  // Scene 4 · Head
  { name: "air-pullback", render: F.airPullback, peakDb: -3, hp: 30 },
  { name: "ui-toggle", render: F.uiToggle, peakDb: -1.5, hp: 60, fadeIn: 2 },
  { name: "reorder-ticks", render: F.reorderTicks, peakDb: -5, hp: 80, fadeIn: 2 },
  { name: "collapse-sweep", render: F.collapseSweep, peakDb: -3.5, hp: 22 },
  { name: "counter-flip", render: F.counterFlip, peakDb: -1, hp: 60 },
  { name: "pen-logo", render: F.penLogo, peakDb: -5.5, hp: 80 },
  { name: "seal", render: F.seal, peakDb: -1.5, hp: 20, fadeIn: 2 },
];

