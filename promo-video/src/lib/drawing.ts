import { useEffect, useState } from "react";
import { staticFile, useDelayRender } from "remotion";

/**
 * Loader for the animation-ready drawings in assets/svg (produced by scripts/prepare-svgs.mjs).
 *
 * Prepared-SVG contract (every file in assets/svg/cars/*.svg and assets/svg/jl-logo.svg):
 *
 *   <svg xmlns="http://www.w3.org/2000/svg" viewBox="minX minY W H" width="W" height="H" data-source="...">
 *     <g id="ink" fill="none" stroke="#666666" stroke-linecap="round" stroke-linejoin="round">
 *       <path d="M…" data-len="512.3" data-tier="2" data-bbox="x y w h"
 *             stroke="#666666" stroke-opacity="0.8" stroke-width="…"/>
 *       …                                  ← document order = default draw order
 *     </g>
 *     <g id="mass" fill="#2C2C2C" stroke="none">   ← optional dark fills (tyres, glass…)
 *       <path d="M…" data-bbox="x y w h"/>
 *     </g>
 *   </svg>
 *
 * - `d` is in root viewBox user units with every transform baked in.
 * - `data-len` is the path length in viewBox units; `data-bbox` its bounding box.
 * - `data-tier`: 1 = construction / fine detail, 2 = standard linework, 3 = silhouette / foreground.
 * - The static stroke attributes exist only so the file previews correctly on its own;
 *   <InkDrawing> restyles by tier.
 */

export type Tier = 1 | 2 | 3;
export type Box = [number, number, number, number];

export type InkPath = {
  d: string;
  len: number;
  tier: Tier;
  bbox: Box;
};

export type MassPath = {
  d: string;
  bbox: Box;
};

export type PreparedDrawing = {
  file: string;
  viewBox: Box;
  ink: InkPath[];
  mass: MassPath[];
  totalLen: number;
};

const parseBox = (value: string | null): Box => {
  const n = (value ?? "").trim().split(/[\s,]+/).map(Number);
  if (n.length !== 4 || n.some((v) => !Number.isFinite(v))) {
    return [0, 0, 0, 0];
  }
  return [n[0], n[1], n[2], n[3]];
};

const groupById = (doc: Document, id: string): Element | null => {
  const groups = Array.from(doc.getElementsByTagName("g"));
  return groups.find((g) => g.getAttribute("id") === id) ?? null;
};

export const parsePreparedSvg = (text: string, file: string): PreparedDrawing => {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.getElementsByTagName("svg")[0];
  if (!svg) {
    throw new Error(`${file}: no <svg> root`);
  }
  const viewBox = parseBox(svg.getAttribute("viewBox"));
  if (viewBox[2] <= 0 || viewBox[3] <= 0) {
    throw new Error(`${file}: missing or invalid viewBox`);
  }

  const inkGroup = groupById(doc, "ink");
  if (!inkGroup) {
    throw new Error(`${file}: missing <g id="ink">`);
  }
  const ink: InkPath[] = Array.from(inkGroup.getElementsByTagName("path")).flatMap((p) => {
    const d = p.getAttribute("d");
    const len = Number(p.getAttribute("data-len"));
    if (!d || !Number.isFinite(len) || len <= 0) {
      return [];
    }
    const t = Number(p.getAttribute("data-tier"));
    const tier: Tier = t === 1 || t === 3 ? t : 2;
    return [{ d, len, tier, bbox: parseBox(p.getAttribute("data-bbox")) }];
  });

  const massGroup = groupById(doc, "mass");
  const mass: MassPath[] = massGroup
    ? Array.from(massGroup.getElementsByTagName("path")).flatMap((p) => {
        const d = p.getAttribute("d");
        return d ? [{ d, bbox: parseBox(p.getAttribute("data-bbox")) }] : [];
      })
    : [];

  return {
    file,
    viewBox,
    ink,
    mass,
    totalLen: ink.reduce((sum, p) => sum + p.len, 0),
  };
};

const pending = new Map<string, Promise<PreparedDrawing>>();
const resolved = new Map<string, PreparedDrawing>();

/** Fetch + parse once per tab; later calls share the promise. `file` is relative to assets/. */
export const loadDrawing = (file: string): Promise<PreparedDrawing> => {
  const existing = pending.get(file);
  if (existing) {
    return existing;
  }
  const promise = fetch(staticFile(file))
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Could not load ${file}: HTTP ${res.status}`);
      }
      return res.text();
    })
    .then((text) => {
      const drawing = parsePreparedSvg(text, file);
      resolved.set(file, drawing);
      return drawing;
    });
  pending.set(file, promise);
  return promise;
};

/**
 * React hook: returns the parsed drawing, or null on the very first render while it loads.
 * Holds the render (delayRender) until the file is parsed, so frames never render half-loaded.
 */
export const useDrawing = (file: string): PreparedDrawing | null => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [drawing, setDrawing] = useState<PreparedDrawing | null>(() => resolved.get(file) ?? null);
  const [handle] = useState<number | null>(() =>
    resolved.has(file) ? null : delayRender(`Loading drawing ${file}`),
  );

  useEffect(() => {
    if (drawing && drawing.file === file) {
      return;
    }
    loadDrawing(file)
      .then((d) => {
        setDrawing(d);
        if (handle !== null) {
          continueRender(handle);
        }
      })
      .catch((err) => cancelRender(err));
  }, [file, drawing, handle, continueRender, cancelRender]);

  return drawing && drawing.file === file ? drawing : null;
};
