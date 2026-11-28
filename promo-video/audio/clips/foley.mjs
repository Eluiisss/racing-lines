/**
 * Drafting-room foley: room bed, ruler ticks, crosshair slide + latch, pens, ticks, shutter,
 * odometer, commit-node plips, UI toggle, collapse, signature marker and the final seal.
 *
 * Every renderer takes a seeded Rng and returns an array of channels (Float64Array at 48 kHz).
 * Level/fade/DC finishing happens in synth.mjs; times inside a clip are in seconds from its start.
 * Transient onsets sit 2–4 ms in, after the 2–3 ms anti-click fade-in.
 */
import {
  SR, TAU, SVF, Noise, EASE, addDampedSine, addNoiseBurst, biquad, buffer, clamp, cosRamp,
  highpass, lerp, lerpLog, lowpass, mixInto, panGains, peak, randomMod, room, rms, saturate, scale, smoothstep,
} from "../lib/dsp.mjs";

/* ------------------------------------------------------------------------------------------ */
/* Timing mirrored from src/timeline.ts (synth.mjs re-checks these against the live file)      */
/* ------------------------------------------------------------------------------------------ */

/**
 * COMMIT_TREE.counterFrames / counterYears (scene-2 local frames @30 fps, piecewise-linear).
 * counter-roll.wav t=0 is scene-2 local frame 2 (cue "counter" starts at S2 + counterFrames[0]).
 */
export const COUNTER_FRAMES = [2, 8, 24, 40, 56, 72];
export const COUNTER_YEARS = [1886, 1963, 1983, 2007, 2017, 2021];

/**
 * SIGNATURE.yearRoll [21, 28]: 2021 → 2026, one year per 1.4 frames. The HEAD odometer rolls over
 * the whole interval (rollShare 1), so each digit lands in its detent at the END of its interval:
 * the click sits just before each landing, 1.4·k frames after the cue (S4 + 21), k = 1…5.
 */
export const YEAR_ROLL = [21, 28];
const YEAR_STEP = (YEAR_ROLL[1] - YEAR_ROLL[0]) / 5;
export const FLIP_TIMES = [1, 2, 3, 4, 5].map((k) => (k * YEAR_STEP - 0.2) / 30);

/** SIGNATURE.collapse [19, 28]: the rows land 9 frames after collapse-sweep.wav starts. */
export const COLLAPSE = [19, 28];
export const COLLAPSE_LAND = (COLLAPSE[1] - COLLAPSE[0]) / 30;

/** SIGNATURE.logoStroke [41, 52]: the JL outline traces for 11 frames. */
export const LOGO_STROKE = [41, 52];
export const LOGO_TRACE = (LOGO_STROKE[1] - LOGO_STROKE[0]) / 30;
/**
 * The four pens as fractions of the trace — mirrors PEN_FRACTIONS in src/scenes/signature/layout.ts
 * (J hook, J stem + swoosh, outer L, inner L).
 */
export const PEN_STROKES = [[0, 0.63], [0.15, 0.73], [0.3, 0.92], [0.45, 1]];

/**
 * SIGNATURE.logoFill [50, 54] → end of film (75): the seal has exactly 25 frames. Its thud lands on
 * the hatch sweep (50); its ring is held back to the solid fill (54).
 */
export const LOGO_FILL = [50, 54];
export const SEAL_WINDOW = (75 - LOGO_FILL[0]) / 30;
export const SEAL_SOLID = (LOGO_FILL[1] - LOGO_FILL[0]) / 30;

/** DRAWING_CUTS[].from (scene-3 local frames) and the scene length: pen-scratch-b lifts before each cut. */
export const CUT_FRAMES = [0, 27, 53, 79];
export const SCENE3_FRAMES = 105;

/** COLD_OPEN.ink [42, 90] and the dimension ticks at 58 / 72 (relative to the pen-scratch-a cue). */
export const INK_WINDOW = (90 - 42) / 30;
export const DIM_TICKS = [(58 - 42) / 30, (72 - 42) / 30];

/* ------------------------------------------------------------------------------------------ */
/* Shared building blocks                                                                       */
/* ------------------------------------------------------------------------------------------ */

const unitRms = (x) => {
  const r = rms(x) || 1;
  return scale(x, 1 / r);
};

const speedProfile = (kind, x) => {
  switch (kind) {
    case "decel":
      return Math.pow(1 - x, 1.3);
    case "flat":
      return 1;
    case "rise":
      return Math.pow(x, 0.7);
    default: // minimum-jerk bell
      return 16 * x * x * (1 - x) * (1 - x);
  }
};

/**
 * Friction on paper (pencil, technical pen, marker, drafting square).
 * strokes: [{ t0, len, amp, f0, f1, speed, attack, release, pan? }]
 * style:   { q, grain (log-normal AM depth), grainHz [lo, hi], grit (micro-clicks/s at full speed),
 *            gritLevel, hiss, body, floor (min speed share of the envelope), wobble }
 * Returns [mono] or [L, R] when `stereo` is set (each stroke equal-power panned by `pan`).
 */
