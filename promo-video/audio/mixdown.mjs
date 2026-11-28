#!/usr/bin/env node
/**
 * Offline reproduction of the Remotion soundtrack mix.   node audio/mixdown.mjs [--linear] [--stems]
 *
 * Reads the live cue sheet (src/timeline.ts → CUES), places every clip at its absolute frame with its
 * trim window (durationInFrames, else until frame DURATION) and volume, and sums them into
 * out/audio/mixdown.wav (stereo, 48 kHz, exactly DURATION/FPS seconds) — what Remotion renders:
 *  - @remotion/media's <Audio> extracts 1/fps of audio per video frame and multiplies it by the
 *    volume evaluated for that frame, so a `fadeOutFrames` ramp is a per-frame staircase (default
 *    here). `--linear` applies the idealised per-sample linear fade instead.
 *  - Mono clips are copied to both channels at full level; the renderer sums assets (amix normalize=0).
 *
 * Prints per-cue and overall peak/RMS, true peak, BS.1770 loudness, per-scene levels, and how far the
 * engines sit above everything else in scene 3. Exits with code 1 if the mix peaks above −1 dBFS.
 *
 * --compare=<wav>: diff the offline mix against a real Remotion render of the soundtrack, e.g.
 *   npx remotion render RacingLinesPromo out/audio/remotion-full.wav --codec=wav --config=audio/remotion.audio.config.mjs
 */
import path from "node:path";
import fs from "node:fs";
import { readWav, writeWav } from "./lib/wav.mjs";
import { ASSETS_DIR, PROJECT_ROOT, loadTimeline } from "./lib/timeline.mjs";
import { db, fmtDb, loudness, truePeakDb } from "./lib/analysis.mjs";

const SR = 48000;
const args = new Set(process.argv.slice(2));
const LINEAR = args.has("--linear");
const COMPARE = [...args].find((a) => a.startsWith("--compare="))?.slice("--compare=".length);
const STEMS = args.has("--stems");

const tl = await loadTimeline();
const { CUES, DURATION, FPS, SCENES, SCENE_ORDER } = tl;
const SPF = SR / FPS; // samples per frame (1600)
const total = DURATION * SPF;
const mix = [new Float64Array(total), new Float64Array(total)];
const engineStem = [new Float64Array(total), new Float64Array(total)];
const otherStem = [new Float64Array(total), new Float64Array(total)];

/** Volume of a cue at sample s of its window (Remotion semantics: interpolate + clamp). */
const volumeAt = (cue, windowFrames, s) => {
  const fade = cue.fadeOutFrames ?? 0;
  if (fade <= 0) return cue.volume;
  const f = LINEAR ? s / SPF : Math.floor(s / SPF);
  const x = (f - (windowFrames - fade)) / fade;
  return cue.volume * Math.min(1, Math.max(0, 1 - x));
};

const absPeak = (arr) => {
  let p = 0;
  for (let i = 0; i < arr.length; i++) {
    const a = Math.abs(arr[i]);
    if (a > p) p = a;
  }
  return p;
};

