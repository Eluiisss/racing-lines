/**
 * The four engines of scene 3, each "the car being drawn, firing up". Physical-ish model from
 * lib/engine.mjs: rpm(t) integrated into crank angle, one exhaust pulse per firing (per-cylinder
 * gain/angle offsets + per-cycle jitter), exhaust waveguide + resonators, saturation, and the
 * engine-specific layers (starter, fan, intake roar, turbo, blow-off, limiter, overrun crackle).
 *
 * Firing frequency = rpm/60 · cylinders/2 (4-stroke):
 *   Beetle flat-four   900 → 3,000 rpm  →  30 → 100 Hz   (boxy, uneven putt-putt, LP ~1.5 kHz)
 *   AE86 inline-4    2,500 → 7,600 rpm  →  83 → 253 Hz   (raspy, induction roar, overrun crackle)
 *   Ford GT V6       2,000 → 6,250 rpm  → 100 → 312 Hz   (deep uneven grumble, turbo whistle, pssh)
 *   Valkyrie V12     6,000 → 11,000 rpm → 600 → 1,100 Hz (shrill scream, held on the limiter)
 *
 * Each clip is rendered exactly as long as its cue window (clips/index.mjs ENGINE_WINDOW) and bakes a
 * 5 ms raised-cosine fade ending on its last sample. The cues apply no volume fade (@remotion/media
 * would evaluate it as a per-frame staircase), so the engine runs right up to the picture cut and the
 * cut-shutter on the next frame masks the stop — no near-silent gap before each cut.
 */
import { EASE, Biquad, biquad, butter, clamp, cosRamp, keyframes, lerp, smoothstep } from "../lib/dsp.mjs";
import {
  ENGINE_SR, activity, additiveSaw, crank, drive, noiseBand, pipe, renderPulses, resonate, starter, sumLayers,
  toOutputRate, unitPeak, whiteBuf,
} from "../lib/engine.mjs";

const fs = ENGINE_SR;
const hp = (x, f, order = 2) => butter(x, "highpass", f, order, fs);
const lp = (x, f, order = 2) => butter(x, "lowpass", f, order, fs);

/** Shared finishing: pulse train (+ turbulence) → exhaust pipes → resonators → tone → saturation. */
const exhaust = (n, rng, events, { noiseMix, pipes, bands, direct, hpHz, lpHz, lpOrder = 2, driveAmt, lowShelf }) => {
  const { pulse, turb } = renderPulses(n, fs, events);
  const noise = whiteBuf(n, rng.fork("exhaust-noise"));
  let x = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = pulse[i] + noiseMix * turb[i] * noise[i];
  for (const p of pipes) x = pipe(x, fs, p);
  x = resonate(x, fs, { direct, bands });
  hp(x, hpHz);
  if (lpHz) lp(x, lpHz, lpOrder);
  // trade sub weight for mid-range before the saturator (phone speakers stop at ~300 Hz)
  if (lowShelf) biquad(x, "lowshelf", lowShelf.f, 0.7, lowShelf.db, { sr: fs });
  drive(x, driveAmt);
  return { y: x, pulse };
};