const friction = (dur, rng, strokes, style, stereo = false) => {
  const n = Math.round(dur * SR);
  const outs = stereo ? [new Float64Array(n), new Float64Array(n)] : [new Float64Array(n)];
  const {
    q = 1, grain = 0.4, grainHz = [30, 80], grit = 0, gritLevel = 0.3, hiss = 0, body = 0,
    floor = 0.3, wobble = 0.05, speedPitch = 0.3, lp = 0,
  } = style;
  strokes.forEach((s, idx) => {
    const r = rng.fork(`stroke-${idx}`);
    const i0 = Math.round(s.t0 * SR);
    const len = Math.min(n - i0, Math.round(s.len * SR));
    if (len <= 16) return;
    const am = randomMod(len, r, r.range(grainHz[0], grainHz[1]), 0.8);
    const wob = randomMod(len, r, r.range(3, 7), 0.7);
    const a = new SVF(SR);
    const b = new SVF(SR);
    const band = new Float64Array(len);
    const env = new Float64Array(len);
    for (let j = 0; j < len; j++) {
      const x = j / len;
      const t = j / SR;
      const sp = speedProfile(s.speed, x);
      env[j] =
        cosRamp(t / s.attack) * cosRamp((s.len - t) / s.release) * (floor + (1 - floor) * Math.pow(sp, 0.7));
      const fc = lerpLog(s.f0, s.f1, x) * (1 - speedPitch / 2 + speedPitch * sp) * (1 + wobble * wob[j]);
      a.set(fc, q);
      b.set(fc, q);
      band[j] = b.tick(a.tick(r.bi())) * Math.exp(grain * am[j] - 0.5 * grain * grain);
    }
    unitRms(band);
    let hissBuf = null;
    if (hiss > 0) {
      hissBuf = new Float64Array(len);
      for (let j = 0; j < len; j++) hissBuf[j] = r.bi();
      highpass(hissBuf, 6500, 2);
      unitRms(hissBuf);
    }
    let bodyBuf = null;
    if (body > 0) {
      bodyBuf = new Float64Array(len);
      for (let j = 0; j < len; j++) bodyBuf[j] = r.bi();
      lowpass(bodyBuf, 650, 2);
      unitRms(bodyBuf);
    }
    let gritBuf = null;
    if (grit > 0) {
      gritBuf = new Float64Array(len);
      for (let j = 0; j < len; j++) {
        const rate = grit * (0.25 + 0.75 * speedProfile(s.speed, j / len));
        if (r.uni() < rate / SR) gritBuf[j] = (r.uni() < 0.5 ? -1 : 1) * r.range(0.3, 1);
      }
      biquad(gritBuf, "bandpass", 4200, 0.7);
      const p = peak(gritBuf) || 1;
      scale(gritBuf, 1 / p);
    }
    const [gl, gr] = stereo ? panGains(s.pan ?? 0) : [1, 1];
    for (let j = 0; j < len; j++) {
      let v = band[j];
      if (hissBuf) v += hiss * hissBuf[j];
      if (bodyBuf) v += body * bodyBuf[j];
      if (gritBuf) v += gritLevel * 3 * gritBuf[j];
      v *= s.amp * env[j];
      outs[0][i0 + j] += v * gl;
      if (stereo) outs[1][i0 + j] += v * gr;
    }
  });
  // paper absorbs the top octave: keep the scratch inside ~1.5–8 kHz
  if (lp > 0) for (const o of outs) lowpass(o, lp, 2);
  return outs;
};

/** Random stroke list between `start` and `end` (pen lifts at `end`). */
const strokeRun = (rng, { start, end, len, gap, amp, f0, f1, speed = "bell", attack = [0.004, 0.012], release = [0.012, 0.03] }) => {
  const out = [];
  let t = start;
  while (t < end - len[0]) {
    let l = rng.range(len[0], len[1]);
    if (t + l > end) l = end - t;
    if (l < 0.035) break;
    out.push({
      t0: t,
      len: l,
      amp: rng.range(amp[0], amp[1]),
      f0: rng.range(f0[0], f0[1]),
      f1: rng.range(f1[0], f1[1]),
      speed: typeof speed === "function" ? speed(rng) : speed,
      attack: rng.range(attack[0], attack[1]),
      release: rng.range(release[0], release[1]),
    });
    t += l + rng.range(gap[0], gap[1]);
  }
  return out;
};

/** A dry mechanical tick: band-passed noise snap + damped resonance (+ optional body). */
const tick = (buf, t, rng, { amp = 1, fc = 3500, q = 1, tau = 0.0012, ring = 3200, ringAmp = 0.6, ringTau = 0.002, body = 0, bodyHz = 800, bodyTau = 0.004, noiseTau = 0.0008 }) => {
  addNoiseBurst(buf, t, rng, { fc, q, amp: amp, attack: 0.00015, tau: noiseTau ?? tau });
  if (ringAmp > 0) addDampedSine(buf, t, { freq: ring, amp: amp * ringAmp, tau: ringTau, attack: 0.00012, phase: rng.range(0, TAU) });
  if (body > 0) addDampedSine(buf, t, { freq: bodyHz, amp: amp * body, tau: bodyTau, attack: 0.0004 });
  return buf;
};