const rows = [];
const spans = [];
const cache = new Map();
for (const cue of CUES) {
  const file = path.join(ASSETS_DIR, cue.file);
  if (!cache.has(file)) cache.set(file, readWav(file));
  const { sampleRate, channels } = cache.get(file);
  if (sampleRate !== SR) throw new Error(`${cue.file}: ${sampleRate} Hz (expected ${SR})`);
  const windowFrames = cue.durationInFrames ?? DURATION - cue.from;
  const start = cue.from * SPF;
  const len = Math.min(channels[0].length, windowFrames * SPF, total - start);
  const L = channels[0];
  const R = channels[1] ?? channels[0];
  const isEngine = cue.id.startsWith("engine-");
  const stem = isEngine ? engineStem : otherStem;
  let pk = 0;
  let sq = 0;
  // padded to ≥ 400 ms so short clicks still get a momentary-loudness block
  const soloLen = Math.max(len, Math.round(0.4 * SR));
  const solo = [new Float64Array(soloLen), new Float64Array(soloLen)];
  for (let s = 0; s < len; s++) {
    const v = volumeAt(cue, windowFrames, s);
    const l = L[s] * v;
    const r = R[s] * v;
    const k = start + s;
    mix[0][k] += l;
    mix[1][k] += r;
    stem[0][k] += l;
    stem[1][k] += r;
    solo[0][s] = l;
    solo[1][s] = r;
    pk = Math.max(pk, Math.abs(l), Math.abs(r));
    sq += (l * l + r * r) / 2;
  }
  const lu = loudness(solo, SR);
  const phone = loudness(solo, SR, { phone: true });
  spans.push({ id: cue.id, a: start, b: start + len });
  rows.push({
    cue: cue.id,
    file: path.basename(cue.file),
    from: `${cue.from} (${(cue.from / FPS).toFixed(2)} s)`,
    window: cue.durationInFrames ? `${windowFrames}f${cue.fadeOutFrames ? ` −${cue.fadeOutFrames}` : ""}` : "natural",
    plays: `${(len / SR).toFixed(3)} s`,
    vol: cue.volume,
    peak: fmtDb(db(pk)),
    rms: fmtDb(db(Math.sqrt(sq / Math.max(1, len)))),
    "LUFS(M max)": fmtDb(lu.momentaryMax),
    "phone LUFS": fmtDb(phone.momentaryMax),
  });
}

console.log(`Cue sheet: ${CUES.length} cues → ${DURATION} frames @ ${FPS} fps (${(DURATION / FPS).toFixed(3)} s), fades: ${LINEAR ? "linear per sample" : "per-frame staircase (as @remotion/media renders)"}`);
console.table(rows);

const peakL = absPeak(mix[0]);
const peakR = absPeak(mix[1]);
{
  // where is the loudest sample, and who is playing there?
  let at = 0;
  for (let i = 0; i < total; i++) if (Math.max(Math.abs(mix[0][i]), Math.abs(mix[1][i])) > Math.max(Math.abs(mix[0][at]), Math.abs(mix[1][at]))) at = i;
  const who = spans.filter((sp) => at >= sp.a && at < sp.b).map((sp) => sp.id);
  console.log(`Peak sample at ${(at / SR).toFixed(4)} s (frame ${Math.floor(at / SPF)}): ${who.join(" + ")}`);
}
const samplePeak = db(Math.max(peakL, peakR));
const tpk = Math.max(truePeakDb(mix[0]), truePeakDb(mix[1]));
const rmsAll = Math.sqrt(mix[0].reduce((s, v) => s + v * v, 0) / total / 2 + mix[1].reduce((s, v) => s + v * v, 0) / total / 2);
const lu = loudness(mix, SR);
console.log(
  `MIX  peak ${fmtDb(samplePeak, 2)} dBFS (L ${fmtDb(db(peakL), 2)} / R ${fmtDb(db(peakR), 2)})  true peak ${fmtDb(tpk, 2)} dBTP  ` +
    `RMS ${fmtDb(db(rmsAll))} dBFS  integrated ${fmtDb(lu.integrated)} LUFS  max momentary ${fmtDb(lu.momentaryMax)} LUFS  max short-term ${fmtDb(lu.shortTermMax)} LUFS`,
);

// Per scene: peak and loudness.
const sceneRows = [];
for (const key of SCENE_ORDER) {
  const { from, durationInFrames } = SCENES[key];
  const a = from * SPF;
  const b = (from + durationInFrames) * SPF;
  const seg = mix.map((ch) => ch.slice(a, b));
  const pk = Math.max(...seg.map(absPeak));
  const l = loudness(seg, SR);
  const lp = loudness(seg, SR, { phone: true });
  sceneRows.push({ scene: key, frames: `${from}–${from + durationInFrames - 1}`, peak: fmtDb(db(pk)), "LUFS(int)": fmtDb(l.integrated), "LUFS(M max)": fmtDb(l.momentaryMax), "phone LUFS(int)": fmtDb(lp.integrated) });
}
console.table(sceneRows);

