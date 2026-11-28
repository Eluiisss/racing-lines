/**
 * Engine synthesis kit (oversampled ×4, then decimated to 48 kHz with a linear-phase FIR).
 *
 * Model, per engine:
 *   rpm(t) ──∫──▶ crank angle θ (4-stroke cycle = 720°) ──▶ firing events (sub-sample timing,
 *   per-cylinder angle offsets/gains, per-cycle jitter, misfires/limiter cuts)
 *   events ──▶ exhaust pressure pulses  amp·(1−e^{−x/rise})·e^{−x/decay}  (+ turbulence envelope × noise)
 *          ──▶ exhaust pipe waveguide (feedback comb with in-loop damping) ──▶ body/muffler resonators
 *          ──▶ tone filters ──▶ tanh saturation ──▶ + intake / mechanical / starter / turbo layers
 */
import { SR, TAU, Biquad, SVF, biquad, butter, clamp, decimate, cosRamp, peak, scale, whiteBuf } from "./dsp.mjs";

export const OS = 4;
export const ENGINE_SR = SR * OS;

/**
 * Integrates rpm into crank angle and collects firing-angle crossings.
 *  - rpmAt(t, thetaDeg) → rpm (may depend on θ, e.g. compression loading the starter)
 *  - cylinders: [{ cyl, angle (nominal, 0–720°), gain?, offset? (deg), bank? }]
 * Returns { rpm, theta, events: [{ t, cyl, gain, bank, cycle, rpm }] }.
 */
export const crank = ({ n, fs = ENGINE_SR, rpmAt, cylinders, theta0 = 0 }) => {
  const table = cylinders
    .map((c) => ({ ...c, a: ((((c.angle + (c.offset ?? 0)) % 720) + 720) % 720) }))
    .sort((p, q) => p.a - q.a);
  const rpm = new Float64Array(n);
  const theta = new Float64Array(n);
  const events = [];
  let th = theta0;
  let base = Math.floor(th / 720) * 720;
  let j = 0;
  while (j < table.length && base + table[j].a <= th) j++;
  if (j === table.length) {
    j = 0;
    base += 720;
  }
  for (let i = 0; i < n; i++) {
    const t = i / fs;
    const r = Math.max(0, rpmAt(t, th));
    rpm[i] = r;
    theta[i] = th;
    const d = (r * 6) / fs; // degrees advanced during this sample
    while (d > 0 && base + table[j].a <= th + d) {
      const a = base + table[j].a;
      const c = table[j];
      events.push({
        t: (i + (a - th) / d) / fs,
        cyl: c.cyl,
        gain: c.gain ?? 1,
        bank: c.bank ?? 0,
        cycle: Math.round(base / 720),
        rpm: r,
      });
      j++;
      if (j === table.length) {
        j = 0;
        base += 720;
      }
    }
    th += d;
  }
  return { rpm, theta, events };
};

/**
 * Exhaust pressure pulses. Each event { t, amp, rise, decay, namp?, ndecay? } adds a peak-normalised
 * pulse amp·(1−e^{−x/rise})·e^{−x/decay} to `pulse` and a turbulence envelope to `turb`
 * (multiplied with noise by the caller). Pulses start at their exact sub-sample time.
 */
export const renderPulses = (n, fs, events) => {
  const pulse = new Float64Array(n);
  const turb = new Float64Array(n);
  for (const ev of events) {
    const amp = ev.amp ?? 0;
    const namp = ev.namp ?? 0;
    if (amp <= 0 && namp <= 0) continue;
    const { rise, decay } = ev;
    const ndecay = ev.ndecay ?? decay;
    const xs = rise * Math.log(1 + decay / rise);
    const pk = (1 - Math.exp(-xs / rise)) * Math.exp(-xs / decay);
    const a = amp / pk;
    const nr = rise * 0.6;
    const i0 = Math.max(0, Math.ceil(ev.t * fs));
    const i1 = Math.min(n, Math.ceil((ev.t + Math.max(decay, ndecay) * 10 + rise * 4) * fs));
    for (let i = i0; i < i1; i++) {
      const x = i / fs - ev.t;
      pulse[i] += a * (1 - Math.exp(-x / rise)) * Math.exp(-x / decay);
      turb[i] += namp * (1 - Math.exp(-x / nr)) * Math.exp(-x / ndecay);
    }
  }
  return { pulse, turb };
};

/**
 * Exhaust pipe as a damped feedback comb (fractional delay). sign=+1: resonances at k·freq;
 * sign=−1 (quarter-wave pipe): odd multiples of freq. `damp` = in-loop low-pass corner (Hz).
 */
export const pipe = (x, fs, { freq, g, damp = 3000, sign = 1 }) => {
  const delay = sign > 0 ? fs / freq : fs / (2 * freq);
  const size = Math.ceil(delay) + 4;
  const buf = new Float64Array(size);
  const out = new Float64Array(x.length);
  const c = Math.exp((-TAU * damp) / fs);
  let w = 0;
  let lp = 0;
  for (let i = 0; i < x.length; i++) {
    let r = w - delay;
    while (r < 0) r += size;
    const r0 = Math.floor(r);
    const fr = r - r0;
    const yd = buf[r0] * (1 - fr) + buf[(r0 + 1) % size] * fr;
    lp = yd + (lp - yd) * c;
    const y = x[i] + sign * g * lp;
    buf[w] = y;
    w = (w + 1) % size;
    out[i] = y;
  }
  return out;
};

