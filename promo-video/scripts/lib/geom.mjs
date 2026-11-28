/**
 * Path geometry for the SVG preparation pipeline: affine matrices, path parsing into
 * line / cubic segments, exact bezier splitting, arc length, bounding boxes, sampling and output.
 *
 * Segment shapes (all absolute, root user units):
 *   { k: "L", x0, y0, x3, y3 }
 *   { k: "C", x0, y0, x1, y1, x2, y2, x3, y3 }
 * A subpath is { segs: Segment[], closed: boolean }.
 */
import svgpath from "svgpath";

/* ----------------------------------------------------------------------------------------- */
/* Affine matrices [a b c d e f]  (x' = a x + c y + e ; y' = b x + d y + f)                     */
/* ----------------------------------------------------------------------------------------- */

export const IDENTITY = [1, 0, 0, 1, 0, 0];

/** m1 · m2 (apply m2 first, then m1). */
export const multiply = (m1, m2) => [
  m1[0] * m2[0] + m1[2] * m2[1],
  m1[1] * m2[0] + m1[3] * m2[1],
  m1[0] * m2[2] + m1[2] * m2[3],
  m1[1] * m2[2] + m1[3] * m2[3],
  m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
  m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
];

export const isIdentity = (m) =>
  Math.abs(m[0] - 1) < 1e-12 && Math.abs(m[1]) < 1e-12 && Math.abs(m[2]) < 1e-12 &&
  Math.abs(m[3] - 1) < 1e-12 && Math.abs(m[4]) < 1e-12 && Math.abs(m[5]) < 1e-12;

/** Mean linear scale of a matrix (for stroke widths). */
export const matrixScale = (m) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