/* ------------------------------------------------------------------------------------------ */
/* Clips                                                                                        */
/* ------------------------------------------------------------------------------------------ */

/**
 * Drafting-room air: brown/pink noise < 400 Hz, faint 50/100 Hz hum with slow wobble, rare paper
 * rustles, plus an "air" band (pink noise band-passed 2–6 kHz, ≈ 10 dB under the body) so the room
 * still reads on phone speakers, which drop everything under ~300 Hz.
 */
export const bedDraftingRoom = (rng) => {
  const dur = 11.0;
  const n = Math.round(dur * SR);
  const L = new Float64Array(n);
  const R = new Float64Array(n);
  const nc = new Noise(rng.fork("common"));
  const nl = new Noise(rng.fork("left"));
  const nr = new Noise(rng.fork("right"));
  for (let i = 0; i < n; i++) {
    const c = 0.65 * nc.brown() + 0.35 * nc.pink();
    L[i] = 0.6 * c + 0.4 * (0.65 * nl.brown() + 0.35 * nl.pink());
    R[i] = 0.6 * c + 0.4 * (0.65 * nr.brown() + 0.35 * nr.pink());
  }
  for (const ch of [L, R]) {
    highpass(ch, 28, 2);
    lowpass(ch, 400, 4);
  }
  const noiseRms = (rms(L) + rms(R)) / 2;
  // Air band: decorrelated L/R pink noise, 2–6 kHz, ≈ −10 dB under the low body.
  const air = [new Noise(rng.fork("air-l")), new Noise(rng.fork("air-r"))].map((nz) => {
    const a = new Float64Array(n);
    for (let i = 0; i < n; i++) a[i] = nz.pink();
    highpass(a, 2000, 4);
    lowpass(a, 6000, 4);
    return scale(unitRms(a), noiseRms * 0.32);
  });
  for (let i = 0; i < n; i++) {
    L[i] += air[0][i];
    R[i] += air[1][i];
  }
  // Mechanical hum (centre): 100 Hz dominant, 50 Hz under it, a trace of 150 Hz; slow pitch/level wobble.
  let p1 = 0;
  const hum = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const drift = 1 + 0.004 * Math.sin(TAU * 0.11 * t) + 0.002 * Math.sin(TAU * 0.37 * t + 1.3);
    const lvl = 1 + 0.25 * Math.sin(TAU * 0.13 * t + 0.4) + 0.1 * Math.sin(TAU * 0.71 * t);
    hum[i] = lvl * (0.55 * Math.sin(p1) + 1.0 * Math.sin(2 * p1 + 0.7) + 0.18 * Math.sin(3 * p1 + 2.1));
    p1 += (TAU * 50 * drift) / SR;
  }
  const humGain = (noiseRms * 0.32) / (rms(hum) || 1);
  // Paper rustles: very sparse, soft, randomly panned.
  const grainRng = rng.fork("grains");
  const rustle = [new Float64Array(n), new Float64Array(n)];
  let t = 0.9;
  while (t < dur - 0.6) {
    const len = grainRng.range(0.03, 0.09);
    const g = new Float64Array(Math.round(len * SR));
    const crackle = randomMod(g.length, grainRng, grainRng.range(90, 220), 0.7);
    for (let j = 0; j < g.length; j++) {
      const x = j / g.length;
      g[j] = grainRng.bi() * Math.sin(Math.PI * x) ** 2 * Math.exp(0.9 * crackle[j] - 0.4);
    }
    biquad(g, "bandpass", grainRng.range(1400, 3200), 0.8);
    unitRms(g);
    const [gl, gr] = panGains(grainRng.range(-0.7, 0.7));
    const a = noiseRms * grainRng.range(0.25, 0.5);
    const i0 = Math.round(t * SR);
    mixInto(rustle[0], g, i0, a * gl);
    mixInto(rustle[1], g, i0, a * gr);
    t += grainRng.range(0.9, 2.2);
  }
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    // 0.5 s fade-in, then a slow swell (≈ +3 dB by 8 s).
    const swell = cosRamp(tt / 0.5) * (0.72 + 0.28 * smoothstep(tt / 8));
    const h = hum[i] * humGain;
    L[i] = swell * (L[i] + h + rustle[0][i]);
    R[i] = swell * (R[i] + h + rustle[1][i]);
  }
  return [L, R];
};

