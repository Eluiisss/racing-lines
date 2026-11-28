#!/usr/bin/env node
/**
 * Greyscale log-frequency spectrogram PNG — look at the sound when you can't listen to it.
 *   node audio/spectrogram.mjs <in.wav> <out.png> [--from=s] [--to=s] [--pps=px-per-second] [--range=dB]
 * Grid lines: 100 Hz / 1 kHz / 10 kHz (dashed: 50, 200, 500, 2k, 5k) and every 0.1 s (1 s bold).
 * Uses the project's pngjs devDependency (same as scripts/palette-audit.mjs).
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { readWav } from "./lib/wav.mjs";
import { fft } from "./lib/analysis.mjs";

const require = createRequire(import.meta.url);
const { PNG } = require("pngjs");

const [inFile, outFile, ...rest] = process.argv.slice(2);
if (!inFile || !outFile) {
  console.error("usage: node audio/spectrogram.mjs <in.wav> <out.png> [--from=s] [--to=s] [--pps=400] [--range=80]");
  process.exit(1);
}
const opt = Object.fromEntries(rest.map((a) => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, Number(v)]));
const { sampleRate: sr, channels } = readWav(inFile);
const x = new Float64Array(channels[0].length);
for (const ch of channels) for (let i = 0; i < x.length; i++) x[i] += ch[i] / channels.length;

const from = opt.from ?? 0;
const to = Math.min(opt.to ?? x.length / sr, x.length / sr);
const pps = opt.pps ?? 400;
const range = opt.range ?? 80;
const W = Math.max(50, Math.round((to - from) * pps));
const H = 360;
const FMIN = 20;
const FMAX = 20000;
const N = 4096;
const win = 2048;
const hann = Float64Array.from({ length: win }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (win - 1)));
const yToF = (y) => FMIN * Math.pow(FMAX / FMIN, 1 - y / (H - 1));

const cols = [];
let gmax = 1e-12;
for (let c = 0; c < W; c++) {
  const t = from + (c / W) * (to - from);
  const center = Math.round(t * sr);
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let i = 0; i < win; i++) {
    const k = center - win / 2 + i;
    re[i] = (k >= 0 && k < x.length ? x[k] : 0) * hann[i];
  }
  fft(re, im);
  const col = new Float64Array(H);
  for (let y = 0; y < H; y++) {
    // average the bins covered by this pixel row (log axis)
    const f0 = yToF(y + 0.5);
    const f1 = yToF(y - 0.5);
    const b0 = Math.max(1, Math.floor((f0 / sr) * N));
    const b1 = Math.max(b0, Math.min(N / 2, Math.ceil((f1 / sr) * N)));
    let p = 0;
    for (let b = b0; b <= b1; b++) p = Math.max(p, re[b] * re[b] + im[b] * im[b]);
    col[y] = p;
    if (p > gmax) gmax = p;
  }
  cols.push(col);
}
const png = new PNG({ width: W, height: H });
const set = (px, py, v) => {
  const o = (py * W + px) * 4;
  png.data[o] = png.data[o + 1] = png.data[o + 2] = v;
  png.data[o + 3] = 255;
};
for (let c = 0; c < W; c++) {
  for (let y = 0; y < H; y++) {
    const dbv = 10 * Math.log10(cols[c][y] / gmax + 1e-20);
    const v = Math.max(0, Math.min(1, 1 + dbv / range));
    set(c, y, Math.round(255 * (1 - v))); // white paper, dark ink = energy
  }
}
const fy = (f) => Math.round((H - 1) * (1 - Math.log(f / FMIN) / Math.log(FMAX / FMIN)));
for (const [f, dashed] of [[50, 1], [100, 0], [200, 1], [500, 1], [1000, 0], [2000, 1], [5000, 1], [10000, 0]]) {
  const y = fy(f);
  for (let c = 0; c < W; c++) if (!dashed || c % 6 < 2) set(c, y, dashed ? 170 : 120);
}
for (let k = Math.ceil(from * 10); k <= to * 10; k++) {
  const c = Math.round(((k / 10 - from) / (to - from)) * W);
  if (c < 0 || c >= W) continue;
  const bold = k % 10 === 0;
  for (let y = 0; y < H; y++) if (bold || y % 6 < 2) set(c, y, bold ? 90 : 170);
}
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, PNG.sync.write(png));
console.log(`${outFile}  ${W}×${H}  ${from.toFixed(2)}–${to.toFixed(2)} s  log 20 Hz–20 kHz  ${range} dB`);