/* ------------------------------------------------------------------------------------------ */
/* 1963 VW Beetle 1200 — air-cooled flat-four                                                   */
/* ------------------------------------------------------------------------------------------ */
export const engineBeetle = (rng, { length }) => {
  const n = Math.round(length * fs);
  const CATCH = 0.215;
  const CRANK = 330; // rpm while cranking → 2 compressions/rev = 11 Hz
  const run = keyframes([
    [CATCH, CRANK],
    [0.3, 1250, EASE.out(2.2)], // catches and flares
    [0.42, 880, EASE.smooth], // settles to idle (~29 Hz firing)
    [0.5, 905, EASE.smooth],
    [0.615, 3000, EASE.in(1.35)], // throttle blip
    [0.8, 1080, EASE.out(2.4)],
    [1.2, 960, EASE.smooth],
  ]);
  const thr = keyframes([
    [0, 0.12], [CATCH, 0.12], [CATCH + 0.03, 0.35, EASE.linear], [0.4, 0.08], [0.488, 0.08],
    [0.515, 1, EASE.linear], [0.565, 1], [0.585, 0, EASE.linear], [0.72, 0], [0.78, 0.09],
  ]);
  const rpmAt = (t, thDeg) => {
    if (t < CATCH) {
      const spin = smoothstep((t - 0.006) / 0.045);
      return CRANK * (0.2 + 0.8 * spin) * (1 - 0.22 * Math.cos((2 * thDeg * Math.PI) / 180));
    }
    return run(t);
  };
  // Firing order 1-4-3-2. The heater-box exhaust gives each pipe its own length → uneven pulses.
  const cylinders = [
    { cyl: 1, angle: 0, gain: 1.0, offset: 0 },
    { cyl: 4, angle: 180, gain: 0.8, offset: 7 },
    { cyl: 3, angle: 360, gain: 0.92, offset: -3 },
    { cyl: 2, angle: 540, gain: 0.74, offset: 10 },
  ];
  const { rpm, events } = crank({ n, fs, rpmAt, cylinders, theta0: 95 });
  const er = rng.fork("events");
  for (const ev of events) {
    const r = ev.rpm;
    if (ev.t < CATCH) {
      // compression only: a soft broad chug on every stroke
      Object.assign(ev, { amp: 0.2 * ev.gain, rise: 0.004, decay: 0.016, namp: 0.025, ndecay: 0.01 });
      continue;
    }
    const th = thr(ev.t);
    const first = ev.t < CATCH + 0.05;
    const weak = r < 1300 && er.uni() < 0.06 ? 0.35 : 1; // the odd lazy putt at idle
    const jitter = 1 + er.gauss() * (r < 1500 ? 0.11 : 0.05);
    const amp = ev.gain * (0.3 + 0.7 * Math.pow(th, 0.6)) * jitter * weak * (first ? 1.4 : 1);
    Object.assign(ev, {
      amp,
      rise: 0.00045 * (1.25 - 0.45 * th),
      decay: clamp(0.0028 * Math.sqrt(900 / r), 0.0011, 0.0035),
      namp: 0.5 * amp,
      ndecay: clamp(0.0039 * Math.sqrt(900 / r), 0.0015, 0.005),
    });
  }
  const { y } = exhaust(n, rng, events, {
    noiseMix: 0.4,
    pipes: [{ freq: 150, g: 0.5, damp: 1800, sign: -1 }], // short pea-shooter pipes: hollow odd series
    direct: 0.2,
    bands: [
      { f: 110, q: 1.4, g: 0.4 }, // body boom
      { f: 340, q: 2, g: 1.3 }, // the box — carries the putt-putt on small speakers
      { f: 820, q: 2.6, g: 0.6 }, // tinny muffler can
      { f: 1250, q: 3, g: 0.25 },
    ],
    hpHz: 40,
    lpHz: 1550, // boxy
    lpOrder: 2,
    lowShelf: { f: 150, db: -8 }, // energy above 300 Hz so the Beetle survives a phone speaker
    driveAmt: 3.5,
  });
  // Cooling-fan whine (radiates from the shroud, not the tailpipe — added after the low-pass).
  const fan = additiveSaw(n, fs, {
    freqAt: (i) => (rpm[i] / 60) * 1.8 * 28,
    ampAt: (i) => Math.pow(clamp(rpm[i] / 3000, 0, 1.2), 1.5) * (i / fs > CATCH ? 1 : 0.15),
    harmonics: 2,
    tilt: 2,
  });
  // Valve-train clatter: tiny ticks around every firing (air-cooled, no water jacket to hide it).
  const clatter = new Float64Array(n);
  const cr = rng.fork("clatter");
  for (const ev of events) {
    if (ev.t < CATCH) continue;
    for (let k = 0; k < 2; k++) {
      const t = ev.t + cr.range(0.002, 0.012);
      const i0 = Math.round(t * fs);
      clatter[i0] += cr.range(0.3, 1) * (cr.uni() < 0.5 ? -1 : 1);
    }
  }
  const cbq = new Biquad("bandpass", 3100, 2.2, 0, fs);
  for (let i = 0; i < n; i++) clatter[i] = cbq.process(clatter[i]);
  // whineHz is the unloaded figure: compression drag pulls the average whine down to ~250 Hz.
  const st = starter(n, fs, rng.fork("starter"), { rpm, crankRef: CRANK, whineHz: 262, off: CATCH, amp: 1 });
  const out = sumLayers(n, [
    [unitPeak(y), 1],
    [unitPeak(fan), 0.025],
    [unitPeak(clatter), 0.12],
    [unitPeak(st), 0.32],
  ]);
  return [toOutputRate(out)];
};