/** Fingernail along a steel rule: 16 ticks accelerating 80 → 25 ms, decaying. */
export const rulerTicks = (rng) => {
  const buf = buffer(0.8);
  const count = 16;
  const ratio = Math.pow(25 / 80, 1 / (count - 2));
  let t = 0.004;
  let interval = 0.08;
  const times = [];
  for (let k = 0; k < count; k++) {
    times.push(t);
    const x = k / (count - 1);
    const a = Math.pow(0.5, x) * rng.vary(1, 0.12);
    tick(buf, t, rng, {
      amp: a,
      fc: rng.vary(3400, 0.1),
      q: 0.8,
      noiseTau: rng.range(0.0007, 0.0011),
      ring: rng.vary(3200, 0.06),
      ringAmp: 0.55,
      ringTau: rng.range(0.0012, 0.002),
      body: 0.12,
      bodyHz: rng.vary(1250, 0.08),
      bodyTau: 0.0025,
    });
    t += interval;
    interval *= ratio;
  }
  // The nail dragging between graduations: a faint high scrape that follows the tick density.
  const drag = new Float64Array(buf.length);
  for (let i = 0; i < drag.length; i++) drag[i] = rng.bi();
  highpass(drag, 3000, 2);
  lowpass(drag, 9000, 2);
  unitRms(drag);
  const last = times[times.length - 1];
  for (let i = 0; i < drag.length; i++) {
    const tt = i / SR;
    const e = cosRamp((tt - 0.01) / 0.08) * cosRamp((last + 0.03 - tt) / 0.05) * lerp(0.6, 1, tt / last);
    buf[i] += drag[i] * e * 0.009;
  }
  return [buf];
};

/** Two drafting-square slides converging L/R → centre, band rising 600 Hz → 2 kHz, gone before the latch. */
export const crosshairSweep = (rng) => {
  const dur = 0.93;
  const end = 0.918; // the latch lands at 28 frames = 0.933 s
  const n = Math.round(dur * SR);
  const L = new Float64Array(n);
  const R = new Float64Array(n);
  const slides = [
    { start: 0.0, pan0: -0.8, tilt: 1.15, amp: 1.0, seed: "A" },
    { start: 0.06, pan0: 0.8, tilt: 1.3, amp: 0.85, seed: "B" },
  ];
  for (const s of slides) {
    const r = rng.fork(s.seed);
    const am = randomMod(n, r, r.range(28, 46), 0.8);
    const f1 = new SVF(SR);
    const f1b = new SVF(SR);
    const f2 = new SVF(SR);
    const T = end - s.start;
    for (let i = Math.round(s.start * SR); i < n; i++) {
      const t = i / SR - s.start;
      const x = clamp(t / T, 0, 1);
      const fc = lerpLog(600, 2000, Math.pow(x, s.tilt));
      f1.set(fc, 1.3);
      f1b.set(fc, 1.3);
      f2.set(fc * 2.1, 3);
      const w = r.bi();
      const v = f1b.tick(f1.tick(w)) + 0.18 * f2.tick(w);
      // swell in, peak ~60%, quick taper into the latch
      const env = cosRamp(t / 0.22) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, x * 0.85))) * cosRamp((T - t) / 0.045);
      const g = s.amp * env * Math.exp(0.45 * am[i] - 0.1);
      const [gl, gr] = panGains(lerp(s.pan0, 0, EASE.out(1.6)(x)));
      L[i] += v * g * gl;
      R[i] += v * g * gr;
    }
  }
  return [L, R];
};

/** Crosshair lock: two clicks 18 ms apart (second louder) + a small inharmonic metal ping. */
export const latchClick = (rng) => {
  const buf = buffer(0.35);
  const t1 = 0.003;
  const t2 = t1 + 0.018;
  tick(buf, t1, rng, { amp: 0.45, fc: 3600, q: 1.4, noiseTau: 0.0008, ring: 2800, ringAmp: 0.5, ringTau: 0.003, body: 0.35, bodyHz: 230, bodyTau: 0.01 });
  tick(buf, t2, rng, { amp: 1.0, fc: 4200, q: 1.0, noiseTau: 0.0011, ring: 3300, ringAmp: 0.45, ringTau: 0.004, body: 0.5, bodyHz: 165, bodyTau: 0.018 });
  // Ping: inharmonic partials, ~120 ms audible decay, struck by the second click.
  for (const [f, a, tau] of [[2100, 0.2, 0.045], [3400, 0.13, 0.034], [5600, 0.07, 0.022]]) {
    addDampedSine(buf, t2 + 0.0005, { freq: f, amp: a, tau, attack: 0.0006, phase: rng.range(0, TAU) });
  }
  return [buf];
};

