import { getPointAtLength } from "@remotion/paths";
import type { Box, PreparedDrawing, Tier } from "../../lib/drawing";
import type { DrawOrder } from "../../components/InkDrawing";

/**
 * InkDrawing's draw schedule, reproduced exactly (same filter, sort key and cumulative-length
 * start times), so crisp overlays can ride the heads of the strokes the blurred plate is drawing.
 * Keep in sync with src/components/InkDrawing.tsx.
 */

export type ScheduledStroke = { d: string; len: number; tier: Tier; start: number };

const intersects = (a: Box, b: Box) =>
  a[0] <= b[0] + b[2] && a[0] + a[2] >= b[0] && a[1] <= b[1] + b[3] && a[1] + a[3] >= b[1];

export const scheduleStrokes = (
  drawing: PreparedDrawing,
  order: DrawOrder,
  penSpan: number,
  region?: Box,
  minLength = 0,
  origin?: [number, number],
): ScheduledStroke[] => {
  const [vx, vy, vw, vh] = drawing.viewBox;
  const ox = origin ? origin[0] : vx + vw / 2;
  const oy = origin ? origin[1] : vy + vh / 2;
  const items = drawing.ink
    .map((p, index) => ({ ...p, index }))
    .filter((p) => p.len >= minLength && (!region || intersects(p.bbox, region)));
  const key = (p: (typeof items)[number]) => {
    const cx = p.bbox[0] + p.bbox[2] / 2;
    const cy = p.bbox[1] + p.bbox[3] / 2;
    switch (order) {
      case "left-to-right":
        return p.bbox[0];
      case "right-to-left":
        return -(p.bbox[0] + p.bbox[2]);
      case "top-to-bottom":
        return p.bbox[1];
      case "radial":
        return Math.hypot(cx - ox, cy - oy);
      default:
        return p.index;
    }
  };
  items.sort((a, b) => key(a) - key(b));
  const total = items.reduce((s, p) => s + p.len, 0) || 1;
  let acc = 0;
  return items.map((p) => {
    const start = (acc / total) * (1 - penSpan);
    acc += p.len;
    return { d: p.d, len: p.len, tier: p.tier, start };
  });
};

export type PenHead = { x: number; y: number; tier: Tier };

/**
 * Heads of the strokes being drawn at `progress` (viewBox units), for the given tiers.
 * `unitsPerPx` must match the plate (InkDrawing pads each dash by 2 px).
 */
export const penHeads = (
  strokes: ScheduledStroke[],
  progress: number,
  penSpan: number,
  unitsPerPx: number,
  tiers: Tier[] = [3],
): PenHead[] => {
  const heads: PenHead[] = [];
  for (const s of strokes) {
    if (!tiers.includes(s.tier)) {
      continue;
    }
    const local = (progress - s.start) / Math.max(penSpan, 1e-6);
    if (local <= 0 || local >= 1) {
      continue;
    }
    const dash = s.len * 1.02 + 2 * unitsPerPx;
    const at = Math.min(s.len, dash * local);
    const p = getPointAtLength(s.d, at);
    if (p) {
      heads.push({ x: p.x, y: p.y, tier: s.tier });
    }
  }
  return heads;
};