/** Parallel band-pass resonators (body, muffler, airbox) + a direct path. */
export const resonate = (x, fs, { direct = 1, bands = [] }) => {
  const out = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i] * direct;
  for (const b of bands) {
    const f = new Biquad("bandpass", b.f, b.q, 0, fs);
    const g = b.g;
    for (let i = 0; i < x.length; i++) out[i] += f.process(x[i]) * g;
  }
  return out;
};

/** Smooth 0..1 "pulse activity" signal (rectified + low-passed pulse train), for intake AM etc. */
export const activity = (pulse, fs, hz = 500) => {
  const a = Float64Array.from(pulse, (v) => Math.abs(v));
  butter(a, "lowpass", hz, 2, fs);
  const p = peak(a) || 1;
  return scale(a, 1 / p);
};

/**
 * Noise through a (possibly moving) band, times a per-sample amplitude.
 *  freqAt(i) / ampAt(i) are called per sample (i = OS-rate index).
 */
export const noiseBand = (n, fs, rng, { freqAt, q = 1, ampAt, stages = 1 }) => {
  const out = new Float64Array(n);
  const svfs = Array.from({ length: stages }, () => new SVF(fs));
  let lastF = -1;
  for (let i = 0; i < n; i++) {
    const a = ampAt(i);
    const f = freqAt(i);
    if (Math.abs(f - lastF) > 0.5) {
      for (const s of svfs) s.set(f, q);
      lastF = f;
    }
    let v = rng.bi();
    for (const s of svfs) v = s.tick(v);
    out[i] = v * a;
  }
  return out;
};

/**
 * Band-limited saw-like oscillator with a per-sample frequency (Hz) and amplitude: Σ sin(kφ)/k.
 * Harmonics above 0.45·fs are dropped per sample (alias-free sweeps).
 */
export const additiveSaw = (n, fs, { freqAt, ampAt, harmonics = 10, tilt = 1, phase = 0 }) => {
  const out = new Float64Array(n);
  let ph = phase;
  for (let i = 0; i < n; i++) {
    const f = freqAt(i);
    const a = ampAt(i);
    if (a !== 0) {
      let s = 0;
      const kmax = Math.min(harmonics, Math.floor((0.45 * fs) / Math.max(1, f)));
      for (let k = 1; k <= kmax; k++) s += Math.sin(k * ph) / Math.pow(k, tilt);
      out[i] = s * a;
    }
    ph += (TAU * f) / fs;
    if (ph >= TAU) ph -= TAU;
  }
  return out;
};

/**
 * Starter motor: geared DC motor whine (fundamental follows crank speed, dips on every compression),
 * brush/gear noise, and a solenoid clack at engagement. After `off` the unloaded motor flares and
 * spins down quickly.
 */
export const starter = (n, fs, rng, { rpm, crankRef, whineHz, on = 0.004, off, amp = 1 }) => {
  const offI = Math.round(off * fs);
  const fLast = whineHz * (rpm[Math.max(0, offI - 1)] / crankRef);
  const freqAt = (i) => {
    if (i < offI) return whineHz * (rpm[i] / crankRef);
    const t = (i - offI) / fs;
    return fLast * (1 + 0.35 * (1 - Math.exp(-t / 0.025)));
  };
  const envAt = (i) => {
    const t = i / fs;
    if (t < on) return 0;
    const a = cosRamp((t - on) / 0.012);
    return t < off ? a : a * Math.exp(-(t - off) / 0.03);
  };
  const whine = additiveSaw(n, fs, { freqAt, ampAt: envAt, harmonics: 14, tilt: 0.9 });
  biquad(whine, "bandpass", 950, 0.6, 0, { sr: fs });
  biquad(whine, "lowpass", 3800, 0.7, 0, { sr: fs });
  // Brush + pinion gear noise, amplitude-modulated at half the armature whine (integrated phase).
  const armature = new Float64Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    armature[i] = 0.6 + 0.4 * Math.sin(ph);
    ph += (Math.PI * freqAt(i)) / fs;
    if (ph >= TAU) ph -= TAU;
  }
  const brush = noiseBand(n, fs, rng, {
    freqAt: () => 1900,
    q: 1.1,
    ampAt: (i) => envAt(i) * armature[i],
  });
  const out = new Float64Array(n);
  const pw = peak(whine) || 1;
  const pb = peak(brush) || 1;
  for (let i = 0; i < n; i++) out[i] = amp * ((0.8 * whine[i]) / pw + (0.14 * brush[i]) / pb);
  // geared motor in a bell housing: keep it a whirr, not a hiss
  butter(out, "lowpass", 2800, 4, fs);
  return out;
};

/** Gentle tanh saturation after normalising the peak to `inPeak`. */
export const drive = (x, amount, inPeak = 1) => {
  const p = peak(x) || 1;
  const g = inPeak / p;
  const norm = 1 / Math.tanh(amount);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(amount * x[i] * g) * norm;
  return x;
};

/** Sum layers (each scaled by its gain) into a new buffer. */
export const sumLayers = (n, layers) => {
  const out = new Float64Array(n);
  for (const [buf, g] of layers) {
    if (!buf || !g) continue;
    for (let i = 0; i < n; i++) out[i] += buf[i] * g;
  }
  return out;
};

/** Normalise a layer to unit peak (so layer gains are comparable). */
export const unitPeak = (x) => scale(x, 1 / (peak(x) || 1));

export const toOutputRate = (x) => decimate(x, OS);

export { whiteBuf, clamp };
