import type { PreparedDrawing, Tier } from "../../lib/drawing";

/**
 * Radial "bloom" geometry for the cold open: turns the prepared drawing's ink strokes into pen
 * runs that all start at the stroke point NEAREST to an origin (the hub) and draw AWAY from it.
 *
 * Why not <InkDrawing order="radial">: that sorts by bbox-centre distance, so the large circles
 * concentric with the hub (tyre outline, rim, sidewall dash ring: bbox centres ≈ hub) would draw
 * first and resolve the whole wheel in the first frames. Here a stroke starts when the wavefront
 * reaches its nearest point, open strokes are reversed when needed, and closed loops are split
 * into two half-loops so they grow outward along both edges and close at their far end.
 *
 * Contour pens (tyre, arch lip): a stroke — or a chain of strokes — split at an ARBITRARY point
 * (de Casteljau), so two pens can set off exactly where a dimension arrow landed.
 *
 * Pure geometry, computed once per drawing (prepared files only use absolute M / L / C / Z).
 */

export type Pt = [number, number];

export type Seg =
  | { c: "L"; p0: Pt; p1: Pt; len: number }
  | { c: "C"; p0: Pt; c1: Pt; c2: Pt; p1: Pt; len: number };

type Subpath = { segs: Seg[]; closed: boolean };

export type PenRun = {
  /** Path data in drawing units, starting at the run's nearest point. */
  d: string;
  /** Length in drawing units. */
  len: number;
  /** Distance of the run's start from the origin (drawing units). */
  r0: number;
  /** Angle of the run's start around the origin (deg, 0 = 3 o'clock, +90 = 6 o'clock). */
  a0: number;
  tier: Tier;
  /** Stable id (for hash-based jitter). */
  id: string;
};

const TOKEN = /[MLCZmlcz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const lineSeg = (p0: Pt, p1: Pt): Seg => ({ c: "L", p0, p1, len: dist(p0, p1) });

const cubicSeg = (p0: Pt, c1: Pt, c2: Pt, p1: Pt): Seg => {
  let len = 0;
  let prev = p0;
  const n = 16;
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const u = 1 - t;
    const p: Pt = [
      u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
      u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1],
    ];
    len += dist(prev, p);
    prev = p;
  }
  return { c: "C", p0, c1, c2, p1, len };
};

const reverseSeg = (s: Seg): Seg =>
  s.c === "L" ? { c: "L", p0: s.p1, p1: s.p0, len: s.len } : { c: "C", p0: s.p1, c1: s.c2, c2: s.c1, p1: s.p0, len: s.len };

export const parseSubpaths = (d: string): Subpath[] => {
  const toks = d.match(TOKEN) ?? [];
  const subs: Subpath[] = [];
  let cur: Pt = [0, 0];
  let start: Pt = [0, 0];
  let cmd = "";
  let segs: Seg[] = [];
  let closed = false;
  let i = 0;
  const num = () => Number(toks[i++]);
  const flush = () => {
    if (segs.length > 0) {
      subs.push({ segs, closed: closed || dist(cur, start) < 0.05 });
    }
    segs = [];
    closed = false;
  };
  while (i < toks.length) {
    const t = toks[i];
    if (/^[A-Za-z]$/.test(t)) {
      cmd = t.toUpperCase();
      i++;
      if (cmd === "Z") {
        if (dist(cur, start) > 1e-6) {
          segs.push(lineSeg(cur, start));
        }
        closed = true;
        cur = start;
        flush();
      }
      continue;
    }
    if (cmd === "M") {
      flush();
      cur = [num(), num()];
      start = cur;
      cmd = "L";
    } else if (cmd === "L") {
      const p: Pt = [num(), num()];
      segs.push(lineSeg(cur, p));
      cur = p;
    } else if (cmd === "C") {
      const c1: Pt = [num(), num()];
      const c2: Pt = [num(), num()];
      const p: Pt = [num(), num()];
      segs.push(cubicSeg(cur, c1, c2, p));
      cur = p;
    } else {
      i++;
    }
  }
  flush();
  return subs;
};

const f2 = (v: number) => Math.round(v * 100) / 100;

const serialize = (segs: Seg[]) =>
  `M${f2(segs[0].p0[0])} ${f2(segs[0].p0[1])}` +
  segs
    .map((s) =>
      s.c === "L"
        ? `L${f2(s.p1[0])} ${f2(s.p1[1])}`
        : `C${f2(s.c1[0])} ${f2(s.c1[1])} ${f2(s.c2[0])} ${f2(s.c2[1])} ${f2(s.p1[0])} ${f2(s.p1[1])}`,
    )
    .join("");