/** Technical pen / pencil on paper (scene 1 ink lines): strokes 40–250 ms with gaps; lifts before the cut. */
export const penScratchA = (rng) => {
  const dur = INK_WINDOW; // the cue trims at 48 frames anyway
  const strokes = strokeRun(rng.fork("run"), {
    start: 0.012,
    end: INK_WINDOW - 0.075, // pen lifts before the stepped trim fade and the cut to scene 2
    len: [0.04, 0.25],
    gap: [0.035, 0.12],
    amp: [0.6, 1.0],
    f0: [2200, 3600],
    f1: [2000, 4200],
  });
  const [out] = friction(dur, rng.fork("fx"), strokes, {
    q: 0.9, grain: 0.55, grainHz: [30, 80], grit: 320, gritLevel: 0.3, hiss: 0.15, floor: 0.35, wobble: 0.06, lp: 8500,
  });
  // Let the two dimension-line ticks read: brief duck around them.
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let d = 1;
    for (const tt of DIM_TICKS) d *= 1 - 0.55 * Math.exp(-(((t - tt - 0.01) / 0.03) ** 2));
    out[i] *= d;
  }
  return [out];
};

/** Scene-3 drafting under the engines: denser, quieter; a burst per drawing, lifting just before each cut. */
export const penScratchB = (rng) => {
  const dur = 3.6;
  const strokes = [];
  CUT_FRAMES.forEach((f, k) => {
    const start = f / 30 + 0.03;
    const next = k + 1 < CUT_FRAMES.length ? CUT_FRAMES[k + 1] / 30 : SCENE3_FRAMES / 30;
    const end = next - (k + 1 < CUT_FRAMES.length ? 0.04 : 0.06);
    const r = rng.fork(`cut-${k}`);
    // The engines catch ~2–7 frames into each shot: put the densest, loudest pen work in the first
    // ~5 frames (before the engine), then let the drafting continue lighter underneath it.
    const burstEnd = start + 0.17;
    strokes.push(
      ...strokeRun(r, { start, end: burstEnd, len: [0.03, 0.07], gap: [0.004, 0.015], amp: [0.9, 1.0], f0: [2600, 4200], f1: [2400, 4800], speed: "decel" }),
      ...strokeRun(r, { start: burstEnd + 0.01, end, len: [0.04, 0.16], gap: [0.01, 0.05], amp: [0.6, 1.0], f0: [2400, 4000], f1: [2200, 4600], speed: (q) => (q.uni() < 0.3 ? "decel" : "bell") }),
      // a second, softer hatching hand for density
      ...strokeRun(r, { start: start + r.range(0.02, 0.08), end, len: [0.03, 0.09], gap: [0.03, 0.11], amp: [0.25, 0.5], f0: [3200, 5200], f1: [3000, 5200] }),
    );
  });
  const [out] = friction(dur, rng.fork("fx"), strokes, {
    q: 0.85, grain: 0.6, grainHz: [35, 80], grit: 420, gritLevel: 0.28, hiss: 0.18, floor: 0.4, wobble: 0.07, lp: 8500,
  });
  return [out];
};

/** The commit-tree trunk: one smooth continuous line, fast then settling (like an ease-out draw). */
export const penLine = (rng) => {
  const dur = 0.7;
  const [out] = friction(dur, rng, [{ t0: 0.003, len: 0.69, amp: 1, f0: 2600, f1: 1500, speed: "decel", attack: 0.012, release: 0.16 }], {
    q: 1.1, grain: 0.16, grainHz: [30, 60], grit: 70, gritLevel: 0.12, hiss: 0.1, body: 0.12, floor: 0.25, wobble: 0.03, speedPitch: 0.35, lp: 7500,
  });
  return [out];
};

/** A dimension line snapping in: small, dry, high. */
export const tickSmall = (rng) => {
  const buf = buffer(0.12);
  tick(buf, 0.003, rng, { amp: 1, fc: 5000, q: 1.2, noiseTau: 0.0006, ring: 3600, ringAmp: 0.5, ringTau: 0.0022, body: 0.22, bodyHz: 1100, bodyTau: 0.004 });
  return [buf];
};

/** Hard-cut stamp: ~120 Hz thunk (30 ms) + crisp click, tiny curtain click after. */
export const cutShutter = (rng) => {
  const buf = buffer(0.15);
  const t0 = 0.003;
  // thunk: short pitch drop onto 120 Hz, gently saturated so phone speakers get its harmonics
  const thunk = buffer(0.15);
  addDampedSine(thunk, t0, { freq: 120, amp: 1, tau: 0.012, attack: 0.0015, glide: 0.45, glideTau: 0.008 });
  addNoiseBurst(thunk, t0, rng, { fc: 450, q: 0.9, amp: 0.55, attack: 0.0005, tau: 0.006 });
  addDampedSine(thunk, t0, { freq: 690, amp: 0.3, tau: 0.007, attack: 0.0006, phase: 0.4 }); // the stamp's "thock"
  saturate(thunk, 2.2);
  mixInto(buf, thunk, 0, 0.9);
  tick(buf, t0, rng, { amp: 0.85, fc: 4500, q: 0.9, noiseTau: 0.0009, ring: 3100, ringAmp: 0.35, ringTau: 0.0035, body: 0 });
  addDampedSine(buf, t0, { freq: 5300, amp: 0.12, tau: 0.0025, phase: 1.1 });
  tick(buf, t0 + 0.014, rng, { amp: 0.22, fc: 3800, q: 1.3, noiseTau: 0.0006, ring: 2700, ringAmp: 0.4, ringTau: 0.002 });
  return [buf];
};

