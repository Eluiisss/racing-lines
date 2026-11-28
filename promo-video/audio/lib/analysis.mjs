/**
 * Measurement helpers shared by analyze.mjs and mixdown.mjs ("verify without ears"):
 * FFT spectra, spectral centroid, dominant peaks, YIN pitch, band energy, transient length,
 * BS.1770-4 loudness (LUFS) and 4× oversampled true peak.
 */
import { sincTaps, gainToDb, highpass } from "./dsp.mjs";

export const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
export const fmtDb = (v, digits = 1) => (Number.isFinite(v) ? v.toFixed(digits) : "-inf");

/** In-place radix-2 complex FFT. */
export const fft = (re, im) => {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k;
        const b = a + half;
        const vr = re[b] * cr - im[b] * ci;
        const vi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - vr;
        im[b] = im[a] - vi;
        re[a] += vr;
        im[a] += vi;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
};

/** Hann-windowed magnitude spectrum of x[start .. start+size), zero-padded to fftSize. */
export const spectrum = (x, start, size, fftSize, sr) => {
  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  for (let i = 0; i < size; i++) {
    const k = start + i;
    const v = k >= 0 && k < x.length ? x[k] : 0;
    re[i] = v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)));
  }
  fft(re, im);
  const mags = new Float64Array(fftSize / 2 + 1);
  for (let i = 0; i < mags.length; i++) mags[i] = Math.hypot(re[i], im[i]);
  return { mags, binHz: sr / fftSize };
};

/** Strongest spectral peak inside [fmin, fmax] (parabolic interpolation on log-magnitude). */
export const dominantPeak = ({ mags, binHz }, fmin = 20, fmax = 20000) => {
  const lo = Math.max(1, Math.floor(fmin / binHz));
  const hi = Math.min(mags.length - 2, Math.ceil(fmax / binHz));
  let best = lo;
  for (let i = lo; i <= hi; i++) if (mags[i] > mags[best]) best = i;
  const a = Math.log(mags[best - 1] + 1e-12);
  const b = Math.log(mags[best] + 1e-12);
  const c = Math.log(mags[best + 1] + 1e-12);
  const denom = a - 2 * b + c;
  const off = denom !== 0 ? (0.5 * (a - c)) / denom : 0;
  return { freq: (best + clampOff(off)) * binHz, mag: mags[best] };
};
const clampOff = (o) => Math.max(-0.5, Math.min(0.5, o));

/** Spectral centroid (magnitude-weighted) between fmin and fmax. */
export const centroid = ({ mags, binHz }, fmin = 20, fmax = 20000) => {
  let num = 0;
  let den = 0;
  const lo = Math.max(1, Math.floor(fmin / binHz));
  const hi = Math.min(mags.length - 1, Math.ceil(fmax / binHz));
  for (let i = lo; i <= hi; i++) {
    num += i * binHz * mags[i];
    den += mags[i];
  }
  return den > 0 ? num / den : 0;
};

/** Fraction of spectral power inside [f0, f1]. */
export const bandShare = ({ mags, binHz }, f0, f1) => {
  let inBand = 0;
  let total = 0;
  for (let i = 1; i < mags.length; i++) {
    const f = i * binHz;
    const p = mags[i] * mags[i];
    total += p;
    if (f >= f0 && f <= f1) inBand += p;
  }
  return total > 0 ? inBand / total : 0;
};

/**
 * YIN fundamental estimate on x[start .. start+W) (cumulative-mean-normalised difference,
 * absolute threshold, parabolic refinement). Returns { f0, aperiodicity } or null.
 */
export const yin = (x, start, W, sr, fmin, fmax, threshold = 0.2) => {
  const tauMin = Math.max(2, Math.floor(sr / fmax));
  const tauMax = Math.ceil(sr / fmin);
  if (start < 0 || start + W + tauMax + 1 > x.length) return null;
  const d = new Float64Array(tauMax + 2);
  for (let tau = 1; tau <= tauMax + 1; tau++) {
    let s = 0;
    for (let j = 0; j < W; j++) {
      const diff = x[start + j] - x[start + j + tau];
      s += diff * diff;
    }
    d[tau] = s;
  }
  const dn = new Float64Array(tauMax + 2);
  dn[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax + 1; tau++) {
    run += d[tau];
    dn[tau] = run > 0 ? (d[tau] * tau) / run : 1;
  }
  let est = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (dn[tau] < threshold) {
      while (tau + 1 <= tauMax && dn[tau + 1] < dn[tau]) tau++;
      est = tau;
      break;
    }
  }
  if (est < 0) {
    let best = Infinity;
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (dn[tau] < best) {
        best = dn[tau];
        est = tau;
      }
    }
  }
  const a = dn[est - 1];
  const b = dn[est];
  const c = dn[est + 1];
  const denom = a - 2 * b + c;
  const off = denom !== 0 ? clampOff((0.5 * (a - c)) / denom) : 0;
  return { f0: sr / (est + off), aperiodicity: b };
};

/** Peak-hold envelope (|x| with exponential release) in dB re full scale, one value per sample. */
export const envelope = (x, sr, releaseMs = 1) => {
  const out = new Float64Array(x.length);
  const c = Math.exp(-1 / ((releaseMs / 1000) * sr));
  let e = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    e = a > e ? a : e * c;
    out[i] = e;
  }
  return out;
};

