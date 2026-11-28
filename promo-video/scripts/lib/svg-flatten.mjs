/**
 * Flattens a (Figma-exported) SVG document into a flat, paint-ordered list of shapes with every
 * transform baked in: <use> references resolved, rect/circle/ellipse/line/poly* converted to
 * path geometry, inherited paint resolved, paint servers (gradients / patterns / images) reduced
 * to a flat luminance so they can take part in the hidden-line analysis — they never reach the
 * output.
 */
import { DOMParser } from "@xmldom/xmldom";
import { PNG } from "pngjs";
import { IDENTITY, matrixScale, multiply, parsePath, parseTransform, shapeToD, subpathsBBox } from "./geom.mjs";

const NOT_RENDERED = new Set([
  "defs",
  "mask",
  "clipPath",
  "pattern",
  "linearGradient",
  "radialGradient",
  "symbol",
  "marker",
  "filter",
  "image",
  "style",
  "title",
  "desc",
  "metadata",
  "script",
  "foreignObject",
]);
const SHAPES = new Set(["path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);
const INHERITED = ["fill", "stroke", "stroke-width", "fill-opacity", "stroke-opacity", "fill-rule", "visibility"];

const NAMED = { white: "#ffffff", black: "#000000", none: null, transparent: null };

/** Parses a CSS colour into a 0–1 luminance (mean of RGB) plus whether it was neutral grey. */
export const parseColor = (value) => {
  if (!value) return null;
  let v = value.trim().toLowerCase();
  if (v in NAMED) v = NAMED[v];
  if (!v) return null;
  let r;
  let g;
  let b;
  if (v.startsWith("#")) {
    let hex = v.slice(1);
    if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
  } else {
    const m = v.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    [r, g, b] = m[1].split(",").map((s) => parseFloat(s));
  }
  if (![r, g, b].every(Number.isFinite)) return null;
  return { hex: `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase(), lum: (r + g + b) / 765 };
};

const parseStyleAttr = (el) => {
  const out = {};
  const style = el.getAttribute("style");
  if (!style) return out;
  for (const decl of style.split(";")) {
    const i = decl.indexOf(":");
    if (i > 0) out[decl.slice(0, i).trim()] = decl.slice(i + 1).trim();
  }
  return out;
};

const elementChildren = (el) => {
  const out = [];
  for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) out.push(c);
  return out;
};

const urlId = (value) => {
  const m = value && value.match(/url\(\s*['"]?#([^'")]+)['"]?\s*\)/);
  return m ? m[1] : null;
};

/** Mean luminance of every embedded PNG (pattern textures) in the document, or null. */
const embeddedTextureLum = (text) => {
  const lums = [];
  for (const m of text.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g)) {
    try {
      const png = PNG.sync.read(Buffer.from(m[1], "base64"));
      let sum = 0;
      for (let i = 0; i < png.data.length; i += 4) {
        const a = png.data[i + 3] / 255;
        sum += ((png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3) * a + 255 * (1 - a);
      }
      lums.push(sum / (png.data.length / 4) / 255);
    } catch {
      // ignore undecodable images
    }
  }
  return lums.length ? lums.reduce((a, b) => a + b, 0) / lums.length : null;
};

/**
 * @returns {{ viewBox: number[], shapes: object[], notes: string[] }}
 * Each shape: { idx, tag, id, subpaths, bbox, fill, stroke, evenOdd, masked, clipped }
 *   fill/stroke: { kind: "color"|"pattern"|"gradient", hex?, lum, alpha, width? } or null
 */
export const flattenSvg = (text) => {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.documentElement;
  const vbAttr = svg.getAttribute("viewBox");
  const viewBox = vbAttr
    ? vbAttr.trim().split(/[\s,]+/).map(Number)
    : [0, 0, parseFloat(svg.getAttribute("width")) || 0, parseFloat(svg.getAttribute("height")) || 0];

  const byId = new Map();
  const index = (el) => {
    const id = el.getAttribute("id");
    if (id) byId.set(id, el);
    for (const c of elementChildren(el)) index(c);
  };
  index(svg);

  const notes = [];
  const textureLum = embeddedTextureLum(text);

  const resolvePaint = (value, alpha) => {
    if (!value || value === "none") return null;
    const id = urlId(value);
    if (id) {
      const ref = byId.get(id);
      const tag = ref ? ref.tagName : "";
      if (tag === "linearGradient" || tag === "radialGradient") {
        const stops = Array.from(ref.getElementsByTagName("stop"))
          .map((s) => parseColor(s.getAttribute("stop-color") || "black"))
          .filter(Boolean);
        const lum = stops.length ? stops.reduce((a, s) => a + s.lum, 0) / stops.length : 0.5;
        return { kind: "gradient", lum, alpha };
      }
      if (tag === "pattern") return { kind: "pattern", lum: textureLum ?? 0.31, alpha };
      notes.push(`unresolved paint ${value}`);
      return null;
    }
    const c = parseColor(value);
    return c ? { kind: "color", hex: c.hex, lum: c.lum, alpha } : null;
  };

  const shapes = [];
  const defaultState = {
    fill: "black",
    stroke: "none",
    "stroke-width": "1",
    "fill-opacity": "1",
    "stroke-opacity": "1",
    "fill-rule": "nonzero",
    visibility: "visible",
    opacity: 1,
  };

  const visit = (el, ctm, state, ctx) => {
    const tag = el.tagName;
    if (NOT_RENDERED.has(tag)) return;
    if (el.getAttribute("display") === "none") return;

    const style = parseStyleAttr(el);
    const next = { ...state };
    for (const p of INHERITED) {
      const v = style[p] ?? el.getAttribute(p);
      if (v !== null && v !== undefined && v !== "" && v !== "inherit") next[p] = v;
    }
    const op = parseFloat(style.opacity ?? el.getAttribute("opacity") ?? "1");
    next.opacity = state.opacity * (Number.isFinite(op) ? op : 1);

    const m = multiply(ctm, parseTransform(el.getAttribute("transform")));
    const nextCtx = {
      masked: ctx.masked || !!urlId(el.getAttribute("mask") || style.mask),
      clipped: ctx.clipped || !!urlId(el.getAttribute("clip-path") || style["clip-path"]),
      id: el.getAttribute("id") || ctx.id,
    };

    if (tag === "svg" || tag === "g" || tag === "a" || tag === "switch") {
      for (const c of elementChildren(el)) visit(c, m, next, nextCtx);
      return;
    }
    if (tag === "use") {
      const ref = byId.get((el.getAttribute("xlink:href") || el.getAttribute("href") || "").replace(/^#/, ""));
      if (!ref) {
        notes.push("dangling <use>");
        return;
      }
      const x = parseFloat(el.getAttribute("x") || "0");
      const y = parseFloat(el.getAttribute("y") || "0");
      const mu = multiply(m, [1, 0, 0, 1, x, y]);
      if (ref.tagName === "symbol") {
        for (const c of elementChildren(ref)) visit(c, mu, next, nextCtx);
      } else {
        // The referenced element is rendered as if it were the <use>'s only child.
        visitReferenced(ref, mu, next, nextCtx);
      }
      return;
    }
    if (tag === "text" || tag === "tspan") {
      notes.push("skipped <text> (not outlined)");
      return;
    }
    if (!SHAPES.has(tag)) return;
    if (next.visibility === "hidden") return;

    const d = shapeToD(el);
    if (!d) return;
    const subpaths = parsePath(d, m);
    if (!subpaths.length) return;

    const fillAlpha = next.opacity * parseFloat(next["fill-opacity"]);
    const strokeAlpha = next.opacity * parseFloat(next["stroke-opacity"]);
    const fill = tag === "line" || tag === "polyline" ? null : resolvePaint(next.fill, fillAlpha);
    let stroke = resolvePaint(next.stroke, strokeAlpha);
    if (stroke) stroke.width = parseFloat(next["stroke-width"]) * matrixScale(m);
    if (stroke && !(stroke.width > 0)) stroke = null;
    if (!fill && !stroke) return;

    shapes.push({
      idx: shapes.length,
      tag,
      id: nextCtx.id || null,
      subpaths,
      bbox: subpathsBBox(subpaths),
      fill: fill && fill.alpha > 0 ? fill : null,
      stroke: stroke && stroke.alpha > 0 ? stroke : null,
      evenOdd: next["fill-rule"] === "evenodd",
      masked: nextCtx.masked,
      clipped: nextCtx.clipped,
    });
  };

  const visitReferenced = (ref, m, state, ctx) => visit(ref, m, state, ctx);

  visit(svg, IDENTITY, defaultState, { masked: false, clipped: false, id: null });
  return { viewBox, shapes: shapes.filter((s) => s.fill || s.stroke), notes: [...new Set(notes)] };
};