/* ------------------------------------------------------------------------------------------ */
/* 1983 Toyota AE86 — 4A-GE twin-cam inline-4                                                   */
/* ------------------------------------------------------------------------------------------ */
export const engineAE86 = (rng, { length }) => {
  const n = Math.round(length * fs);
  const CATCH = 0.068;
  const CRANK = 260;
  const OFF = 0.56; // throttle snaps shut at the top
  const run = keyframes([
    [CATCH, CRANK],
    [0.145, 2500, EASE.out(2)],
    [0.165, 2560, EASE.smooth],
    [0.52, 7600, (x) => 0.55 * x + 0.45 * smoothstep(x)], // sharp, eager rev
    [OFF, 7640, EASE.smooth],
    [0.86, 5000, EASE.out(1.7)], // overrun
  ]);
  const thr = keyframes([
    [0, 0.15], [CATCH, 0.15], [0.085, 0.6, EASE.linear], [0.135, 0.6], [0.16, 1, EASE.linear],
    [OFF - 0.006, 1], [OFF + 0.006, 0, EASE.linear],
  ]);
  const rpmAt = (t, thDeg) => {
    if (t < CATCH) {
      const spin = smoothstep((t - 0.004) / 0.03);
      return CRANK * (0.3 + 0.7 * spin) * (1 - 0.15 * Math.cos((2 * thDeg * Math.PI) / 180));
    }
    return run(t);
  };
  // Firing order 1-3-4-2, 4-2-1 header: nearly even pulses.
  const cylinders = [
    { cyl: 1, angle: 0, gain: 1.0, offset: 0 },
    { cyl: 3, angle: 180, gain: 0.95, offset: 1.5 },
    { cyl: 4, angle: 360, gain: 0.98, offset: -1 },
    { cyl: 2, angle: 540, gain: 0.93, offset: 2 },
  ];
  const { rpm, events } = crank({ n, fs, rpmAt, cylinders, theta0: 150 });
  const er = rng.fork("events");
  for (const ev of events) {
    const r = ev.rpm;
    if (ev.t < CATCH) {
      Object.assign(ev, { amp: 0.18 * ev.gain, rise: 0.003, decay: 0.012, namp: 0.02, ndecay: 0.008 });
      continue;
    }
    const th = thr(ev.t);
    const jitter = 1 + er.gauss() * 0.05;
    if (th < 0.05) {
      // overrun: closed throttle, weak pumping pulses
      Object.assign(ev, { amp: 0.17 * ev.gain * (1 + er.gauss() * 0.15), rise: 0.0003, decay: 0.0009, namp: 0.06, ndecay: 0.0012 });
      continue;
    }
    const amp = ev.gain * (0.2 + 0.8 * Math.pow(th, 0.7)) * jitter;
    Object.assign(ev, {
      amp,
      rise: 0.00012 + 0.0001 * (1 - th),
      decay: clamp(0.0011 * Math.pow(2500 / r, 0.6), 0.00035, 0.0014),
      namp: amp * 0.9 * (0.5 + 0.5 * th),
      ndecay: clamp(0.002 * Math.pow(2500 / r, 0.6), 0.0006, 0.0025),
    });
  }
  // Overrun crackle: unburnt fuel popping in the hot exhaust.
  const cr = rng.fork("crackle");
  let tp = 0.605;
  while (tp < 0.79) {
    const a = cr.range(0.3, 0.6);
    events.push({ t: tp, amp: a, rise: 0.00006, decay: 0.0006, namp: a * 1.3, ndecay: 0.0025 });
    tp += cr.range(0.022, 0.05);
  }
  events.sort((a, b) => a.t - b.t);
  const { y, pulse } = exhaust(n, rng, events, {
    noiseMix: 0.55,
    pipes: [
      { freq: 230, g: 0.45, damp: 3500, sign: -1 }, // primaries (quarter-wave)
      { freq: 118, g: 0.25, damp: 1600, sign: 1 }, // collector + system
    ],
    direct: 0.38,
    bands: [
      { f: 420, q: 2, g: 0.6 },
      { f: 1150, q: 2.5, g: 0.6 },
      { f: 2400, q: 3, g: 0.42 }, // rasp
      { f: 3600, q: 4, g: 0.2 },
    ],
    hpHz: 45,
    lpHz: 6500,
    driveAmt: 2.2,
  });
  // Induction roar: 1–3 kHz, follows throttle and revs, pulsing with the intake strokes.
  const act = activity(pulse, fs, 600);
  const roarAmp = (i) => {
    const t = i / fs;
    return Math.pow(thr(t), 1.2) * Math.pow(clamp(rpm[i] / 7600, 0, 1), 1.6) * (0.55 + 0.45 * act[i]);
  };
  const roar = sumLayers(n, [
    [noiseBand(n, fs, rng.fork("roar1"), { freqAt: () => 1300, q: 1.2, ampAt: roarAmp }), 1],
    [noiseBand(n, fs, rng.fork("roar2"), { freqAt: () => 2600, q: 1.5, ampAt: roarAmp }), 0.7],
  ]);
  // Cam-belt whine: faint, high, rpm-locked.
  const whine = additiveSaw(n, fs, {
    freqAt: (i) => (rpm[i] / 60) * 11.5,
    ampAt: (i) => Math.pow(clamp(rpm[i] / 7600, 0, 1), 2),
    harmonics: 1,
  });
  const st = starter(n, fs, rng.fork("starter"), { rpm, crankRef: CRANK, whineHz: 310, off: CATCH, amp: 1 });
  const out = sumLayers(n, [
    [unitPeak(y), 1],
    [unitPeak(roar), 0.36],
    [unitPeak(whine), 0.012],
    [unitPeak(st), 0.26],
  ]);
  return [toOutputRate(out)];
};

