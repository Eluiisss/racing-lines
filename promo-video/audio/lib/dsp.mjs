/**
 * Dependency-free DSP toolkit for the Racing Lines sound design.
 * Everything works on Float64Array buffers (mono) or arrays of them (multichannel), at SR unless
 * a sample rate is passed explicitly (the engines run oversampled, see engine.mjs).
 */

export const SR = 48000;
export const TAU = Math.PI * 2;

export const dbToGain = (db) => Math.pow(10, db / 20);
export const gainToDb = (g) => (g > 0 ? 20 * Math.log10(g) : -Infinity);
export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Log-domain interpolation (for frequencies). */
export const lerpLog = (a, b, t) => a * Math.pow(b / a, t);
export const smoothstep = (x) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
/** Raised-cosine 0→1 over x∈[0,1]. */
export const cosRamp = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1));

export const samples = (seconds, sr = SR) => Math.round(seconds * sr);
export const buffer = (seconds, sr = SR) => new Float64Array(samples(seconds, sr));

/* ------------------------------------------------------------------------------------------ */
/* Easing + keyframed control curves                                                           */
/* ------------------------------------------------------------------------------------------ */

export const EASE = {
  linear: (x) => x,
  smooth: smoothstep,
  cos: cosRamp,
  in: (p = 2) => (x) => Math.pow(x, p),
  out: (p = 2) => (x) => 1 - Math.pow(1 - x, p),
  /** Exponential approach: fast start, settles onto the target (k = steepness). */
  expo: (k = 5) => (x) => (1 - Math.exp(-k * x)) / (1 - Math.exp(-k)),
};

/**
 * Keyframed curve: points = [[t, value, ease?], ...] (sorted by t). The ease of a point shapes the
 * segment that ENDS at it. Holds the first/last value outside the range.
 */
export const keyframes = (points) => {
  const pts = points.map(([t, v, e]) => ({ t, v, e: e ?? EASE.cos }));
  return (t) => {
    if (t <= pts[0].t) return pts[0].v;
    for (let i = 1; i < pts.length; i++) {
      const b = pts[i];
      if (t <= b.t) {
        const a = pts[i - 1];
        const x = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
        return a.v + (b.v - a.v) * b.e(x);
      }
    }
    return pts[pts.length - 1].v;
  };
};

/** Sample a function of time into a buffer. */
export const sampleFn = (fn, n, sr = SR) => {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(i / sr);
  return out;
};

/* ------------------------------------------------------------------------------------------ */
/* Filters                                                                                      */
/* ------------------------------------------------------------------------------------------ */

/** RBJ-cookbook biquad, transposed direct form II. 'bandpass' is the constant 0 dB-peak variant. */
export class Biquad {
  constructor(type, freq, q = Math.SQRT1_2, gainDb = 0, sr = SR) {
    this.sr = sr;
    this.z1 = 0;
    this.z2 = 0;
    this.set(type, freq, q, gainDb);
  }

  set(type, freq, q = this.q, gainDb = this.gainDb ?? 0) {
    this.type = type;
    this.freq = freq;
    this.q = q;
    this.gainDb = gainDb;
    const w0 = (TAU * clamp(freq, 1, this.sr * 0.49)) / this.sr;
    const cw = Math.cos(w0);
    const sw = Math.sin(w0);
    const alpha = sw / (2 * q);
    const A = Math.pow(10, gainDb / 40);
    let b0, b1, b2, a0, a1, a2;
    switch (type) {
      case "lowpass":
        b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2;
        a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
        break;
      case "highpass":
        b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2;
        a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
        break;
      case "bandpass":
        b0 = alpha; b1 = 0; b2 = -alpha;
        a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
        break;
      case "notch":
        b0 = 1; b1 = -2 * cw; b2 = 1;
        a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
        break;
      case "peak":
        b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A;
        a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A;
        break;
      case "lowshelf": {
        const s = 2 * Math.sqrt(A) * alpha;
        b0 = A * (A + 1 - (A - 1) * cw + s); b1 = 2 * A * (A - 1 - (A + 1) * cw); b2 = A * (A + 1 - (A - 1) * cw - s);
        a0 = A + 1 + (A - 1) * cw + s; a1 = -2 * (A - 1 + (A + 1) * cw); a2 = A + 1 + (A - 1) * cw - s;
        break;
      }
      case "highshelf": {
        const s = 2 * Math.sqrt(A) * alpha;
        b0 = A * (A + 1 + (A - 1) * cw + s); b1 = -2 * A * (A - 1 + (A + 1) * cw); b2 = A * (A + 1 + (A - 1) * cw - s);
        a0 = A + 1 - (A - 1) * cw + s; a1 = 2 * (A - 1 - (A + 1) * cw); a2 = A + 1 - (A - 1) * cw - s;
        break;
      }
      default:
        throw new Error(`Unknown biquad type ${type}`);
    }
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
    return this;
  }