// Scene 3: engines vs everything else (momentary loudness, 400 ms windows inside the scene).
{
  const { from, durationInFrames } = SCENES.drawingCuts;
  const a = from * SPF;
  const b = (from + durationInFrames) * SPF;
  const le = loudness(engineStem.map((ch) => ch.slice(a, b)), SR);
  const lo = loudness(otherStem.map((ch) => ch.slice(a, b)), SR);
  const diffs = le.momentary.map((m, i) => m.lufs - lo.momentary[i].lufs).filter(Number.isFinite);
  const minDiff = Math.min(...diffs);
  console.log(
    `SCENE 3  engines ${fmtDb(le.integrated)} LUFS vs everything else ${fmtDb(lo.integrated)} LUFS → engines dominate by ${fmtDb(le.integrated - lo.integrated)} LU (min over 400 ms windows: ${fmtDb(minDiff)} LU)`,
  );
}

const outDir = path.join(PROJECT_ROOT, "out", "audio");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "mixdown.wav");
writeWav(outFile, mix, SR);
if (STEMS) {
  writeWav(path.join(outDir, "stem-engines.wav"), engineStem, SR);
  writeWav(path.join(outDir, "stem-other.wav"), otherStem, SR);
}
console.log(`→ ${path.relative(process.cwd(), outFile)} (${(total / SR).toFixed(3)} s, stereo)`);
if (samplePeak > -1) {
  console.error(`FAIL: mix peaks at ${samplePeak.toFixed(2)} dBFS (limit −1 dBFS)`);
  process.exit(1);
}
console.log(`OK: mix peak ${samplePeak.toFixed(2)} dBFS ≤ −1 dBFS`);

if (COMPARE) {
  const ref = readWav(COMPARE);
  const R = [ref.channels[0], ref.channels[1] ?? ref.channels[0]];
  const n = Math.min(total, R[0].length);
  // best lag (±40 ms) by cross-correlation of the channel sums
  const sumA = (k) => mix[0][k] + mix[1][k];
  const sumB = (k) => R[0][k] + R[1][k];
  let bestLag = 0;
  let best = -Infinity;
  for (let lag = -1920; lag <= 1920; lag += 1) {
    let c = 0;
    for (let k = 4000; k < n - 4000; k += 7) c += sumA(k) * sumB(k + lag);
    if (c > best) {
      best = c;
      bestLag = lag;
    }
  }
  let num = 0;
  let den = 0;
  for (let ch = 0; ch < 2; ch++) {
    for (let k = 0; k < n; k++) {
      const j = k + bestLag;
      if (j < 0 || j >= R[ch].length) continue;
      num += mix[ch][k] * R[ch][j];
      den += mix[ch][k] * mix[ch][k];
    }
  }
  const gain = num / den;
  let resSq = 0;
  let sigSq = 0;
  let maxRes = 0;
  let maxAt = 0;
  const perFrame = new Float64Array(DURATION);
  for (let ch = 0; ch < 2; ch++) {
    for (let k = 0; k < n; k++) {
      const j = k + bestLag;
      const r = j >= 0 && j < R[ch].length ? R[ch][j] : 0;
      const d = r - mix[ch][k];
      resSq += d * d;
      sigSq += mix[ch][k] * mix[ch][k];
      perFrame[Math.floor(k / SPF)] = Math.max(perFrame[Math.floor(k / SPF)], Math.abs(d));
      if (Math.abs(d) > maxRes) {
        maxRes = Math.abs(d);
        maxAt = k;
      }
    }
  }
  const worst = [...perFrame.keys()].sort((a, b) => perFrame[b] - perFrame[a]).slice(0, 6);
  console.log(
    `COMPARE vs ${path.basename(COMPARE)}: lag ${bestLag} samples, LS gain ${gain.toFixed(5)} (${fmtDb(db(gain), 3)} dB), ` +
      `residual ${fmtDb(10 * Math.log10(resSq / sigSq), 1)} dB re mix, max |diff| ${fmtDb(db(maxRes), 1)} dBFS at ${(maxAt / SR).toFixed(4)} s (frame ${Math.floor(maxAt / SPF)})`,
  );
  console.log(`  worst frames (max |diff| dBFS): ${worst.map((w) => `${w}:${fmtDb(db(perFrame[w]), 0)}`).join("  ")}`);
}