const sumLen = (segs: Seg[]) => segs.reduce((s, x) => s + x.len, 0);

/** Split one subpath into ≤ 2 runs that start at its anchor nearest to `origin`. */
const runsOf = (sub: Subpath, origin: Pt): { segs: Seg[]; r0: number }[] => {
  const anchors: Pt[] = [sub.segs[0].p0, ...sub.segs.map((s) => s.p1)];
  let k = 0;
  let best = Infinity;
  anchors.forEach((a, idx) => {
    const dd = dist(a, origin);
    if (dd < best) {
      best = dd;
      k = idx;
    }
  });
  if (sub.closed) {
    const n = sub.segs.length;
    const kk = k % n;
    const rot = [...sub.segs.slice(kk), ...sub.segs.slice(0, kk)];
    const half = sumLen(rot) / 2;
    let acc = 0;
    let m = 0;
    while (m < rot.length && acc + rot[m].len / 2 < half) {
      acc += rot[m].len;
      m++;
    }
    const a = rot.slice(0, m);
    const b = rot.slice(m).reverse().map(reverseSeg);
    return [a, b].filter((r) => r.length > 0).map((segs) => ({ segs, r0: best }));
  }
  const fwd = sub.segs.slice(k);
  const back = sub.segs.slice(0, k).reverse().map(reverseSeg);
  return [fwd, back].filter((r) => r.length > 0).map((segs) => ({ segs, r0: best }));
};

/* ---------------------------------------------------------------------------------------- */
/* Contour pens: long strokes traced from an arbitrary point (where a dimension lands)       */
/* ---------------------------------------------------------------------------------------- */

const lerpPt = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

const segAt = (s: Seg, t: number): Pt => {
  if (s.c === "L") {
    return lerpPt(s.p0, s.p1, t);
  }
  const u = 1 - t;
  return [
    u * u * u * s.p0[0] + 3 * u * u * t * s.c1[0] + 3 * u * t * t * s.c2[0] + t * t * t * s.p1[0],
    u * u * u * s.p0[1] + 3 * u * u * t * s.c1[1] + 3 * u * t * t * s.c2[1] + t * t * t * s.p1[1],
  ];
};

/** de Casteljau split at t. */
const splitSeg = (s: Seg, t: number): [Seg, Seg] => {
  if (s.c === "L") {
    const m = lerpPt(s.p0, s.p1, t);
    return [lineSeg(s.p0, m), lineSeg(m, s.p1)];
  }
  const a = lerpPt(s.p0, s.c1, t);
  const b = lerpPt(s.c1, s.c2, t);
  const c = lerpPt(s.c2, s.p1, t);
  const d = lerpPt(a, b, t);
  const e = lerpPt(b, c, t);
  const m = lerpPt(d, e, t);
  return [cubicSeg(s.p0, a, d, m), cubicSeg(m, e, c, s.p1)];
};

type Param = { k: number; t: number; p: Pt };

/** Minimise `cost` over every segment (dense sampling + ternary refinement). */
const bestParam = (segs: Seg[], cost: (p: Pt) => number): Param => {
  const n = 64;
  let best = { k: 0, t: 0, c: Infinity };
  segs.forEach((s, k) => {
    for (let i = 0; i <= n; i++) {
      const c = cost(segAt(s, i / n));
      if (c < best.c) {
        best = { k, t: i / n, c };
      }
    }
  });
  let lo = Math.max(0, best.t - 1 / n);
  let hi = Math.min(1, best.t + 1 / n);
  const s = segs[best.k];
  for (let it = 0; it < 40; it++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    if (cost(segAt(s, m1)) < cost(segAt(s, m2))) {
      hi = m2;
    } else {
      lo = m1;
    }
  }
  const t = (lo + hi) / 2;
  return { k: best.k, t, p: segAt(s, t) };
};

/** Index of the ink path whose data-bbox matches `bbox` (± tol), or -1. Robust to re-ordering. */
export const findInk = (drawing: PreparedDrawing, bbox: [number, number, number, number], tol = 1.5): number =>
  drawing.ink.findIndex((p) => p.bbox.every((v, i) => Math.abs(v - bbox[i]) <= tol));