  process(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

/** Butterworth section Qs for an even order n. */
const butterQs = (order) => {
  const qs = [];
  for (let k = 1; k <= order / 2; k++) qs.push(1 / (2 * Math.sin((Math.PI * (2 * k - 1)) / (2 * order))));
  return qs;
};

/** In-place biquad over a buffer (optionally cascaded `stages` times). Returns the buffer. */
export const biquad = (buf, type, freq, q = Math.SQRT1_2, gainDb = 0, { sr = SR, stages = 1 } = {}) => {
  for (let s = 0; s < stages; s++) {
    const f = new Biquad(type, freq, q, gainDb, sr);
    for (let i = 0; i < buf.length; i++) buf[i] = f.process(buf[i]);
  }
  return buf;
};

/** In-place Butterworth low/high-pass of even order (2, 4, 6, 8). */
export const butter = (buf, type, freq, order = 2, sr = SR) => {
  for (const q of butterQs(order)) biquad(buf, type, freq, q, 0, { sr });
  return buf;
};
export const lowpass = (buf, freq, order = 2, sr = SR) => butter(buf, "lowpass", freq, order, sr);
export const highpass = (buf, freq, order = 2, sr = SR) => butter(buf, "highpass", freq, order, sr);
/** Returns a NEW buffer: constant-peak band-pass of `src`. */
export const bandpassed = (src, freq, q, { sr = SR, stages = 1 } = {}) =>
  biquad(Float64Array.from(src), "bandpass", freq, q, 0, { sr, stages });

/**
 * Zero-delay-feedback state-variable filter (A. Simper / Cytomic). Safe to modulate per sample,
 * which is what all the sweeps (crosshair slide, collapse whoosh, pen friction) use.
 */
export class SVF {
  constructor(sr = SR) {
    this.sr = sr;
    this.ic1 = 0;
    this.ic2 = 0;
    this.low = 0;
    this.band = 0;
    this.high = 0;
    this.set(1000, Math.SQRT1_2);
  }

  set(freq, q) {
    const g = Math.tan((Math.PI * clamp(freq, 1, this.sr * 0.49)) / this.sr);
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
    return this;
  }

  /** Advances one sample; returns the unity-peak band-pass output (low/high/band are stored). */
  tick(v0) {
    const v3 = v0 - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.low = v2;
    this.band = v1;
    this.high = v0 - this.k * v1 - v2;
    return this.k * v1;
  }
}

/** One-pole smoother / low-pass coefficient for a time constant (seconds). */
export const onePoleCoef = (tau, sr = SR) => (tau <= 0 ? 0 : Math.exp(-1 / (tau * sr)));

/** Asymmetric one-pole follower (different rise/fall time constants) over a buffer. */
export const follow = (src, tauUp, tauDown, sr = SR, init = src[0] ?? 0) => {
  const out = new Float64Array(src.length);
  const cu = onePoleCoef(tauUp, sr);
  const cd = onePoleCoef(tauDown, sr);
  let y = init;
  for (let i = 0; i < src.length; i++) {
    const x = src[i];
    const c = x > y ? cu : cd;
    y = x + (y - x) * c;
    out[i] = y;
  }
  return out;
};

/* ------------------------------------------------------------------------------------------ */
/* Noise                                                                                        */
/* ------------------------------------------------------------------------------------------ */

/** Stateful noise source bound to a seeded Rng: white, pink (Kellet) and brown (leaky). */
export class Noise {
  constructor(rng) {
    this.rng = rng;
    this.b = new Float64Array(7);
    this.br = 0;
  }

  white() {
    return this.rng.bi();
  }

  pink() {
    const w = this.rng.bi();
    const b = this.b;
    b[0] = 0.99886 * b[0] + w * 0.0555179;
    b[1] = 0.99332 * b[1] + w * 0.0750759;
    b[2] = 0.969 * b[2] + w * 0.153852;
    b[3] = 0.8665 * b[3] + w * 0.3104856;
    b[4] = 0.55 * b[4] + w * 0.5329522;
    b[5] = -0.7616 * b[5] - w * 0.016898;
    const p = b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362;
    b[6] = w * 0.115926;
    return p * 0.2;
  }

  brown() {
    this.br = (this.br + 0.02 * this.rng.bi()) / 1.02;
    return this.br * 3.5;
  }
}

export const whiteBuf = (n, rng) => {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = rng.bi();
  return out;
};

/**
 * Unit-RMS band-limited random modulator (e.g. friction "grain" at 30–80 Hz): white noise through a
 * band-pass, normalised by its own RMS.
 */
export const randomMod = (n, rng, centerHz, q, sr = SR) => {
  const out = whiteBuf(n, rng);
  biquad(out, "bandpass", centerHz, q, 0, { sr, stages: 2 });
  const r = rms(out) || 1;
  for (let i = 0; i < n; i++) out[i] /= r;
  return out;
};

/* ------------------------------------------------------------------------------------------ */
/* Oscillators + envelopes                                                                      */
/* ------------------------------------------------------------------------------------------ */

/** Attack (raised cosine) then exponential decay; 0 before t=0. */
export const adEnv = (t, attack, tau) => {
  if (t < 0) return 0;
  if (t < attack) return cosRamp(t / attack);
  return Math.exp(-(t - attack) / tau);
};

/**
 * Adds a damped sinusoid into `buf` starting at time t0: amp · sin(φ(t)) · env(t), where the
 * frequency may glide from f·(1+glide) down to f with time constant glideTau.
 */
export const addDampedSine = (
  buf,
  t0,
  { freq, amp = 1, tau = 0.01, attack = 0.0004, glide = 0, glideTau = 0.02, phase = 0, length, sr = SR },
) => {
  const i0 = Math.max(0, Math.round(t0 * sr));
  const len = Math.min(buf.length - i0, Math.round((length ?? attack + tau * 9) * sr));
  let ph = phase;
  for (let j = 0; j < len; j++) {
    const t = j / sr;
    const f = freq * (1 + glide * Math.exp(-t / glideTau));
    buf[i0 + j] += amp * Math.sin(ph) * adEnv(t, attack, tau);
    ph += (TAU * f) / sr;
  }
  return buf;
};

/**
 * Adds a band-passed noise burst: white noise · AD envelope → band-pass (fc, q). Used for every
 * click transient. `stages` cascades the band-pass for a narrower, more "tuned" click.
 */
export const addNoiseBurst = (
  buf,
  t0,
  rng,
  { fc, q = 1, amp = 1, attack = 0.0002, tau = 0.001, stages = 1, hp = 0, sr = SR },
) => {
  const len = Math.round((attack + tau * 9) * sr) + 64;
  const tmp = new Float64Array(len);
  for (let j = 0; j < len; j++) tmp[j] = rng.bi() * adEnv(j / sr, attack, tau);
  if (fc) biquad(tmp, "bandpass", fc, q, 0, { sr, stages });
  if (hp) highpass(tmp, hp, 2, sr);
  // Band-passing lowers the level a lot; normalise the burst so `amp` is its peak.
  const p = peak(tmp) || 1;
  const i0 = Math.max(0, Math.round(t0 * sr));
  for (let j = 0; j < len && i0 + j < buf.length; j++) buf[i0 + j] += (amp * tmp[j]) / p;
  return buf;
};

/* ------------------------------------------------------------------------------------------ */
/* Dynamics + measurement                                                                       */
/* ------------------------------------------------------------------------------------------ */

export const peak = (buf) => {
  let p = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > p) p = a;
  }
  return p;
};

