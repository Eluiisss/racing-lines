#!/usr/bin/env node
/**
 * Verify the sound design without ears.   node audio/analyze.mjs [name-filter…]
 *
 * For every clip in assets/audio: duration, channels, sample peak, RMS, DC offset and edge samples
 * (fades), the spectral centroid over time, the dominant frequency in a few windows, transient
 * timing/length for clicks, plus clip-specific probes (engine fundamentals via YIN, the GT turbo
 * whistle band, the Beetle's firing-band energy, node pitches, collapse thump timing, seal decay).
 */
import path from "node:path";
import fs from "node:fs";
import { readWav } from "./lib/wav.mjs";
import { ASSETS_DIR } from "./lib/timeline.mjs";
import { CLIPS } from "./clips/index.mjs";
import { COLLAPSE_LAND } from "./clips/foley.mjs";
import { bandShare, centroid, db, dominantPeak, envelope, fmtDb, spectrum, transients, yin } from "./lib/analysis.mjs";
import { highpass, lowpass } from "./lib/dsp.mjs";

const SR = 48000;
const fmtHz = (f) => (f >= 1000 ? `${(f / 1000).toFixed(2)}k` : f.toFixed(f < 100 ? 1 : 0));
const ms = (s) => `${(s * 1000).toFixed(0)}`;

const mono = (channels) => {
  if (channels.length === 1) return channels[0];
  const out = new Float64Array(channels[0].length);
  for (const ch of channels) for (let i = 0; i < out.length; i++) out[i] += ch[i] / channels.length;
  return out;
};

const activeSpan = (x, rangeDb = 40) => {
  const env = envelope(x, SR, 5);
  let p = 0;
  for (const v of env) p = Math.max(p, v);
  const floor = p * Math.pow(10, -rangeDb / 20);
  let a = 0;
  while (a < env.length && env[a] < floor) a++;
  let b = env.length - 1;
  while (b > a && env[b] < floor) b--;
  return [a / SR, b / SR];
};

const specAt = (x, t, win = 2048, fftSize = 8192) => spectrum(x, Math.round(t * SR) - win / 2, win, fftSize, SR);

/** F0 track via YIN at the given times (window centred on t). */
const f0Track = (x, times, { fmin, fmax, win = 2048 }) =>
  times.map((t) => {
    const start = Math.max(0, Math.round(t * SR) - win / 2);
    const r = yin(x, start, win, SR, fmin, fmax);
    return r ? `${ms(t)}ms:${fmtHz(r.f0)}${r.aperiodicity > 0.35 ? "?" : ""}` : `${ms(t)}ms:–`;
  });