/** Parses an SVG `transform` attribute into a matrix. */
export const parseTransform = (str) => {
  let m = IDENTITY;
  if (!str) return m;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  let match;
  while ((match = re.exec(str))) {
    const v = match[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
    let t;
    switch (match[1]) {
      case "matrix":
        t = v.slice(0, 6);
        break;
      case "translate":
        t = [1, 0, 0, 1, v[0] ?? 0, v[1] ?? 0];
        break;
      case "scale":
        t = [v[0], 0, 0, v[1] ?? v[0], 0, 0];
        break;
      case "rotate": {
        const a = ((v[0] ?? 0) * Math.PI) / 180;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        t = [cos, sin, -sin, cos, 0, 0];
        if (v.length >= 3) {
          t = multiply(multiply([1, 0, 0, 1, v[1], v[2]], t), [1, 0, 0, 1, -v[1], -v[2]]);
        }
        break;
      }
      case "skewX":
        t = [1, 0, Math.tan(((v[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
        break;
      case "skewY":
        t = [1, Math.tan(((v[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
        break;
      default:
        t = IDENTITY;
    }
    m = multiply(m, t);
  }
  return m;
};

/* ----------------------------------------------------------------------------------------- */
/* Path parsing                                                                                */
/* ----------------------------------------------------------------------------------------- */

const EPS = 1e-9;

/**
 * Parses path data (any commands, arcs, relative, shorthand) and applies matrix `m`.
 * Returns subpaths of absolute L / C segments. Zero-length segments are dropped.
 */
export const parsePath = (d, m = IDENTITY) => {
  let p = svgpath(d).abs().unshort().unarc();
  if (!isIdentity(m)) p = p.matrix(m);
  p = p.abs();
  const subpaths = [];
  let cur = null;
  let sx = 0;
  let sy = 0;
  const ensure = (x, y) => {
    if (!cur) {
      cur = { segs: [], closed: false };
      sx = x;
      sy = y;
    }
  };
  const pushLine = (x0, y0, x3, y3) => {
    if (Math.abs(x3 - x0) < EPS && Math.abs(y3 - y0) < EPS) return;
    cur.segs.push({ k: "L", x0, y0, x3, y3 });
  };
  p.iterate((seg, _i, x, y) => {
    const cmd = seg[0];
    switch (cmd) {
      case "M":
        if (cur && cur.segs.length) subpaths.push(cur);
        cur = { segs: [], closed: false };
        sx = seg[1];
        sy = seg[2];
        break;
      case "L":
        ensure(x, y);
        pushLine(x, y, seg[1], seg[2]);
        break;
      case "H":
        ensure(x, y);
        pushLine(x, y, seg[1], y);
        break;
      case "V":
        ensure(x, y);
        pushLine(x, y, x, seg[1]);
        break;
      case "C": {
        ensure(x, y);
        const s = { k: "C", x0: x, y0: y, x1: seg[1], y1: seg[2], x2: seg[3], y2: seg[4], x3: seg[5], y3: seg[6] };
        const deg =
          Math.abs(s.x3 - s.x0) < EPS && Math.abs(s.y3 - s.y0) < EPS &&
          Math.abs(s.x1 - s.x0) < EPS && Math.abs(s.y1 - s.y0) < EPS &&
          Math.abs(s.x2 - s.x0) < EPS && Math.abs(s.y2 - s.y0) < EPS;
        if (!deg) cur.segs.push(s);
        break;
      }
      case "Q": {
        ensure(x, y);
        // Exact degree elevation.
        const qx = seg[1];
        const qy = seg[2];
        const ex = seg[3];
        const ey = seg[4];
        const s = {
          k: "C",
          x0: x,
          y0: y,
          x1: x + (2 / 3) * (qx - x),
          y1: y + (2 / 3) * (qy - y),
          x2: ex + (2 / 3) * (qx - ex),
          y2: ey + (2 / 3) * (qy - ey),
          x3: ex,
          y3: ey,
        };
        if (!(Math.abs(ex - x) < EPS && Math.abs(ey - y) < EPS && Math.abs(qx - x) < EPS && Math.abs(qy - y) < EPS)) {
          cur.segs.push(s);
        }
        break;
      }
      case "Z":
      case "z":
        if (cur) {
          pushLine(x, y, sx, sy);
          cur.closed = true;
          if (cur.segs.length) subpaths.push(cur);
          // A drawing command right after Z (without M) starts at the subpath start.
          cur = null;
        }
        break;
      default:
        break;
    }
  });
  if (cur && cur.segs.length) subpaths.push(cur);
  return subpaths;
};

/* ----------------------------------------------------------------------------------------- */
/* Shapes → path data                                                                          */
/* ----------------------------------------------------------------------------------------- */

const KAPPA = 0.5522847498307936;

const ellipseD = (cx, cy, rx, ry) => {
  const kx = rx * KAPPA;
  const ky = ry * KAPPA;
  return (
    `M${cx + rx} ${cy}` +
    `C${cx + rx} ${cy + ky} ${cx + kx} ${cy + ry} ${cx} ${cy + ry}` +
    `C${cx - kx} ${cy + ry} ${cx - rx} ${cy + ky} ${cx - rx} ${cy}` +
    `C${cx - rx} ${cy - ky} ${cx - kx} ${cy - ry} ${cx} ${cy - ry}` +
    `C${cx + kx} ${cy - ry} ${cx + rx} ${cy - ky} ${cx + rx} ${cy}Z`
  );
};

const num = (el, name, fallback = 0) => {
  const v = el.getAttribute(name);
  if (v === null || v === "") return fallback;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
};

/** Path data for a basic shape element, or null if it has no geometry. */
export const shapeToD = (el) => {
  switch (el.tagName) {
    case "path":
      return el.getAttribute("d") || null;
    case "rect": {
      const x = num(el, "x");
      const y = num(el, "y");
      const w = num(el, "width");
      const h = num(el, "height");
      if (w <= 0 || h <= 0) return null;
      let rx = el.hasAttribute("rx") ? num(el, "rx") : null;
      let ry = el.hasAttribute("ry") ? num(el, "ry") : null;
      if (rx === null && ry !== null) rx = ry;
      if (ry === null && rx !== null) ry = rx;
      rx = Math.min(Math.max(rx ?? 0, 0), w / 2);
      ry = Math.min(Math.max(ry ?? 0, 0), h / 2);
      if (rx === 0 || ry === 0) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      const kx = rx * KAPPA;
      const ky = ry * KAPPA;
      return (
        `M${x + rx} ${y}H${x + w - rx}` +
        `C${x + w - rx + kx} ${y} ${x + w} ${y + ry - ky} ${x + w} ${y + ry}V${y + h - ry}` +
        `C${x + w} ${y + h - ry + ky} ${x + w - rx + kx} ${y + h} ${x + w - rx} ${y + h}H${x + rx}` +
        `C${x + rx - kx} ${y + h} ${x} ${y + h - ry + ky} ${x} ${y + h - ry}V${y + ry}` +
        `C${x} ${y + ry - ky} ${x + rx - kx} ${y} ${x + rx} ${y}Z`
      );
    }
    case "circle": {
      const r = num(el, "r");
      return r > 0 ? ellipseD(num(el, "cx"), num(el, "cy"), r, r) : null;
    }
    case "ellipse": {
      const rx = num(el, "rx");
      const ry = num(el, "ry");
      return rx > 0 && ry > 0 ? ellipseD(num(el, "cx"), num(el, "cy"), rx, ry) : null;
    }
    case "line":
      return `M${num(el, "x1")} ${num(el, "y1")}L${num(el, "x2")} ${num(el, "y2")}`;
    case "polyline":
    case "polygon": {
      const pts = (el.getAttribute("points") || "").trim().split(/[\s,]+/).map(Number);
      if (pts.length < 4) return null;
      let d = `M${pts[0]} ${pts[1]}`;
      for (let i = 2; i + 1 < pts.length; i += 2) d += `L${pts[i]} ${pts[i + 1]}`;
      return el.tagName === "polygon" ? `${d}Z` : d;
    }
    default:
      return null;
  }
};

/* ----------------------------------------------------------------------------------------- */
/* Bezier evaluation, splitting, length, bbox                                                  */
/* ----------------------------------------------------------------------------------------- */

export const segPoint = (s, t) => {
  if (s.k === "L") return [s.x0 + (s.x3 - s.x0) * t, s.y0 + (s.y3 - s.y0) * t];
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * s.x0 + b * s.x1 + c * s.x2 + d * s.x3, a * s.y0 + b * s.y1 + c * s.y2 + d * s.y3];
};

export const segDeriv = (s, t) => {
  if (s.k === "L") return [s.x3 - s.x0, s.y3 - s.y0];
  const u = 1 - t;
  return [
    3 * u * u * (s.x1 - s.x0) + 6 * u * t * (s.x2 - s.x1) + 3 * t * t * (s.x3 - s.x2),
    3 * u * u * (s.y1 - s.y0) + 6 * u * t * (s.y2 - s.y1) + 3 * t * t * (s.y3 - s.y2),
  ];
};

/** Unit tangent at t, robust to degenerate control points (falls back to the chord). */
export const segTangent = (s, t) => {
  let [dx, dy] = segDeriv(s, t);
  let len = Math.hypot(dx, dy);
  if (len < 1e-9) {
    const t2 = t < 0.5 ? Math.min(1, t + 1e-3) : Math.max(0, t - 1e-3);
    const [ax, ay] = segPoint(s, t);
    const [bx, by] = segPoint(s, t2);
    dx = t2 > t ? bx - ax : ax - bx;
    dy = t2 > t ? by - ay : ay - by;
    len = Math.hypot(dx, dy);
    if (len < 1e-12) {
      dx = s.x3 - s.x0;
      dy = s.y3 - s.y0;
      len = Math.hypot(dx, dy) || 1;
    }
  }
  return [dx / len, dy / len];
};

/** Sub-segment of `s` between parameters t0 < t1 (exact, de Casteljau / blossoming). */
export const splitSeg = (s, t0, t1) => {
  if (t0 <= 0 && t1 >= 1) return { ...s };
  if (s.k === "L") {
    const [ax, ay] = segPoint(s, t0);
    const [bx, by] = segPoint(s, t1);
    return { k: "L", x0: ax, y0: ay, x3: bx, y3: by };
  }
  // Blossom B(u, v, w) of the cubic.
  const bl = (u, v, w, c0, c1, c2, c3) => {
    const lerp = (a, b, t) => a + (b - a) * t;
    const a1 = lerp(c0, c1, u);
    const b1 = lerp(c1, c2, u);
    const d1 = lerp(c2, c3, u);
    const a2 = lerp(a1, b1, v);
    const b2 = lerp(b1, d1, v);
    return lerp(a2, b2, w);
  };
  const X = [s.x0, s.x1, s.x2, s.x3];
  const Y = [s.y0, s.y1, s.y2, s.y3];
  return {
    k: "C",
    x0: bl(t0, t0, t0, ...X),
    y0: bl(t0, t0, t0, ...Y),
    x1: bl(t0, t0, t1, ...X),
    y1: bl(t0, t0, t1, ...Y),
    x2: bl(t0, t1, t1, ...X),
    y2: bl(t0, t1, t1, ...Y),
    x3: bl(t1, t1, t1, ...X),
    y3: bl(t1, t1, t1, ...Y),
  };
};

// 16-point Gauss–Legendre nodes/weights on [-1, 1].
const GL_X = [
  -0.0950125098376374, 0.0950125098376374, -0.2816035507792589, 0.2816035507792589, -0.4580167776572274,
  0.4580167776572274, -0.6178762444026438, 0.6178762444026438, -0.755404408355003, 0.755404408355003,
  -0.8656312023878318, 0.8656312023878318, -0.9445750230732326, 0.9445750230732326, -0.9894009349916499,
  0.9894009349916499,
];
const GL_W = [
  0.1894506104550685, 0.1894506104550685, 0.1826034150449236, 0.1826034150449236, 0.1691565193950025,
  0.1691565193950025, 0.1495959888165767, 0.1495959888165767, 0.1246289712555339, 0.1246289712555339,
  0.0951585116824928, 0.0951585116824928, 0.0622535239386479, 0.0622535239386479, 0.0271524594117541,
  0.0271524594117541,
];

const speed = (s, t) => {
  const [dx, dy] = segDeriv(s, t);
  return Math.hypot(dx, dy);
};

/** Arc length of a segment (Gauss–Legendre over 4 sub-intervals for cubics). */
export const segLength = (s) => {
  if (s.k === "L") return Math.hypot(s.x3 - s.x0, s.y3 - s.y0);
  const parts = 4;
  let total = 0;
  for (let p = 0; p < parts; p++) {
    const a = p / parts;
    const b = (p + 1) / parts;
    const half = (b - a) / 2;
    const mid = (a + b) / 2;
    let sum = 0;
    for (let i = 0; i < GL_X.length; i++) sum += GL_W[i] * speed(s, mid + half * GL_X[i]);
    total += sum * half;
  }
  return total;
};

/** Exact geometric bbox [minX, minY, maxX, maxY] of a segment (curve extrema, not control points). */
export const segBBox = (s) => {
  let minX = Math.min(s.x0, s.x3);
  let maxX = Math.max(s.x0, s.x3);
  let minY = Math.min(s.y0, s.y3);
  let maxY = Math.max(s.y0, s.y3);
  if (s.k === "C") {
    const roots = (p0, p1, p2, p3) => {
      // derivative coefficients: a t^2 + b t + c
      const a = -p0 + 3 * p1 - 3 * p2 + p3;
      const b = 2 * (p0 - 2 * p1 + p2);
      const c = p1 - p0;
      const out = [];
      if (Math.abs(a) < 1e-12) {
        if (Math.abs(b) > 1e-12) out.push(-c / b);
      } else {
        const disc = b * b - 4 * a * c;
        if (disc >= 0) {
          const sq = Math.sqrt(disc);
          out.push((-b + sq) / (2 * a), (-b - sq) / (2 * a));
        }
      }
      return out.filter((t) => t > 0 && t < 1);
    };
    for (const t of roots(s.x0, s.x1, s.x2, s.x3)) {
      const [x] = segPoint(s, t);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
    for (const t of roots(s.y0, s.y1, s.y2, s.y3)) {
      const [, y] = segPoint(s, t);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  return [minX, minY, maxX, maxY];
};

export const unionBox = (a, b) =>
  a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b.slice();

export const subpathsBBox = (subpaths) => {
  let box = null;
  for (const sp of subpaths) for (const s of sp.segs) box = unionBox(box, segBBox(s));
  return box;
};

export const subpathLength = (sp) => sp.segs.reduce((sum, s) => sum + segLength(s), 0);

/** Signed area (shoelace over a fine polyline) — positive = clockwise in SVG's y-down space. */
export const subpathArea = (sp) => {
  let area = 0;
  for (const s of sp.segs) {
    const n = s.k === "L" ? 1 : 12;
    let [px, py] = segPoint(s, 0);
    for (let i = 1; i <= n; i++) {
      const [x, y] = segPoint(s, i / n);
      area += px * y - x * py;
      px = x;
      py = y;
    }
  }
  return area / 2;
};

/* ----------------------------------------------------------------------------------------- */
/* Flattening                                                                                  */
/* ----------------------------------------------------------------------------------------- */

/**
 * Flattens subpaths into closed rings of points (Float64Array [x0,y0,x1,y1,...]) in a target
 * space defined by `toX/toY` (e.g. raster pixels). `step` = max chord length in target units.
 */
export const flattenRings = (subpaths, toX, toY, step = 2) => {
  const rings = [];
  for (const sp of subpaths) {
    const pts = [];
    const first = sp.segs[0];
    pts.push(toX(first.x0), toY(first.y0));
    for (const s of sp.segs) {
      if (s.k === "L") {
        pts.push(toX(s.x3), toY(s.y3));
        continue;
      }
      const approx =
        Math.hypot(toX(s.x1) - toX(s.x0), toY(s.y1) - toY(s.y0)) +
        Math.hypot(toX(s.x2) - toX(s.x1), toY(s.y2) - toY(s.y1)) +
        Math.hypot(toX(s.x3) - toX(s.x2), toY(s.y3) - toY(s.y2));
      const n = Math.min(4000, Math.max(2, Math.ceil(approx / step)));
      for (let i = 1; i <= n; i++) {
        const [x, y] = segPoint(s, i / n);
        pts.push(toX(x), toY(y));
      }
    }
    if (pts.length >= 6) rings.push(Float64Array.from(pts));
  }
  return rings;
};

/* ----------------------------------------------------------------------------------------- */
/* Output                                                                                      */
/* ----------------------------------------------------------------------------------------- */

export const fmt = (v, digits = 2) => {
  const p = 10 ** digits;
  const r = Math.round(v * p) / p;
  const s = (Object.is(r, -0) ? 0 : r).toString();
  return s;
};

/** Serialises subpaths as compact absolute path data with 2-decimal coordinates. */
export const toD = (subpaths, digits = 2) => {
  let d = "";
  const pair = (x, y) => {
    const a = fmt(x, digits);
    const b = fmt(y, digits);
    return b.startsWith("-") ? `${a}${b}` : `${a} ${b}`;
  };
  const join = (vals) => {
    let out = "";
    for (const v of vals) {
      const s = fmt(v, digits);
      if (out === "") out = s;
      else out += s.startsWith("-") ? s : ` ${s}`;
    }
    return out;
  };
  for (const sp of subpaths) {
    if (!sp.segs.length) continue;
    const f = sp.segs[0];
    d += `M${pair(f.x0, f.y0)}`;
    let last = null;
    sp.segs.forEach((s, i) => {
      const isLast = i === sp.segs.length - 1;
      if (sp.closed && isLast && s.k === "L") return; // Z closes it
      if (s.k === "L") {
        d += last === "L" ? ` ${pair(s.x3, s.y3)}`.replace(" -", "-") : `L${pair(s.x3, s.y3)}`;
        last = "L";
      } else {
        const body = join([s.x1, s.y1, s.x2, s.y2, s.x3, s.y3]);
        d += last === "C" ? (body.startsWith("-") ? body : ` ${body}`) : `C${body}`;
        last = "C";
      }
    });
    if (sp.closed) d += "Z";
  }
  return d;
};

/** Rounds every coordinate of a subpath list to 2 decimals (so bbox/len match the written d). */
export const roundSubpaths = (subpaths) =>
  subpaths.map((sp) => ({
    closed: sp.closed,
    segs: sp.segs.map((s) => {
      const r = (v) => Math.round(v * 100) / 100;
      return s.k === "L"
        ? { k: "L", x0: r(s.x0), y0: r(s.y0), x3: r(s.x3), y3: r(s.y3) }
        : { k: "C", x0: r(s.x0), y0: r(s.y0), x1: r(s.x1), y1: r(s.y1), x2: r(s.x2), y2: r(s.y2), x3: r(s.x3), y3: r(s.y3) };
    }),
  }));