export const rms = (buf, from = 0, to = buf.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / Math.max(1, to - from));
};

export const mean = (buf) => {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i];
  return s / Math.max(1, buf.length);
};

export const scale = (buf, g) => {
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
  return buf;
};

/** dst[offset..] += src * gain */
export const mixInto = (dst, src, offset = 0, gain = 1) => {
  for (let i = 0; i < src.length; i++) {
    const k = i + offset;
    if (k >= 0 && k < dst.length) dst[k] += src[i] * gain;
  }
  return dst;
};

/** Normalised tanh saturation: unity small-signal gain, `drive` sets how hard peaks fold. */
export const saturate = (buf, drive = 1.5) => {
  const norm = 1 / drive;
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(drive * buf[i]) * norm;
  return buf;
};

/** Pre-scales so the peak is `inPeak` before tanh(drive·x) — predictable amount of saturation. */
export const saturatePeak = (buf, drive = 1.5, inPeak = 1) => {
  const p = peak(buf) || 1;
  scale(buf, inPeak / p);
  return saturate(buf, drive);
};

/* ------------------------------------------------------------------------------------------ */
/* Clean-up: DC, normalisation, fades                                                           */
/* ------------------------------------------------------------------------------------------ */

/** Subsonic/DC clean-up: 2nd-order Butterworth high-pass + residual mean removal. */
export const removeDC = (buf, hz = 15, sr = SR) => {
  if (hz > 0) highpass(buf, hz, 2, sr);
  const m = mean(buf);
  for (let i = 0; i < buf.length; i++) buf[i] -= m;
  return buf;
};

