#!/usr/bin/env node
/**
 * Validates every prepared drawing in assets/svg (output of scripts/prepare-svgs.mjs).
 *
 *   node scripts/validate-svgs.mjs            → table + problems, exit 1 on any failure
 *   node scripts/validate-svgs.mjs <dir>      → same for another folder (rule self-tests)
 *
 * Fails on: colours other than #666666 / #2C2C2C / #000000 / none / white, any gradient / pattern /
 * image / url() / data: content, elements other than svg/g/path, missing or invalid data-* attributes,
 * len ≤ 0, NaN in path data, data-len or data-bbox that disagree with an independent re-measurement
 * (svg-path-properties / @remotion/paths), geometry outside the viewBox, budgets (≤ 700 ink paths,
 * < 400 KB), full-canvas rectangles, clip-frame fragments (strokes running along the content border),
 * near-duplicate strokes, the v6 pair not sharing one viewBox and
 * the logo contract (4 + 4 paths, viewBox 0 0 389 161).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DOMParser } from "@xmldom/xmldom";
import { svgPathProperties } from "svg-path-properties";
import { getBoundingBox } from "@remotion/paths";

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Optional first argument: another folder to validate (used to self-test the rules on broken files). */
const DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(HERE, "..", "assets", "svg");

const MAX_INK = 700;
const MAX_BYTES = 400 * 1024;
const ALLOWED_PAINT = new Set(["#666666", "#2c2c2c", "#000000", "none", "white", "#ffffff"]);
const ALLOWED_TAGS = new Set(["svg", "g", "path"]);
const LEN_TOL = 0.005; // relative
const BOX_TOL = 0.03; // viewBox units (data-bbox is written with 2 decimals)
const DUP_DIST = 0.35; // viewBox units
const DUP_SHARE = 0.9;

const listSvgs = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) return name.startsWith("_") ? [] : listSvgs(p);
    return name.endsWith(".svg") ? [p] : [];
  });

const nums = (s) => (s ?? "").trim().split(/[\s,]+/).filter(Boolean).map(Number);

/** Points every ~step units along a path (independent sampler). */
const samplePath = (props, step) => {
  const len = props.getTotalLength();
  const n = Math.max(2, Math.ceil(len / step));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const p = props.getPointAtLength((len * i) / n);
    pts.push([p.x, p.y]);
  }
  return pts;
};

/** Fraction of A's samples lying within DUP_DIST of the single most-overlapping other path. */
const findDuplicates = (paths) => {
  const cell = 1;
  const grid = new Map();
  const key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  paths.forEach((p, id) => {
    for (const [x, y] of p.samples) {
      const k = key(x, y);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push([id, x, y]);
    }
  });
  const dups = [];
  paths.forEach((p, id) => {
    if (p.len < 2) return;
    const hits = new Map();
    for (const [x, y] of p.samples) {
      const seen = new Set();
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (const [oid, ox, oy] of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
            if (oid === id || seen.has(oid)) continue;
            if (Math.hypot(ox - x, oy - y) <= DUP_DIST) seen.add(oid);
          }
        }
      }
      for (const oid of seen) hits.set(oid, (hits.get(oid) ?? 0) + 1);
    }
    for (const [oid, count] of hits) {
      if (count / p.samples.length >= DUP_SHARE) dups.push({ id, of: oid, share: count / p.samples.length });
    }
  });
  return dups;
};

const problems = [];
const fail = (file, msg) => problems.push(`${file}: ${msg}`);
const rows = [];
const viewBoxes = new Map();

