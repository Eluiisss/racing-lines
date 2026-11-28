#!/usr/bin/env node
/**
 * Debug helper: summarise the structure of a source SVG (element kinds, paints, transforms, masks).
 *   node scripts/inspect-svg.mjs ../public/drawings/ford-gt/ford-gt.svg
 */
import { readFileSync } from "node:fs";
import { DOMParser } from "@xmldom/xmldom";

const file = process.argv[2];
const doc = new DOMParser().parseFromString(readFileSync(file, "utf8"), "image/svg+xml");
const svg = doc.documentElement;
console.log("root", svg.getAttribute("viewBox"), svg.getAttribute("width"), svg.getAttribute("height"));

const counts = new Map();
const bump = (k) => counts.set(k, (counts.get(k) ?? 0) + 1);
const walk = (el, depth, inDefs) => {
  for (let c = el.firstChild; c; c = c.nextSibling) {
    if (c.nodeType !== 1) continue;
    const tag = c.tagName;
    const defs = inDefs || tag === "defs" || tag === "mask" || tag === "clipPath" || tag === "pattern";
    const attrs = ["fill", "stroke", "stroke-width", "opacity", "fill-opacity", "stroke-opacity", "fill-rule", "transform", "mask", "clip-path", "filter", "style"]
      .filter((a) => c.hasAttribute(a))
      .map((a) => `${a}=${a === "transform" || a === "mask" || a === "clip-path" ? (c.getAttribute(a).startsWith("url") ? "url" : "T") : c.getAttribute(a)}`)
      .join(" ");
    bump(`${defs ? "[defs] " : ""}${tag} ${attrs}`);
    walk(c, depth + 1, defs);
  }
};
walk(svg, 0, false);
[...counts.entries()].sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(String(v).padStart(5), k));