const PROBES = {
  "engine-beetle": (x) => {
    const firing = f0Track(x, [0.3, 0.38, 0.45, 0.56, 0.6, 0.64, 0.7, 0.78, 0.84], { fmin: 22, fmax: 160, win: 3072 });
    const crankF = f0Track(x, [0.08, 0.14, 0.19], { fmin: 6, fmax: 30, win: 6144 });
    const whine = [0.08, 0.16].map((t) => `${ms(t)}ms:${fmtHz(dominantPeak(specAt(x, t, 4096, 16384), 150, 600).freq)}`);
    const share = [
      ["idle", 0.45],
      ["blip", 0.61],
    ].map(([k, t]) => `${k} ${(100 * bandShare(specAt(x, t, 4096, 16384), 20, 120)).toFixed(0)}%`);
    const low = [0.4, 0.46, 0.6, 0.63, 0.78].map((t) => `${ms(t)}ms:${fmtHz(dominantPeak(specAt(x, t, 4096, 32768), 20, 160).freq)}`);
    return [
      `firing F0 (YIN 22–160 Hz): ${firing.join("  ")}`,
      `strongest peak 20–160 Hz: ${low.join("  ")}`,
      `cranking pulse rate (YIN 6–30 Hz): ${crankF.join("  ")}   starter whine peak 150–600 Hz: ${whine.join("  ")}`,
      `power share 20–120 Hz (firing band): ${share.join(", ")}`,
    ];
  },
  "engine-ae86": (x) => [
    `firing F0 (YIN 50–400 Hz): ${f0Track(x, [0.15, 0.22, 0.3, 0.38, 0.46, 0.52, 0.55, 0.62, 0.7, 0.78], { fmin: 50, fmax: 400, win: 2048 }).join("  ")}`,
    `induction band 1–3 kHz share: ${[0.25, 0.5, 0.7].map((t) => `${ms(t)}ms ${(100 * bandShare(specAt(x, t, 2048, 8192), 1000, 3000)).toFixed(0)}%`).join(", ")}`,
  ],
  "engine-fordgt": (x) => {
    const hpx = highpass(Float64Array.from(x), 2600, 4);
    const whistle = [0.15, 0.25, 0.35, 0.45, 0.52, 0.6, 0.7, 0.78].map((t) => {
      const s = specAt(hpx, t, 2048, 16384);
      const pk = dominantPeak(s, 2700, 9500);
      const full = dominantPeak(specAt(x, t, 2048, 16384), 20, 20000);
      return `${ms(t)}ms:${fmtHz(pk.freq)}(${(db(pk.mag) - db(full.mag)).toFixed(0)}dB)`;
    });
    return [
      `firing F0 (YIN 40–400 Hz): ${f0Track(x, [0.03, 0.1, 0.2, 0.3, 0.4, 0.5, 0.54, 0.62, 0.72], { fmin: 40, fmax: 400, win: 2048 }).join("  ")}`,
      `turbo whistle peak 2.7–9.5 kHz (re strongest peak): ${whistle.join("  ")}`,
      `blow-off share >2 kHz: ${[0.45, 0.6, 0.66].map((t) => `${ms(t)}ms ${(100 * bandShare(specAt(x, t, 2048, 8192), 2000, 20000)).toFixed(0)}%`).join(", ")}`,
    ];
  },
  "engine-valkyrie": (x) => [
    `firing F0 (YIN 300–1500 Hz): ${f0Track(x, [0.02, 0.06, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.7, 0.78], { fmin: 300, fmax: 1500, win: 1024 }).join("  ")}`,
    `limiter flutter: ${(() => {
      // 1 kHz-rate RMS envelope over the limiter section, then its periodicity and depth
      const hop = 48;
      const env = [];
      for (let i = Math.round(0.4 * SR); i + hop * 5 < Math.round(0.76 * SR); i += hop) {
        let s = 0;
        for (let k = 0; k < hop * 5; k++) s += x[i + k] * x[i + k];
        env.push(Math.sqrt(s / (hop * 5)));
      }
      const e = Float64Array.from(env);
      const r = yin(e, 0, Math.floor(e.length * 0.55), SR / hop, 8, 30, 0.35);
      const sorted = [...e].sort((p, q) => p - q);
      const depth = db(sorted[Math.floor(sorted.length * 0.95)]) - db(sorted[Math.floor(sorted.length * 0.05)]);
      return `${r ? r.f0.toFixed(1) : "–"} Hz, depth ${depth.toFixed(1)} dB (5–95% of the 5 ms RMS envelope)`;
    })()}`,
  ],
  "collapse-sweep": (x) => {
    // onset of the thump = first sample of the sub band (raw signal, no filter delay) after the whoosh ends
    const low = lowpass(Float64Array.from(x), 120, 4);
    const env = envelope(low, SR, 2);
    let m = 0;
    for (let i = 0; i < env.length; i++) if (env[i] > env[m]) m = i;
    const L = COLLAPSE_LAND;
    let onset = Math.round((L - 0.1) * SR);
    const raw = envelope(x, SR, 0.5);
    let rawMax = 0;
    for (let i = Math.round((L - 0.02) * SR); i < Math.round((L + 0.05) * SR); i++) rawMax = Math.max(rawMax, raw[i]);
    while (onset < raw.length && !(raw[onset] > 0.5 * rawMax && onset > (L - 0.01) * SR)) onset++;
    const sweep = [0.125, 0.375, 0.625, 0.825, 0.95].map((q) => `${ms(q * L)}ms:${fmtHz(dominantPeak(specAt(x, q * L, 1024, 8192), 150, 6000).freq)}`);
    return [
      `thump onset at ${(onset / SR).toFixed(4)} s (target ${L.toFixed(3)}), sub-band (<120 Hz) envelope peak at ${(m / SR).toFixed(3)} s`,
      `sweep band peak: ${sweep.join("  ")}`,
    ];
  },
  seal: (x) => {
    const lvl = (a, b) => {
      let p = 0;
      for (let i = Math.round(a * SR); i < Math.min(x.length, Math.round(b * SR)); i++) p = Math.max(p, Math.abs(x[i]));
      return db(p);
    };
    const ting = dominantPeak(specAt(x, 0.08, 4096, 16384), 1500, 9000).freq;
    const thud = dominantPeak(specAt(x, 0.03, 4096, 32768), 30, 150).freq;
    return [`thud ${fmtHz(thud)} Hz, ting ${fmtHz(ting)} Hz; peak in 0.50–0.60 s ${fmtDb(lvl(0.5, 0.6))} dBFS, 0.60–0.70 s ${fmtDb(lvl(0.6, 0.7))} dBFS`];
  },
};
for (let k = 1; k <= 5; k++) {
  PROBES[`node-${k}`] = (x) => {
    const early = dominantPeak(specAt(x, 0.012, 512, 16384), 300, 2000).freq;
    const body = dominantPeak(specAt(x, 0.12, 4096, 32768), 300, 2000).freq;
    return [`plip pitch ${fmtHz(early)} Hz @12 ms → ${fmtHz(body)} Hz @120 ms (ratio ${(early / body).toFixed(2)})`];
  };
}