/**
 * Transient events: local envelope maxima within `rangeDb` of the clip peak, at least `gapMs`
 * apart. For each: time, level, and length until the envelope falls `dropDb` below its own peak.
 */
export const transients = (x, sr, { rangeDb = 24, gapMs = 6, dropDb = 20 } = {}) => {
  const env = envelope(x, sr, 0.3);
  let p = 0;
  for (let i = 0; i < env.length; i++) p = Math.max(p, env[i]);
  const floor = p * Math.pow(10, -rangeDb / 20);
  const gap = Math.round((gapMs / 1000) * sr);
  const events = [];
  let i = 0;
  while (i < env.length) {
    if (env[i] >= floor) {
      // climb to the local max within the next `gap` samples
      let m = i;
      for (let k = i; k < Math.min(env.length, i + gap); k++) if (env[k] > env[m]) m = k;
      const target = env[m] * Math.pow(10, -dropDb / 20);
      let e = m;
      while (e < env.length && env[e] > target) e++;
      events.push({ t: m / sr, level: env[m], lengthMs: ((e - i) / sr) * 1000 });
      i = Math.max(e, m + gap);
    } else {
      i++;
    }
  }
  return events;
};

/* ------------------------------------------------------------------------------------------ */
/* Loudness (ITU-R BS.1770-4 / EBU R128) at 48 kHz                                              */
/* ------------------------------------------------------------------------------------------ */

const K_STAGES = [
  // Pre-filter (high shelf, +4 dB above ~1.5 kHz)
  { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [-1.69065929318241, 0.73248077421585] },
  // RLB weighting (high-pass ~38 Hz)
  { b: [1.0, -2.0, 1.0], a: [-1.99004745483398, 0.99007225036621] },
];

const kWeighted = (x) => {
  let y = Float64Array.from(x);
  for (const { b, a } of K_STAGES) {
    const out = new Float64Array(y.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) {
      const v = b[0] * y[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
      x2 = x1; x1 = y[i];
      y2 = y1; y1 = v;
      out[i] = v;
    }
    y = out;
  }
  return y;
};

const phoneSpeaker = (x) => highpass(Float64Array.from(x), 300, 4, 48000);

/**
 * Loudness of a (mono or stereo) programme at 48 kHz:
 *  integrated (gated), max momentary (400 ms), max short-term (3 s), and the momentary curve.
 */
export const loudness = (channels, sr = 48000, { phone = false } = {}) => {
  // phone = true: approximate a phone speaker first (4th-order high-pass at 300 Hz), then K-weight
  const pre = phone ? channels.map((ch) => phoneSpeaker(ch)) : channels;
  const kw = pre.map(kWeighted);
  const n = kw[0].length;
  const sq = new Float64Array(n);
  for (const ch of kw) for (let i = 0; i < n; i++) sq[i] += ch[i] * ch[i];
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + sq[i];
  const meanSq = (from, len) => {
    const a = Math.max(0, from);
    const b = Math.min(n, from + len);
    return b > a ? (prefix[b] - prefix[a]) / len : 0;
  };
  const toL = (z) => (z > 0 ? -0.691 + 10 * Math.log10(z) : -Infinity);
  const hop = Math.round(0.1 * sr);
  const mLen = Math.round(0.4 * sr);
  const sLen = Math.round(3 * sr);
  const blocks = [];
  const momentary = [];
  let mMax = -Infinity;
  let sMax = -Infinity;
  for (let s = 0; s + mLen <= n; s += hop) {
    const z = meanSq(s, mLen);
    blocks.push(z);
    const l = toL(z);
    momentary.push({ t: s / sr, lufs: l });
    if (l > mMax) mMax = l;
  }
  for (let s = 0; s + sLen <= n; s += hop) sMax = Math.max(sMax, toL(meanSq(s, sLen)));
  const abs = blocks.filter((z) => toL(z) > -70);
  let integrated = -Infinity;
  if (abs.length) {
    const rel = toL(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
    const gated = abs.filter((z) => toL(z) > rel);
    if (gated.length) integrated = toL(gated.reduce((a, b) => a + b, 0) / gated.length);
  }
  return { integrated, momentaryMax: mMax, shortTermMax: sMax, momentary };
};

/** 4× oversampled true peak (dBTP) of a channel. */
export const truePeakDb = (x) => {
  const L = 4;
  const taps = sincTaps(L * 24 + 1, 0.5 / L);
  for (let i = 0; i < taps.length; i++) taps[i] *= L;
  const half = (taps.length - 1) / 2;
  let p = 0;
  for (let m = 0; m < x.length * L; m++) {
    let s = 0;
    // y[m] = Σ_k h[k] · up[m + half − k], up[j] = x[j/L] when j % L == 0
    const base = m + half;
    let k = base % L;
    for (; k < taps.length; k += L) {
      const j = (base - k) / L;
      if (j >= 0 && j < x.length) s += taps[k] * x[j];
    }
    const a = Math.abs(s);
    if (a > p) p = a;
  }
  return gainToDb(p);
};