for (const abs of listSvgs(DIR).sort()) {
  const file = path.relative(DIR, abs).replace(/\\/g, "/");
  const text = readFileSync(abs, "utf8");
  const bytes = Buffer.byteLength(text);

  for (const banned of ["<image", "<pattern", "Gradient", "url(", "data:", "xlink", "<use", "<mask", "<clipPath", "style="]) {
    if (text.includes(banned)) fail(file, `contains "${banned}"`);
  }
  if (/NaN|Infinity|undefined/.test(text)) fail(file, "NaN / Infinity / undefined in the file");

  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.documentElement;
  if (!svg || svg.tagName !== "svg") {
    fail(file, "no <svg> root");
    continue;
  }
  const vb = nums(svg.getAttribute("viewBox"));
  if (vb.length !== 4 || vb.some((v) => !Number.isFinite(v)) || vb[2] <= 0 || vb[3] <= 0) {
    fail(file, `invalid viewBox "${svg.getAttribute("viewBox")}"`);
    continue;
  }
  viewBoxes.set(file, vb.join(" "));
  if (!svg.getAttribute("data-source")) fail(file, "missing data-source");

  // Elements + paint.
  const all = Array.from(svg.getElementsByTagName("*"));
  for (const el of [svg, ...all]) {
    if (!ALLOWED_TAGS.has(el.tagName)) fail(file, `element <${el.tagName}>`);
    for (const attr of ["fill", "stroke"]) {
      const v = el.getAttribute(attr);
      if (v && !ALLOWED_PAINT.has(v.toLowerCase())) fail(file, `${attr}="${v}"`);
    }
    const so = el.getAttribute("stroke-opacity");
    if (so !== null && !(Number(so) >= 0.3 && Number(so) <= 1)) fail(file, `stroke-opacity="${so}"`);
  }

  const groups = Array.from(svg.getElementsByTagName("g"));
  const inkGroups = groups.filter((g) => g.getAttribute("id") === "ink");
  const massGroups = groups.filter((g) => g.getAttribute("id") === "mass");
  if (inkGroups.length !== 1) fail(file, `expected one <g id="ink">, found ${inkGroups.length}`);
  if (massGroups.length > 1) fail(file, `more than one <g id="mass">`);
  if (!inkGroups.length) continue;

  const inside = (b) =>
    b[0] >= vb[0] - BOX_TOL && b[1] >= vb[1] - BOX_TOL && b[0] + b[2] <= vb[0] + vb[2] + BOX_TOL && b[1] + b[3] <= vb[1] + vb[3] + BOX_TOL;

  const checkGeometry = (p, kind, i) => {
    const d = p.getAttribute("d");
    if (!d) {
      fail(file, `${kind} #${i}: missing d`);
      return null;
    }
    if (!/^[Mm][\d\s.,\-MmLlHhVvCcSsQqTtAaZz]*$/.test(d)) fail(file, `${kind} #${i}: unexpected characters in d`);
    const bbox = nums(p.getAttribute("data-bbox"));
    if (bbox.length !== 4 || bbox.some((v) => !Number.isFinite(v)) || bbox[2] < 0 || bbox[3] < 0) {
      fail(file, `${kind} #${i}: invalid data-bbox "${p.getAttribute("data-bbox")}"`);
      return null;
    }
    let measured;
    try {
      const bb = getBoundingBox(d);
      measured = [bb.x1, bb.y1, bb.x2 - bb.x1, bb.y2 - bb.y1];
    } catch (e) {
      fail(file, `${kind} #${i}: path does not parse (${e.message})`);
      return null;
    }
    const err = Math.max(...measured.map((v, k) => Math.abs(v - bbox[k])));
    if (!(err <= BOX_TOL)) fail(file, `${kind} #${i}: data-bbox off by ${err.toFixed(3)}`);
    if (!inside(measured)) fail(file, `${kind} #${i}: geometry outside the viewBox`);
    const full = measured[2] >= vb[2] * 0.9 && measured[3] >= vb[3] * 0.9;
    if (full && /^M[^C]*$/i.test(d.replace(/\s+/g, " ")) && (d.match(/[LHV]/gi) ?? []).length <= 5) {
      fail(file, `${kind} #${i}: full-canvas rectangle`);
    }
    return { d, bbox, err };
  };

  // Ink.
  const inkPaths = Array.from(inkGroups[0].getElementsByTagName("path"));
  const tiers = { 1: 0, 2: 0, 3: 0 };
  let totalLen = 0;
  let maxLenErr = 0;
  let maxBoxErr = 0;
  const sampled = [];
  inkPaths.forEach((p, i) => {
    const g = checkGeometry(p, "ink", i);
    const len = Number(p.getAttribute("data-len"));
    const tier = Number(p.getAttribute("data-tier"));
    if (!(len > 0)) fail(file, `ink #${i}: data-len "${p.getAttribute("data-len")}"`);
    if (![1, 2, 3].includes(tier)) fail(file, `ink #${i}: data-tier "${p.getAttribute("data-tier")}"`);
    else tiers[tier]++;
    if (!g) return;
    maxBoxErr = Math.max(maxBoxErr, g.err);
    const props = new svgPathProperties(g.d);
    const measured = props.getTotalLength();
    const lenErr = Math.abs(measured - len) / Math.max(measured, 1);
    maxLenErr = Math.max(maxLenErr, lenErr);
    if (!(lenErr <= LEN_TOL) && Math.abs(measured - len) > 0.05) {
      fail(file, `ink #${i}: data-len ${len} vs measured ${measured.toFixed(2)}`);
    }
    totalLen += len;
    sampled.push({ len, samples: samplePath(props, 0.5) });
  });

  // Mass.
  const massPaths = massGroups.length ? Array.from(massGroups[0].getElementsByTagName("path")) : [];
  massPaths.forEach((p, i) => {
    const g = checkGeometry(p, "mass", i);
    if (g) maxBoxErr = Math.max(maxBoxErr, g.err);
  });

  // Near-duplicate strokes (one stroke lying on top of another along ≥ 90 % of its length).
  // Clip-frame fragments: a stroke running ALONG one side of the content bbox (parallel, within 0.75
  // units) over ≥ 20 % of that side and ≥ 30 % of its own length is a frame edge, not drawing.
  // (Genuine flats that touch the bbox — a spoiler's top plate, a fender flank — are far shorter.)
  if (sampled.length) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const s of sampled) {
      for (const [x, y] of s.samples) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
    const sideLen = { left: y1 - y0, right: y1 - y0, top: x1 - x0, bottom: x1 - x0 };
    sampled.forEach((s, i) => {
      const along = { left: 0, right: 0, top: 0, bottom: 0 };
      for (let k = 1; k < s.samples.length; k++) {
        const [ax, ay] = s.samples[k - 1];
        const [bx, by] = s.samples[k];
        const step = Math.hypot(bx - ax, by - ay);
        if (!step) continue;
        const vertical = Math.abs(bx - ax) / step < 0.25;
        const horizontal = Math.abs(by - ay) / step < 0.25;
        if (vertical && Math.abs(ax - x0) < 0.75) along.left += step;
        if (vertical && Math.abs(ax - x1) < 0.75) along.right += step;
        if (horizontal && Math.abs(ay - y0) < 0.75) along.top += step;
        if (horizontal && Math.abs(ay - y1) < 0.75) along.bottom += step;
      }
      for (const side of Object.keys(along)) {
        if (along[side] >= 0.2 * sideLen[side] && along[side] >= 0.3 * s.len) {
          fail(file, `ink #${i}: ${along[side].toFixed(0)} units run along the ${side} content border (clip-frame edge)`);
        }
      }
    });
  }

  const dups = findDuplicates(sampled);
  if (dups.length) {
    fail(file, `${dups.length} near-duplicate ink paths (e.g. #${dups[0].id} on #${dups[0].of}, ${(dups[0].share * 100).toFixed(0)} %)`);
  }

  // Budgets / contracts.
  const isLogo = file === "jl-logo.svg";
  if (isLogo) {
    if (inkPaths.length !== 4 || massPaths.length !== 4) fail(file, `logo must have 4 ink + 4 mass paths`);
    if (vb.join(" ") !== "0 0 389 161") fail(file, `logo viewBox must be 0 0 389 161`);
  } else {
    if (inkPaths.length > MAX_INK) fail(file, `${inkPaths.length} ink paths > ${MAX_INK}`);
    if (bytes >= MAX_BYTES) fail(file, `${(bytes / 1024).toFixed(0)} KB ≥ 400 KB`);
  }

  rows.push({
    file,
    viewBox: vb.join(" "),
    ink: inkPaths.length,
    tiers,
    mass: massPaths.length,
    totalLen,
    kb: bytes / 1024,
    lenErr: maxLenErr,
    boxErr: maxBoxErr,
    dups: dups.length,
  });
}