/**
 * Join the first subpath of each listed ink path into one continuous chain (a short bridging
 * line closes any gap between consecutive ends). `reverse[i]` flips path i before joining.
 */
export const chainInk = (drawing: PreparedDrawing, indices: number[], reverse: boolean[] = []): { segs: Seg[]; closed: boolean } => {
  const segs: Seg[] = [];
  let closed = false;
  indices.forEach((index, i) => {
    const sub = parseSubpaths(drawing.ink[index].d)[0];
    if (!sub) {
      return;
    }
    const part = reverse[i] ? sub.segs.slice().reverse().map(reverseSeg) : sub.segs;
    if (segs.length > 0) {
      const end = segs[segs.length - 1].p1;
      if (dist(end, part[0].p0) > 0.01) {
        segs.push(lineSeg(end, part[0].p0));
      }
    }
    segs.push(...part);
    closed = indices.length === 1 && sub.closed;
  });
  return { segs, closed };
};

/** The point of the chain nearest to `p`. */
export const nearestOnChain = (segs: Seg[], p: Pt): Pt => bestParam(segs, (q) => dist(q, p)).p;

/** The point of the chain seen from `origin` at bearing `deg` (0 = 3 o'clock, -90 = 12 o'clock). */
export const pointAtBearing = (segs: Seg[], origin: Pt, deg: number): Pt => {
  const target = (deg * Math.PI) / 180;
  return bestParam(segs, (q) => {
    const a = Math.atan2(q[1] - origin[1], q[0] - origin[0]);
    return Math.abs(Math.atan2(Math.sin(a - target), Math.cos(a - target)));
  }).p;
};

export type ContourRun = { d: string; len: number };

/**
 * Two pen runs that both start at the chain's point nearest to `from` and run away from it:
 * an open chain is traced towards both ends; a closed loop is traced both ways round and the
 * two pens would meet on the far side.
 */
export const contourRunsFrom = (chain: { segs: Seg[]; closed: boolean }, from: Pt): ContourRun[] => {
  const { segs, closed } = chain;
  if (segs.length === 0) {
    return [];
  }
  const at = bestParam(segs, (q) => dist(q, from));
  const [head, tail] = splitSeg(segs[at.k], at.t);
  let runs: Seg[][];
  if (closed) {
    const loop = [tail, ...segs.slice(at.k + 1), ...segs.slice(0, at.k), head].filter((s) => s.len > 1e-6);
    const half = sumLen(loop) / 2;
    let acc = 0;
    let m = 0;
    while (m < loop.length && acc + loop[m].len / 2 < half) {
      acc += loop[m].len;
      m++;
    }
    runs = [loop.slice(0, m), loop.slice(m).reverse().map(reverseSeg)];
  } else {
    runs = [
      [tail, ...segs.slice(at.k + 1)].filter((s) => s.len > 1e-6),
      [...segs.slice(0, at.k), head]
        .filter((s) => s.len > 1e-6)
        .reverse()
        .map(reverseSeg),
    ];
  }
  return runs.filter((r) => r.length > 0).map((r) => ({ d: serialize(r), len: sumLen(r) }));
};

/**
 * Pen runs for every ink stroke whose nearest point lies within `maxR` of `origin`
 * (drawing units). Sorted by start distance.
 */
export const buildPenRuns = (drawing: PreparedDrawing, origin: Pt, maxR: number): PenRun[] => {
  const runs: PenRun[] = [];
  drawing.ink.forEach((p, i) => {
    // Cheap reject: bbox entirely farther than maxR.
    const [bx, by, bw, bh] = p.bbox;
    const nx = Math.max(bx, Math.min(origin[0], bx + bw));
    const ny = Math.max(by, Math.min(origin[1], by + bh));
    if (Math.hypot(nx - origin[0], ny - origin[1]) > maxR) {
      return;
    }
    parseSubpaths(p.d).forEach((sub, si) => {
      runsOf(sub, origin).forEach((run, ri) => {
        if (run.r0 > maxR) {
          return;
        }
        const len = sumLen(run.segs);
        if (len < 0.5) {
          return;
        }
        const s = run.segs[0].p0;
        const a0 = (Math.atan2(s[1] - origin[1], s[0] - origin[0]) * 180) / Math.PI;
        runs.push({ d: serialize(run.segs), len, r0: run.r0, a0, tier: p.tier, id: `${i}.${si}.${ri}` });
      });
    });
  });
  return runs.sort((a, b) => a.r0 - b.r0);
};