/** Scale (all channels together) so the highest sample peak sits at `db` dBFS. Returns the gain. */
export const normalizePeak = (channels, db) => {
  let p = 0;
  for (const ch of channels) p = Math.max(p, peak(ch));
  const g = p > 0 ? dbToGain(db) / p : 1;
  for (const ch of channels) scale(ch, g);
  return g;
};

/** Raised-cosine fade-in/out over the first/last N milliseconds. */
export const fadeEdges = (buf, inMs = 3, outMs = 3, sr = SR) => {
  const ni = Math.min(buf.length, Math.round((inMs / 1000) * sr));
  const no = Math.min(buf.length, Math.round((outMs / 1000) * sr));
  for (let i = 0; i < ni; i++) buf[i] *= cosRamp(i / ni);
  for (let i = 0; i < no; i++) buf[buf.length - 1 - i] *= cosRamp(i / no);
  return buf;
};

/** Raised-cosine fade-out that reaches 0 at `endS` (seconds) over `lenS`; zeroes everything after. */
export const fadeOutAt = (buf, endS, lenS, sr = SR) => {
  const end = Math.round(endS * sr);
  const len = Math.round(lenS * sr);
  for (let i = Math.max(0, end - len); i < buf.length; i++) {
    buf[i] *= i >= end ? 0 : cosRamp((end - i) / len);
  }
  return buf;
};

/* ------------------------------------------------------------------------------------------ */
/* Stereo helpers                                                                               */
/* ------------------------------------------------------------------------------------------ */