const v6 = ["cars/fordgt-v6-cover.svg", "cars/fordgt-v6-internals.svg"];
if (viewBoxes.has(v6[0]) && viewBoxes.get(v6[0]) !== viewBoxes.get(v6[1])) {
  problems.push(`v6 pair viewBoxes differ: ${viewBoxes.get(v6[0])} vs ${viewBoxes.get(v6[1])}`);
}

const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);
console.log(
  `${pad("file", 29)}${pad("viewBox", 34)}${lpad("ink", 5)}  ${pad("t3/t2/t1", 12)}${lpad("mass", 5)}${lpad("length", 9)}${lpad("KB", 6)}${lpad("len err", 9)}${lpad("bbox err", 9)}${lpad("dups", 5)}`,
);
for (const r of rows) {
  console.log(
    `${pad(r.file, 29)}${pad(r.viewBox, 34)}${lpad(r.ink, 5)}  ${pad(`${r.tiers[3]}/${r.tiers[2]}/${r.tiers[1]}`, 12)}${lpad(r.mass, 5)}${lpad(r.totalLen.toFixed(0), 9)}${lpad(r.kb.toFixed(0), 6)}${lpad(`${(r.lenErr * 100).toFixed(3)}%`, 9)}${lpad(r.boxErr.toFixed(3), 9)}${lpad(r.dups, 5)}`,
  );
}
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems.slice(0, 60)) console.log(`  - ${p}`);
  process.exit(1);
}
console.log(`\nOK — ${rows.length} files valid.`);
