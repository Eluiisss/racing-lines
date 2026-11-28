/**
 * The engine speed you HEAR in each cut, for the on-screen tachometer.
 *
 * A read-only mirror of the rpm curves the engines are synthesised from (audio/clips/engines.mjs:
 * each engine's `run` keyframes, cranking model and the Valkyrie's rise + limiter), evaluated at
 * cut-local time t = f / 30 (each engine clip starts on its cut frame). The keyframe numbers below
 * MUST stay identical to engines.mjs — if an engine's rpm curve changes there, change it here.
 * (Loudness / timbre changes in engines.mjs do not affect this file.)
 *
 * The archive spec figures (3,600 / 6,600 / 6,250 / 11,000 rpm) are NOT the needle: they are the
 * note label and the target caret on the scale.
 */
import { FPS } from "../../timeline";

export type EngineId = "beetle" | "ae86" | "fordgt" | "valkyrie";

/* ---- audio/lib/dsp.mjs easing + keyframes, reproduced ---------------------------------------- */

type Ease = (x: number) => number;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smoothstep = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const cosRamp: Ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1));
const E = {
  smooth: smoothstep as Ease,
  in: (p: number): Ease => (x) => Math.pow(x, p),
  out: (p: number): Ease => (x) => 1 - Math.pow(1 - x, p),
};

/** [t, value, ease of the segment ENDING here (default raised cosine)]; holds outside the range. */
const keyframes = (points: [number, number, Ease?][]) => {
  const pts = points.map(([t, v, e]) => ({ t, v, e: e ?? cosRamp }));
  return (t: number) => {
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

/** Integrates the crank angle (degrees) for engines whose cranking rpm depends on it. */
const withCrank = (rpmAt: (t: number, thDeg: number) => number, theta0: number) => (t: number) => {
  const dt = 1 / 4000;
  let th = theta0;
  let r = rpmAt(0, th);
  for (let s = 0; s * dt < t; s++) {
    r = Math.max(0, rpmAt(s * dt, th));
    th += r * 6 * dt;
  }
  return Math.max(0, rpmAt(t, th));
};

/* ---- 1963 VW Beetle 1200 ----------------------------------------------------------------------- */
const BEETLE = (() => {
  const CATCH = 0.215;
  const CRANK = 330;
  const run = keyframes([
    [CATCH, CRANK],
    [0.3, 1250, E.out(2.2)],
    [0.42, 880, E.smooth],
    [0.5, 905, E.smooth],
    [0.615, 3000, E.in(1.35)],
    [0.8, 1080, E.out(2.4)],
    [1.2, 960, E.smooth],
  ]);
  return withCrank((t, thDeg) => {
    if (t < CATCH) {
      const spin = smoothstep((t - 0.006) / 0.045);
      return CRANK * (0.2 + 0.8 * spin) * (1 - 0.22 * Math.cos((2 * thDeg * Math.PI) / 180));
    }
    return run(t);
  }, 95);
})();

/* ---- 1983 Toyota AE86 4A-GE --------------------------------------------------------------------- */
const AE86 = (() => {
  const CATCH = 0.068;
  const CRANK = 260;
  const OFF = 0.56;
  const run = keyframes([
    [CATCH, CRANK],
    [0.145, 2500, E.out(2)],
    [0.165, 2560, E.smooth],
    [0.52, 7600, (x) => 0.55 * x + 0.45 * smoothstep(x)],
    [OFF, 7640, E.smooth],
    [0.86, 5000, E.out(1.7)],
  ]);
  return withCrank((t, thDeg) => {
    if (t < CATCH) {
      const spin = smoothstep((t - 0.004) / 0.03);
      return CRANK * (0.3 + 0.7 * spin) * (1 - 0.15 * Math.cos((2 * thDeg * Math.PI) / 180));
    }
    return run(t);
  }, 150);
})();

/* ---- 2017 Ford GT 3.5 EcoBoost V6 -------------------------------------------------------------- */
const FORD_GT = (() => {
  const WOT = 0.06;
  const OFF = 0.555;
  return keyframes([
    [0, 1960],
    [WOT + 0.03, 2050, E.smooth],
    [0.53, 6250, (x) => 0.35 * x + 0.65 * E.in(1.5)(x)],
    [OFF + 0.01, 6270, E.smooth],
    [0.86, 4250, E.out(1.6)],
  ]);
})();

/* ---- 2021 Valkyrie AMR Pro Cosworth V12 --------------------------------------------------------- */
const VALKYRIE = (() => {
  const LIMIT = 11000;
  const T_LIM = 0.38;
  const LIM_HZ = 15;
  const cutAt = (t: number) => t >= T_LIM && ((t - T_LIM) * LIM_HZ) % 1 < 0.38;
  const rise = (t: number) => {
    const x = clamp(t / T_LIM, 0, 1);
    const pick = smoothstep(t / 0.025);
    return 6000 + 5000 * (1.35 * x - 0.35 * x * x) * (0.6 + 0.4 * pick);
  };
  /** The limiter's fuel-cut envelope (one-pole attack 9 ms / release 12 ms), as engines.mjs. */
  const dipAt = (t: number) => {
    const dt = 1 / 8000;
    const cIn = Math.exp(-dt / 0.009);
    const cOut = Math.exp(-dt / 0.012);
    let d = 0;
    for (let s = 0; s * dt <= t; s++) {
      const tgt = cutAt(s * dt) ? 1 : 0;
      d = tgt + (d - tgt) * (tgt > d ? cIn : cOut);
    }
    return d;
  };
  return (t: number) => (t < T_LIM ? rise(t) : LIMIT - 240 * dipAt(t));
})();

const CURVES: Record<EngineId, (t: number) => number> = {
  beetle: BEETLE,
  ae86: AE86,
  fordgt: FORD_GT,
  valkyrie: VALKYRIE,
};

/** Engine speed (rpm) the synthesised engine is running at, at a cut-local frame. */
export const engineRpm = (engine: EngineId, f: number) => CURVES[engine](Math.max(0, f) / FPS);

/**
 * What the tachometer shows: the engine speed, but the needle re-arms from zero on every cut
 * (a ~2-frame sweep, well inside A/V sync tolerance), so a new engine never reads as the previous
 * one carrying on — even the Valkyrie, which is already at 6,000 rpm when its clip starts.
 */
export const gaugeRpm = (engine: EngineId, f: number) => engineRpm(engine, f) * (1 - Math.exp(-(Math.max(0, f) + 0.35) / 0.85));