/* ------------------------------------------------------------------------------------------ */
/* 2017 Ford GT — 3.5 twin-turbo EcoBoost V6                                                    */
/* ------------------------------------------------------------------------------------------ */
export const engineFordGT = (rng, { length }) => {
  const n = Math.round(length * fs);
  const WOT = 0.06;
  const OFF = 0.555;
  const run = keyframes([
    [0, 1960],
    [WOT + 0.03, 2050, EASE.smooth],
    [0.53, 6250, (x) => 0.35 * x + 0.65 * EASE.in(1.5)(x)], // boost builds → pulls harder up top
    [OFF + 0.01, 6270, EASE.smooth],
    [0.86, 4250, EASE.out(1.6)],
  ]);
  const thr = keyframes([[0, 0.14], [WOT, 0.14], [WOT + 0.025, 1, EASE.linear], [OFF - 0.005, 1], [OFF + 0.008, 0, EASE.linear]]);
  // Firing order 1-4-2-5-3-6 (banks alternate). Each bank feeds its own turbo and pipe:
  // bank B a touch weaker and later → a 1.5-order (half-firing-rate) grumble.
  const cylinders = [
    { cyl: 1, angle: 0, gain: 1.0, offset: 0, bank: 0 },
    { cyl: 4, angle: 120, gain: 0.82, offset: 6, bank: 1 },
    { cyl: 2, angle: 240, gain: 0.97, offset: -1, bank: 0 },
    { cyl: 5, angle: 360, gain: 0.8, offset: 5, bank: 1 },
    { cyl: 3, angle: 480, gain: 1.0, offset: 1, bank: 0 },
    { cyl: 6, angle: 600, gain: 0.84, offset: 7, bank: 1 },
  ];
  const { rpm, events } = crank({ n, fs, rpmAt: (t) => run(t), cylinders, theta0: 40 });
  const er = rng.fork("events");
  for (const ev of events) {
    const r = ev.rpm;
    const th = thr(ev.t);
    const jitter = 1 + er.gauss() * 0.07;
    if (th < 0.05) {
      Object.assign(ev, { amp: 0.22 * ev.gain * jitter, rise: 0.0005, decay: 0.0016, namp: 0.08, ndecay: 0.002 });
      continue;
    }
    const amp = ev.gain * (0.3 + 0.7 * Math.pow(th, 0.6)) * jitter;
    Object.assign(ev, {
      amp,
      rise: 0.00035,
      decay: clamp(0.0018 * Math.sqrt(2000 / r), 0.0006, 0.0022),
      namp: 0.7 * amp,
      ndecay: clamp(0.0036 * Math.sqrt(2000 / r), 0.0012, 0.0045),
    });
  }
  const { y } = exhaust(n, rng, events, {
    noiseMix: 0.4,
    pipes: [{ freq: 85, g: 0.4, damp: 900, sign: 1 }],
    direct: 0.32,
    bands: [
      { f: 95, q: 1.2, g: 0.55 },
      { f: 240, q: 2, g: 0.8 },
      { f: 520, q: 2.5, g: 0.8 }, // the grumble you still hear on a phone
      { f: 1300, q: 3, g: 0.45 },
    ],
    hpHz: 32,
    lpHz: 3200, // the turbines swallow the sharp edges
    lpOrder: 4,
    driveAmt: 2.3,
  });
  // Turbine speed: spools up behind the revs, spins down slowly after the throttle closes.
  const target = new Float64Array(n);
  for (let i = 0; i < n; i++) target[i] = thr(i / fs) * Math.pow(clamp((rpm[i] - 1900) / 4350, 0, 1), 0.85);
  const spin = new Float64Array(n);
  const boost = new Float64Array(n);
  let s = 0;
  let b = 0;
  const cUp = Math.exp(-1 / (0.09 * fs));
  const cDown = Math.exp(-1 / (0.55 * fs));
  const cbUp = Math.exp(-1 / (0.12 * fs));
  const cbDown = Math.exp(-1 / (0.03 * fs));
  for (let i = 0; i < n; i++) {
    s = target[i] + (s - target[i]) * (target[i] > s ? cUp : cDown);
    b = target[i] + (b - target[i]) * (target[i] > b ? cbUp : cbDown);
    spin[i] = s;
    boost[i] = b;
  }
  // Twin whistles, slightly detuned: ~3 → 8 kHz with turbine speed.
  const whistleF = (i) => 2900 + 6000 * spin[i];
  const whistleA = (i) => Math.pow(spin[i], 1.5) * (0.35 + 0.65 * boost[i]);
  const whistle = sumLayers(n, [
    [additiveSaw(n, fs, { freqAt: (i) => whistleF(i) * 0.992, ampAt: whistleA, harmonics: 1 }), 1],
    [additiveSaw(n, fs, { freqAt: (i) => whistleF(i) * 1.009, ampAt: whistleA, harmonics: 1, phase: 1.3 }), 0.8],
  ]);
  const whoosh = noiseBand(n, fs, rng.fork("whoosh"), { freqAt: (i) => 1500 + 1500 * spin[i], q: 0.8, ampAt: (i) => boost[i] * boost[i] });
  // Blow-off "pssh" as the throttle closes, then compressor-surge flutter.
  const TB = OFF + 0.012;
  const pssh = noiseBand(n, fs, rng.fork("pssh"), {
    freqAt: (i) => lerp(5200, 3600, clamp((i / fs - TB) / 0.15, 0, 1)),
    q: 0.6,
    ampAt: (i) => {
      const t = i / fs - TB;
      if (t < 0) return 0;
      return cosRamp(t / 0.004) * (t < 0.02 ? 1 : Math.exp(-(t - 0.02) / 0.045));
    },
  });
  hp(pssh, 1800, 4);
  const fl = rng.fork("flutter");
  const flutterGate = new Float64Array(n);
  {
    let t = TB + 0.022;
    while (t < 0.79) {
      const rate = lerp(24, 15, clamp((t - TB) / 0.22, 0, 1));
      const a = Math.exp(-(t - TB) / 0.09) * fl.range(0.7, 1);
      const i0 = Math.round(t * fs);
      const len = Math.round(0.016 * fs);
      for (let j = 0; j < len && i0 + j < n; j++) {
        const x = j / fs;
        flutterGate[i0 + j] += a * cosRamp(x / 0.0012) * Math.exp(-x / 0.0055);
      }
      t += (1 / rate) * fl.range(0.92, 1.08);
    }
  }
  const flutter = sumLayers(n, [
    [noiseBand(n, fs, rng.fork("fl1"), { freqAt: () => 650, q: 1.3, ampAt: (i) => flutterGate[i] }), 1],
    [noiseBand(n, fs, rng.fork("fl2"), { freqAt: () => 1500, q: 2, ampAt: (i) => flutterGate[i] }), 0.6],
  ]);
  const out = sumLayers(n, [
    [unitPeak(y), 1],
    [unitPeak(whistle), 0.085],
    [unitPeak(whoosh), 0.07],
    [unitPeak(pssh), 0.42],
    [unitPeak(flutter), 0.28],
  ]);
  return [toOutputRate(out)];
};