/** One odometer detent click; `carry` adds the tens (and hundreds) wheel engaging just after. */
const odometerClick = (buf, t, rng, amp, carry = 0) => {
  tick(buf, t, rng, {
    amp,
    fc: rng.vary(3000, 0.08),
    q: 1.5,
    noiseTau: rng.range(0.00035, 0.0005),
    ring: rng.vary(2350, 0.05),
    ringAmp: 0.55,
    ringTau: rng.range(0.0011, 0.0016),
    body: 0.28,
    bodyHz: rng.vary(640, 0.05),
    bodyTau: 0.003,
  });
  for (let c = 1; c <= carry; c++) {
    tick(buf, t + 0.0013 * c, rng, {
      amp: amp * (c === 1 ? 0.7 : 0.6),
      fc: rng.vary(2400 - 500 * c, 0.05),
      q: 1.4,
      noiseTau: 0.0005,
      ring: rng.vary(1750 - 400 * c, 0.04),
      ringAmp: 0.5,
      ringTau: 0.0018,
      body: 0.35,
      bodyHz: rng.vary(520 - 80 * c, 0.05),
      bodyTau: 0.004,
    });
  }
};

/** Click times (s, from the cue start) for every integer year crossed by the piecewise-linear counter. */
export const counterClickTimes = () => {
  const out = [];
  for (let s = 1; s < COUNTER_FRAMES.length; s++) {
    const [f0, f1] = [COUNTER_FRAMES[s - 1], COUNTER_FRAMES[s]];
    const [y0, y1] = [COUNTER_YEARS[s - 1], COUNTER_YEARS[s]];
    const rate = ((y1 - y0) / (f1 - f0)) * 30; // years per second
    for (let y = Math.floor(y0) + 1; y <= y1; y++) {
      const f = f0 + ((y - y0) / (y1 - y0)) * (f1 - f0);
      out.push({ year: y, t: (f - COUNTER_FRAMES[0]) / 30, rate });
    }
  }
  return out;
};

/** Odometer locked to the year counter: 1886 → 2021, 135 clicks; the 77-year rush becomes a ratchet buzz. */
export const counterRoll = (rng) => {
  const clicks = counterClickTimes();
  const lastT = clicks[clicks.length - 1].t;
  const buf = buffer(lastT + 0.12);
  for (const c of clicks) {
    const amp = clamp(Math.pow(c.rate / 8, -0.3), 0.3, 1) * rng.vary(1, 0.12);
    const carry = c.year % 100 === 0 ? 2 : c.year % 10 === 0 ? 1 : 0;
    odometerClick(buf, c.t + 0.002, rng, amp, carry);
  }
  // Gear-train whir under the fast stretch (rate follows the counter speed).
  const rateAt = (t) => {
    for (const c of clicks) if (c.t >= t) return c.rate;
    return 0;
  };
  const whir = new Float64Array(buf.length);
  for (let i = 0; i < whir.length; i++) whir[i] = rng.bi();
  biquad(whir, "bandpass", 1500, 1.1, 0, { stages: 2 });
  unitRms(whir);
  const sm = new Float64Array(buf.length);
  let e = 0;
  for (let i = 0; i < sm.length; i++) {
    const target = Math.sqrt(rateAt(i / SR) / 385);
    e += (target - e) * (1 - Math.exp(-1 / (0.012 * SR)));
    sm[i] = e;
  }
  for (let i = 0; i < buf.length; i++) buf[i] += whir[i] * sm[i] * 0.06 * cosRamp(i / (0.004 * SR));
  return [buf];
};

const NODE_HZ = [523.25, 587.33, 659.26, 783.99, 880.0]; // C5 D5 E5 G5 A5 — pentatonic climb through history

/** Commit-node pop: soft plip (pitch drops 1.6× → 1× in ~60 ms) + click; node 4 (Ford GT, X-ray) shimmers. */
export const nodePop = (index) => (rng) => {
  const f = NODE_HZ[index];
  const buf = buffer(0.3);
  const t0 = 0.003;
  addDampedSine(buf, t0, { freq: f, amp: 1, tau: 0.07, attack: 0.0015, glide: 0.6, glideTau: 0.018 });
  addDampedSine(buf, t0, { freq: 2 * f, amp: 0.14, tau: 0.035, attack: 0.0012, glide: 0.6, glideTau: 0.018, phase: 0.5 });
  addDampedSine(buf, t0, { freq: 2.98 * f, amp: 0.05, tau: 0.016, attack: 0.0008, glide: 0.5, glideTau: 0.015, phase: 1.2 });
  addNoiseBurst(buf, t0, rng, { fc: 5200, q: 1.1, amp: 0.3, attack: 0.0002, tau: 0.0007 });
  if (index === 3) {
    // X-ray node: faint glassy shimmer (detuned high partials, slow tremolo).
    const sh = buffer(0.3);
    for (const [ratio, a, tau, ph] of [[4.12, 0.06, 0.12, 0.3], [4.135, 0.045, 0.11, 2.0], [6.03, 0.035, 0.08, 1.1], [7.9, 0.02, 0.06, 2.7]]) {
      addDampedSine(sh, t0 + 0.006, { freq: ratio * f, amp: a, tau, attack: 0.008, phase: ph });
    }
    for (let i = 0; i < sh.length; i++) sh[i] *= 0.85 + 0.15 * Math.sin((TAU * 7 * i) / SR);
    mixInto(buf, sh);
  }
  return [buf];
};