const CLICKY = new Set(["ruler-ticks", "latch-click", "tick-small", "cut-shutter", "counter-roll", "ui-toggle", "reorder-ticks", "counter-flip"]);

const analyzeClip = (name) => {
  const file = path.join(ASSETS_DIR, "audio", `${name}.wav`);
  if (!fs.existsSync(file)) return [`${name}: MISSING ${file}`];
  const { sampleRate, channels } = readWav(file);
  const x = mono(channels);
  const n = x.length;
  let pk = 0;
  let sum = 0;
  let sq = 0;
  for (const ch of channels) for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(ch[i]));
  for (let i = 0; i < n; i++) {
    sum += x[i];
    sq += x[i] * x[i];
  }
  const [a, b] = activeSpan(x);
  let actSq = 0;
  for (let i = Math.round(a * SR); i <= Math.round(b * SR); i++) actSq += x[i] * x[i];
  const actRms = Math.sqrt(actSq / Math.max(1, Math.round((b - a) * SR) + 1));
  const edge = Math.max(...channels.map((ch) => Math.max(Math.abs(ch[0]), Math.abs(ch[n - 1])))) * 32768;
  const lines = [
    `${name.padEnd(18)} ${channels.length === 2 ? "stereo" : "mono  "} ${sampleRate} Hz  ${(n / SR).toFixed(3)} s  ` +
      `peak ${fmtDb(db(pk))} dBFS  RMS ${fmtDb(db(Math.sqrt(sq / n)))} (active ${fmtDb(db(actRms))}) dBFS  ` +
      `DC ${(sum / n).toExponential(1)}  edges ${edge.toFixed(0)} LSB  active ${a.toFixed(3)}–${b.toFixed(3)} s`,
  ];
  // centroid over time (8 points across the active span) + dominant peaks (4 windows)
  const pts = 8;
  const cents = [];
  for (let k = 0; k < pts; k++) {
    const t = a + ((b - a) * (k + 0.5)) / pts;
    cents.push(`${ms(t)}:${fmtHz(centroid(specAt(x, t, 2048, 4096)))}`);
  }
  lines.push(`  centroid Hz @ms   ${cents.join("  ")}`);
  const doms = [0.2, 0.4, 0.6, 0.8].map((q) => {
    const t = a + (b - a) * q;
    return `${ms(t)}:${fmtHz(dominantPeak(specAt(x, t, 4096, 16384), 25, 16000).freq)}`;
  });
  lines.push(`  dominant Hz @ms   ${doms.join("  ")}`);
  if (CLICKY.has(name)) {
    const ev = transients(x, SR, { rangeDb: name === "counter-roll" ? 18 : 26, gapMs: name === "counter-roll" ? 2 : 6, dropDb: 20 });
    const lens = ev.map((e) => e.lengthMs).sort((p, q) => p - q);
    const median = lens[Math.floor(lens.length / 2)] ?? 0;
    const times = ev.slice(0, 18).map((e) => ms(e.t)).join(" ");
    lines.push(`  transients: ${ev.length}  median length to −20 dB ${median.toFixed(1)} ms  longest ${(lens[lens.length - 1] ?? 0).toFixed(1)} ms  at ms: ${times}${ev.length > 18 ? " …" : ""}`);
  }
  if (PROBES[name]) for (const l of PROBES[name](x)) lines.push(`  ${l}`);
  return lines;
};

const filters = process.argv.slice(2);
const names = CLIPS.map((c) => c.name).filter((nm) => !filters.length || filters.some((f) => nm.includes(f)));
for (const name of names) console.log(analyzeClip(name).join("\n"));
