#!/usr/bin/env node
/**
 * Racing Lines — procedural sound design.   npm run audio   (= node audio/synth.mjs [name-filter…])
 *
 * Renders every clip named in the cue sheet (src/timeline.ts → CUES) to assets/audio/<name>.wav:
 * 48 kHz, 16-bit PCM, mono unless width clearly helps (bed, crosshair slide, pull-back, seal tail).
 * Oscillators + noise only — no samples, no downloads, no dependencies. Deterministic: every clip
 * owns a PRNG seeded from its name, so re-running reproduces byte-identical files.
 *
 * Finishing chain per clip: DC/subsonic high-pass + mean removal → peak normalisation (headroom) →
 * 2–5 ms raised-cosine fade-in/out. Levels here set the balance together with the cue volumes;
 * check the sum with `node audio/mixdown.mjs`, and the clips with `node audio/analyze.mjs`.
 */
import path from "node:path";
import fs from "node:fs";
import { Rng } from "./lib/rng.mjs";
import { SR, fadeEdges, fadeOutAt, gainToDb, normalizePeak, peak, removeDC, rms } from "./lib/dsp.mjs";
import { writeWav } from "./lib/wav.mjs";
import { ASSETS_DIR, loadTimeline } from "./lib/timeline.mjs";
import * as F from "./clips/foley.mjs";
import { CLIPS, ENGINE_FADE_FRAMES, ENGINE_WINDOW } from "./clips/index.mjs";

const finish = (channels, clip) => {
  for (const ch of channels) removeDC(ch, clip.hp ?? 18);
  if (clip.endFade) for (const ch of channels) fadeOutAt(ch, ch.length / SR, clip.endFade);
  normalizePeak(channels, clip.peakDb);
  for (const ch of channels) fadeEdges(ch, clip.fadeIn ?? 3, clip.fadeOut ?? 4);
  return channels;
};

/* ------------------------------------------------------------------------------------------ */
/* Consistency with the live cue sheet                                                          */
/* ------------------------------------------------------------------------------------------ */

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const checkTimeline = async () => {
  let tl;
  try {
    tl = await loadTimeline();
  } catch (err) {
    return [`could not load src/timeline.ts (${err.message}); skipped cue-sheet checks`];
  }
  const warn = [];
  const names = new Set(CLIPS.map((c) => c.name));
  for (const cue of tl.CUES) {
    const name = path.basename(cue.file, ".wav");
    if (!names.has(name)) warn.push(`cue "${cue.id}" uses ${cue.file}, which no generator renders`);
  }
  const ct = tl.COMMIT_TREE;
  if (!same(ct.counterFrames, F.COUNTER_FRAMES) || !same(ct.counterYears, F.COUNTER_YEARS)) {
    warn.push("COMMIT_TREE.counterFrames/counterYears changed — update COUNTER_FRAMES/COUNTER_YEARS in clips/foley.mjs");
  }
  const sig = tl.SIGNATURE;
  if (!same(sig.yearRoll, F.YEAR_ROLL)) warn.push("SIGNATURE.yearRoll changed — update YEAR_ROLL (FLIP_TIMES) in clips/foley.mjs");
  if (!same(sig.collapse, F.COLLAPSE)) warn.push("SIGNATURE.collapse changed — update COLLAPSE (COLLAPSE_LAND) in clips/foley.mjs");
  if (!same(sig.logoStroke, F.LOGO_STROKE)) warn.push("SIGNATURE.logoStroke changed — update LOGO_STROKE (LOGO_TRACE) in clips/foley.mjs");
  if (!same(sig.logoFill, F.LOGO_FILL) || tl.SCENES.signature.durationInFrames !== 75) {
    warn.push("seal window changed (SIGNATURE.logoFill / signature length) — update LOGO_FILL (SEAL_WINDOW/SEAL_SOLID) in clips/foley.mjs");
  }
  if (!same(tl.COLD_OPEN.ink, [42, 90]) || tl.COLD_OPEN.dimension1 !== 58 || tl.COLD_OPEN.dimension2 !== 72) {
    warn.push("COLD_OPEN.ink / dimension ticks changed — update INK_WINDOW/DIM_TICKS in clips/foley.mjs");
  }
  if (!same(tl.DRAWING_CUTS.map((c) => c.from), F.CUT_FRAMES) || tl.SCENES.drawingCuts.durationInFrames !== F.SCENE3_FRAMES) {
    warn.push("DRAWING_CUTS timing changed — update CUT_FRAMES/SCENE3_FRAMES in clips/foley.mjs");
  }
  for (const cut of tl.DRAWING_CUTS) {
    const cue = tl.CUES.find((c) => c.id === `engine-${cut.id}`);
    if (ENGINE_WINDOW[cut.id] !== cut.durationInFrames || (cue && (cue.fadeOutFrames ?? 0) !== ENGINE_FADE_FRAMES)) {
      warn.push(`engine-${cut.id}: window is now ${cut.durationInFrames} frames — update ENGINE_WINDOW in audio/clips/index.mjs`);
    }
  }
  return warn;
};

/* ------------------------------------------------------------------------------------------ */

const main = async () => {
  const filters = process.argv.slice(2);
  const outDir = path.join(ASSETS_DIR, "audio");
  fs.mkdirSync(outDir, { recursive: true });
  const todo = filters.length ? CLIPS.filter((c) => filters.some((f) => c.name.includes(f))) : CLIPS;
  const rows = [];
  const t0 = Date.now();
  for (const clip of todo) {
    const started = Date.now();
    const rng = new Rng(`racing-lines/${clip.name}`);
    const channels = finish(clip.render(rng), clip);
    const file = path.join(outDir, `${clip.name}.wav`);
    const { bytes, clipped } = writeWav(file, channels, SR);
    const pk = Math.max(...channels.map(peak));
    const r = Math.sqrt(channels.reduce((s, ch) => s + rms(ch) ** 2, 0) / channels.length);
    rows.push({
      clip: clip.name,
      ch: channels.length,
      dur: `${(channels[0].length / SR).toFixed(3)} s`,
      peak: `${gainToDb(pk).toFixed(1)} dBFS`,
      rms: `${gainToDb(r).toFixed(1)} dBFS`,
      kB: (bytes / 1024).toFixed(0),
      ms: Date.now() - started,
      ...(clipped ? { clipped } : {}),
    });
  }
  console.table(rows);
  console.log(`${rows.length} clip(s) → ${path.relative(process.cwd(), outDir)} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const w of await checkTimeline()) console.warn(`WARN ${w}`);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