/** Soft airy whoomp for the camera pull-back; widens from centre as the frame opens up. */
export const airPullback = (rng) => {
  const dur = 0.45;
  const n = Math.round(dur * SR);
  const mid = new Float64Array(n);
  const side = new Float64Array(n);
  const nm = new Noise(rng.fork("m"));
  const ns = new Noise(rng.fork("s"));
  const lpM = new SVF(SR);
  const lpS = new SVF(SR);
  const bp = new SVF(SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const x = t / dur;
    const env = cosRamp(t / 0.06) * Math.exp(-Math.max(0, t - 0.06) / 0.11);
    const fc = lerpLog(2600, 380, EASE.out(1.8)(clamp(x * 1.15, 0, 1)));
    lpM.set(fc, 0.8);
    lpS.set(fc * 1.1, 0.8);
    bp.set(fc * 0.6, 1.6);
    const w = nm.pink() * 3;
    lpM.tick(w);
    const body = bp.tick(w);
    lpS.tick(ns.pink() * 3);
    mid[i] = env * (lpM.low + 0.6 * body);
    side[i] = env * lpS.low * 0.55 * smoothstep(x * 2.2);
  }
  // the air lives above the sub range (phone speakers); a small low "oomph" sits under it
  highpass(mid, 110, 2);
  highpass(side, 160, 2);
  addDampedSine(mid, 0.012, { freq: 75, amp: 0.3 * (peak(mid) || 1), tau: 0.05, attack: 0.02, glide: 0.4, glideTau: 0.03 });
  const L = new Float64Array(n);
  const R = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = mid[i] + side[i];
    R[i] = mid[i] - side[i];
  }
  return [L, R];
};

/** Order chip: press + snap, ~10 ms apart (2.5 kHz click over an 800 Hz body). */
export const uiToggle = (rng) => {
  const buf = buffer(0.15);
  tick(buf, 0.003, rng, { amp: 0.55, fc: 2600, q: 1.6, noiseTau: 0.0007, ring: 2450, ringAmp: 0.5, ringTau: 0.0025, body: 0.45, bodyHz: 800, bodyTau: 0.006 });
  tick(buf, 0.013, rng, { amp: 1.0, fc: 2900, q: 1.2, noiseTau: 0.0009, ring: 2550, ringAmp: 0.55, ringTau: 0.003, body: 0.6, bodyHz: 820, bodyTau: 0.012 });
  return [buf];
};

/** Rows re-sorting: five light ticks ~30 ms apart over a faint slide. */
export const reorderTicks = (rng) => {
  const buf = buffer(0.4);
  const times = [0.004, 0.034, 0.066, 0.095, 0.127];
  times.forEach((t, k) => {
    tick(buf, t, rng, {
      amp: [1, 0.82, 0.78, 0.68, 0.6][k] * rng.vary(1, 0.08),
      fc: rng.vary(4300, 0.06),
      q: 1.3,
      noiseTau: 0.0005,
      ring: 3700 - 180 * k,
      ringAmp: 0.5,
      ringTau: 0.0018,
      body: 0.15,
      bodyHz: 1400 - 60 * k,
      bodyTau: 0.003,
    });
  });
  const [slide] = friction(0.4, rng.fork("slide"), [{ t0: 0.0, len: 0.33, amp: 1, f0: 1800, f1: 2600, speed: "bell", attack: 0.03, release: 0.08 }], {
    q: 1.0, grain: 0.2, grainHz: [40, 70], hiss: 0.2, floor: 0.2,
  });
  mixInto(buf, slide, 0, 0.07 * (peak(buf) / (peak(slide) || 1)));
  return [buf];
};

/**
 * Rows collapsing: band-passed whoosh diving 3 kHz → 300 Hz, landing on a soft ~60 Hz thump at exactly
 * COLLAPSE_LAND. The whoosh sits ≈ 6 dB lower than it used to so the year-flip clacks over it read.
 */