/** Equal-power pan gains for p ∈ [-1, 1]. */
export const panGains = (p) => {
  const a = ((clamp(p, -1, 1) + 1) * Math.PI) / 4;
  return [Math.cos(a), Math.sin(a)];
};

/* ------------------------------------------------------------------------------------------ */
/* Small room (Freeverb-style combs + all-passes), RT60-calibrated                              */
/* ------------------------------------------------------------------------------------------ */

const COMB_MS = [25.3, 26.9, 28.9, 30.7, 32.2, 33.8, 35.3, 36.7];
const ALLPASS_MS = [12.6, 10.0, 7.7, 5.1];

/**
 * Returns the WET signal [L, R] of a small room fed by `input` (mono). `rt60` in seconds,
 * `damp` 0..1 (high-frequency loss in the loop), `size` scales the delay lengths.
 */
export const room = (input, { rt60 = 0.35, damp = 0.35, size = 0.6, spread = 0.7, sr = SR } = {}) => {
  const n = input.length;
  const out = [new Float64Array(n), new Float64Array(n)];
  for (let ch = 0; ch < 2; ch++) {
    const offset = ch === 0 ? 0 : spread;
    const combs = COMB_MS.map((ms) => {
      const d = Math.max(1, Math.round(((ms * size + offset) / 1000) * sr));
      return { buf: new Float64Array(d), i: 0, d, g: Math.pow(10, (-3 * d) / sr / rt60), lp: 0 };
    });
    const aps = ALLPASS_MS.map((ms) => {
      const d = Math.max(1, Math.round(((ms * size + offset * 0.5) / 1000) * sr));
      return { buf: new Float64Array(d), i: 0 };
    });
    const o = out[ch];
    for (let k = 0; k < n; k++) {
      const x = input[k] * 0.12;
      let s = 0;
      for (const c of combs) {
        const y = c.buf[c.i];
        c.lp = y * (1 - damp) + c.lp * damp;
        c.buf[c.i] = x + c.lp * c.g;
        c.i = (c.i + 1) % c.d;
        s += y;
      }
      for (const a of aps) {
        const b = a.buf[a.i];
        const y = -s + b;
        a.buf[a.i] = s + b * 0.5;
        a.i = (a.i + 1) % a.buf.length;
        s = y;
      }
      o[k] = s;
    }
  }
  return out;
};

/* ------------------------------------------------------------------------------------------ */
/* Resampling                                                                                   */
/* ------------------------------------------------------------------------------------------ */

/** Blackman-windowed-sinc low-pass taps; `cutoff` is a fraction of the sample rate (cycles/sample). */
export const sincTaps = (numTaps, cutoff) => {
  const h = new Float64Array(numTaps);
  const M = numTaps - 1;
  let sum = 0;
  for (let i = 0; i < numTaps; i++) {
    const x = i - M / 2;
    const sinc = x === 0 ? 2 * cutoff : Math.sin(TAU * cutoff * x) / (Math.PI * x);
    const w = 0.42 - 0.5 * Math.cos((TAU * i) / M) + 0.08 * Math.cos((2 * TAU * i) / M);
    h[i] = sinc * w;
    sum += h[i];
  }
  for (let i = 0; i < numTaps; i++) h[i] /= sum;
  return h;
};

/**
 * Decimate by an integer factor with a linear-phase FIR (pass-band to ~20 kHz at a 48 kHz output).
 * The FIR delay is compensated, so event timing is preserved.
 */
export const decimate = (x, factor) => {
  if (factor === 1) return Float64Array.from(x);
  const taps = sincTaps(96 * factor + 1, 0.45 / factor);
  const half = (taps.length - 1) / 2;
  const n = Math.floor(x.length / factor);
  const out = new Float64Array(n);
  for (let o = 0; o < n; o++) {
    const c = o * factor;
    let s = 0;
    for (let k = 0; k < taps.length; k++) {
      const idx = c + half - k;
      if (idx >= 0 && idx < x.length) s += taps[k] * x[idx];
    }
    out[o] = s;
  }
  return out;
};