/* ------------------------------------------------------------------------------------------ */
/* 2021 Aston Martin Valkyrie AMR Pro — Cosworth 6.5 V12, 11,000 rpm                            */
/* ------------------------------------------------------------------------------------------ */
export const engineValkyrie = (rng, { length }) => {
  const n = Math.round(length * fs);
  const LIMIT = 11000;
  const T_LIM = 0.38;
  const LIM_HZ = 15; // limiter flutter
  // Limiter: fuel cut for ~38% of each 66.7 ms cycle once the needle hits 11,000.
  const cutAt = (t) => t >= T_LIM && ((t - T_LIM) * LIM_HZ) % 1 < 0.38;
  const dip = new Float64Array(n);
  {
    let d = 0;
    const cIn = Math.exp(-1 / (0.009 * fs));
    const cOut = Math.exp(-1 / (0.012 * fs));
    for (let i = 0; i < n; i++) {
      const tgt = cutAt(i / fs) ? 1 : 0;
      d = tgt + (d - tgt) * (tgt > d ? cIn : cOut);
      dip[i] = d;
    }
  }
  const rise = (t) => {
    const x = clamp(t / T_LIM, 0, 1);
    const pick = smoothstep(t / 0.025); // throttle slaps open
    return 6000 + 5000 * (1.35 * x - 0.35 * x * x) * (0.6 + 0.4 * pick);
  };
  const rpmAt = (t) => (t < T_LIM ? rise(t) : LIMIT - 240 * dip[clamp(Math.round(t * fs), 0, n - 1)]);
  // Even 60° firing, banks alternate (1-7-5-11-3-9-6-12-2-8-4-10).
  const order = [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10];
  const vr = rng.fork("cyl");
  const cylinders = order.map((c, k) => ({
    cyl: c,
    angle: k * 60,
    bank: c <= 6 ? 0 : 1,
    gain: (c <= 6 ? 1 : 0.95) * (1 + vr.bi() * 0.03),
    offset: vr.bi() * 0.8,
  }));
  const { rpm, events } = crank({ n, fs, rpmAt, cylinders, theta0: 10 });
  const er = rng.fork("events");
  for (const ev of events) {
    if (cutAt(ev.t)) {
      Object.assign(ev, { amp: 0.06 * ev.gain, rise: 0.0002, decay: 0.0005, namp: 0.015, ndecay: 0.0005 });
      continue;
    }
    const amp = ev.gain * (1 + er.gauss() * 0.025);
    Object.assign(ev, {
      amp,
      rise: 0.00005,
      decay: clamp(0.00045 * Math.pow(6000 / ev.rpm, 0.6), 0.0002, 0.0005),
      namp: 0.5 * amp,
      ndecay: clamp(0.00055 * Math.pow(6000 / ev.rpm, 0.6), 0.00025, 0.0006),
    });
  }
  const { y, pulse } = exhaust(n, rng, events, {
    noiseMix: 0.4,
    pipes: [{ freq: 550, g: 0.35, damp: 6000, sign: 1 }],
    direct: 0.6,
    bands: [
      { f: 1150, q: 2, g: 0.5 },
      { f: 2300, q: 2.5, g: 0.45 },
      { f: 3500, q: 3, g: 0.35 },
      { f: 5200, q: 3, g: 0.2 },
    ],
    hpHz: 120,
    lpHz: 11000,
    driveAmt: 2.6,
  });
  // Roof airbox scream: band noise pulsing with the induction strokes.
  const act = activity(pulse, fs, 1500);
  const scream = noiseBand(n, fs, rng.fork("airbox"), {
    freqAt: (i) => 2600 + 900 * clamp((rpm[i] - 6000) / 5000, 0, 1),
    q: 1.8,
    ampAt: (i) => (0.4 + 0.6 * act[i]) * (cutAt(i / fs) ? 0.25 : 1),
  });
  // Straight-cut gear whine, faint.
  const gears = additiveSaw(n, fs, { freqAt: (i) => (rpm[i] / 60) * 23, ampAt: () => 1, harmonics: 1 });
  const out = sumLayers(n, [
    [unitPeak(y), 1],
    [unitPeak(scream), 0.16],
    [unitPeak(gears), 0.012],
  ]);
  return [toOutputRate(out)];
};