export const collapseSweep = (rng) => {
  const dur = 0.6;
  const land = COLLAPSE_LAND;
  const buf = buffer(dur);
  const a = new SVF(SR);
  const b = new SVF(SR);
  const nz = new Noise(rng);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SR;
    if (t > land + 0.02) break;
    const x = clamp(t / land, 0, 1);
    const fc = lerpLog(3000, 300, Math.pow(x, 1.6));
    a.set(fc, 2.2);
    b.set(fc, 2.2);
    const env = cosRamp(t / 0.05) * lerp(0.25, 1, Math.pow(x, 1.4)) * cosRamp((land + 0.004 - t) / 0.012);
    buf[i] = b.tick(a.tick(nz.white())) * env;
  }
  scale(buf, 0.28 / (peak(buf) || 1));
  // Thump: 95 → 60 Hz, ~80 ms, plus a felt knock so it still reads on a phone speaker.
  const thump = buffer(dur);
  addDampedSine(thump, land, { freq: 60, amp: 1, tau: 0.03, attack: 0.002, glide: 0.58, glideTau: 0.012 });
  addNoiseBurst(thump, land, rng, { fc: 900, q: 1.0, amp: 0.22, attack: 0.0004, tau: 0.004 });
  saturate(thump, 1.8);
  mixInto(buf, thump, 0, 1);
  return [buf];
};

/** 2021 → 2026: five odometer flips, each with a tiny wheel swish into the detent. */
export const counterFlip = (rng) => {
  const buf = buffer(0.4);
  FLIP_TIMES.forEach((t, k) => {
    // swish: the wheel turning just before it lands
    const sw = buffer(0.03);
    const f = new SVF(SR).set(5200, 1.2);
    for (let i = 0; i < sw.length; i++) sw[i] = f.tick(rng.bi()) * cosRamp(i / sw.length) ** 2;
    mixInto(buf, sw, Math.round((t - 0.028) * SR), 0.08);
    odometerClick(buf, t, rng, k === 4 ? 1.0 : 0.82 * rng.vary(1, 0.06), k === 4 ? 1 : 0);
  });
  return [buf];
};

/** Confident marker tracing the JL outline: four overlapping smooth strokes, done when the trace completes. */
export const penLogo = (rng) => {
  const dur = LOGO_TRACE + 0.06;
  const tone = [
    { amp: 1.0, f0: 1300, f1: 1700 },
    { amp: 0.85, f0: 1500, f1: 1200 },
    { amp: 0.9, f0: 1200, f1: 1650 },
    { amp: 0.8, f0: 1600, f1: 1350 },
  ];
  const strokes = PEN_STROKES.map(([a, b], k) => ({
    t0: a * LOGO_TRACE,
    len: (b - a) * LOGO_TRACE,
    ...tone[k],
    speed: "bell",
    attack: 0.01,
    release: k === 3 ? 0.05 : 0.04,
  }));
  return friction(dur, rng, strokes, {
    q: 0.8, grain: 0.14, grainHz: [25, 45], grit: 0, hiss: 0.06, body: 0.32, floor: 0.35, wobble: 0.04, speedPitch: 0.45, lp: 6000,
  });
};

/** Final stamp: soft ~55 Hz thud on the hatch sweep, gentle 2.6/3.9 kHz ting on the solid fill (SEAL_SOLID), short room tail. */
export const seal = (rng) => {
  const dur = SEAL_WINDOW;
  const n = Math.round(dur * SR);
  const dry = new Float64Array(n);
  const t0 = 0.003;
  const thud = new Float64Array(n);
  addDampedSine(thud, t0, { freq: 55, amp: 0.8, tau: 0.045, attack: 0.003, glide: 0.4, glideTau: 0.02 });
  addNoiseBurst(thud, t0, rng, { fc: 260, q: 0.9, amp: 0.4, attack: 0.001, tau: 0.009 }); // felt "thock" (reads on phones)
  saturate(thud, 1.6);
  mixInto(dry, thud);
  addNoiseBurst(dry, t0, rng, { fc: 1800, q: 0.7, amp: 0.16, attack: 0.0004, tau: 0.002 }); // paper tap
  const ting = new Float64Array(n);
  for (const [f, a, tau, ph] of [[2600, 0.3, 0.1, 0.2], [2604.5, 0.12, 0.095, 1.9], [3900, 0.16, 0.075, 0.9], [6170, 0.035, 0.04, 2.4]]) {
    addDampedSine(ting, t0 + SEAL_SOLID, { freq: f, amp: a, tau, attack: 0.0012, phase: ph });
  }
  mixInto(dry, ting, 0, 1.45);
  const [wl, wr] = room(Float64Array.from(dry, (v, i) => (i < (SEAL_SOLID + 0.2) * SR ? v : 0)), { rt60: 0.28, damp: 0.45, size: 0.55 });
  const L = new Float64Array(n);
  const R = new Float64Array(n);
  const wet = 0.35;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const tail = cosRamp((dur - 0.005 - t) / 0.12); // guarantees silence at the cut to black
    L[i] = (dry[i] + wet * wl[i]) * tail;
    R[i] = (dry[i] + wet * wr[i]) * tail;
  }
  return [L, R];
};
