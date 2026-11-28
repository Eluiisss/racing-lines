import React, { useMemo } from "react";
import { COLOR, OPACITY } from "../theme";
import type { Box, PreparedDrawing, Tier } from "../lib/drawing";

export type TierStyle = {
  stroke: string;
  /** Stroke opacity (keep #666666 inside 0.3–0.8; #2C2C2C / #000 may be 1). */
  opacity: number;
  /** Stroke width in SCREEN pixels (converted to viewBox units internally). */
  width: number;
};

export const DEFAULT_TIER_STYLE: Record<Tier, TierStyle> = {
  1: { stroke: COLOR.line, opacity: OPACITY.soft, width: 1.25 },
  2: { stroke: COLOR.line, opacity: OPACITY.strong, width: 1.75 },
  3: { stroke: COLOR.ink, opacity: 1, width: 2.5 },
};

export type DrawOrder =
  /** Document order from the prepared file (silhouette first, then detail). */
  | "file"
  /** Plotter sweep along x. */
  | "left-to-right"
  | "right-to-left"
  /** Sweep along y. */
  | "top-to-bottom"
  /** Outward from `origin` (viewBox units) — e.g. from a crosshair datum. */
  | "radial";

export type InkDrawingProps = {
  drawing: PreparedDrawing;
  /** Rendered width in px; height follows the viewBox aspect ratio. */
  width: number;
  /** 0–1 global draw-on progress. 1 = every stroke complete. */
  progress: number;
  /**
   * Fraction of the timeline each stroke takes to draw. Small (0.02) ≈ a single pen;
   * large (0.4) ≈ many pens at once. Default 0.18.
   */
  penSpan?: number;
  order?: DrawOrder;
  /** Origin for `radial` order, in viewBox units. Defaults to the viewBox centre. */
  origin?: [number, number];
  /** Only include strokes whose bbox intersects this viewBox-space rect. */
  region?: Box;
  /** Skip strokes shorter than this (viewBox units). */
  minLength?: number;
  /** Per-tier overrides. */
  tierStyle?: Partial<Record<Tier, Partial<TierStyle>>>;
  /** Global multiplier for stroke widths (e.g. 1.5 for heavier ink). */
  weight?: number;
  /** 0–1 opacity of the dark #2C2C2C masses (tyres, glass). 0 = linework only. */
  massOpacity?: number;
  /** Pen-tip marker: draws a small #2C2C2C dot at the head of each active stroke. */
  showPenTips?: boolean;
  style?: React.CSSProperties;
};

type Scheduled = {
  d: string;
  len: number;
  tier: Tier;
  start: number;
};

const intersects = (a: Box, b: Box) =>
  a[0] <= b[0] + b[2] && a[0] + a[2] >= b[0] && a[1] <= b[1] + b[3] && a[1] + a[3] >= b[1];

/**
 * Renders a prepared drawing as live strokes that "draw on" with stroke-dashoffset,
 * like a pen plotter tracing an engineering plan. Pure function of `progress`.
 */
export const InkDrawing: React.FC<InkDrawingProps> = ({
  drawing,
  width,
  progress,
  penSpan = 0.18,
  order = "file",
  origin,
  region,
  minLength = 0,
  tierStyle,
  weight = 1,
  massOpacity = 0,
  showPenTips = false,
  style,
}) => {
  const [vx, vy, vw, vh] = drawing.viewBox;
  const height = (width * vh) / vw;
  const unitsPerPx = vw / width;

  const schedule: Scheduled[] = useMemo(() => {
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
  }, [drawing, order, origin, region, minLength, penSpan, vx, vy, vw, vh]);

  const styles = useMemo(() => {
    const merged = { ...DEFAULT_TIER_STYLE };
    for (const t of [1, 2, 3] as Tier[]) {
      merged[t] = { ...DEFAULT_TIER_STYLE[t], ...(tierStyle?.[t] ?? {}) };
    }
    return merged;
  }, [tierStyle]);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`${vx} ${vy} ${vw} ${vh}`}
      style={{ overflow: "visible", display: "block", ...style }}
    >
      {massOpacity > 0 ? (
        <g fill={COLOR.ink} opacity={massOpacity}>
          {drawing.mass.map((m, i) => (
            <path key={i} d={m.d} />
          ))}
        </g>
      ) : null}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {schedule.map((p, i) => {
          const local = penSpan <= 0 ? (progress >= p.start ? 1 : 0) : (progress - p.start) / penSpan;
          if (local <= 0) {
            return null;
          }
          const t = Math.min(1, local);
          const s = styles[p.tier];
          // Dash a little longer than the measured length so a finished stroke never shows a gap.
          const dash = p.len * 1.02 + 2 * unitsPerPx;
          return (
            <path
              key={i}
              d={p.d}
              stroke={s.stroke}
              strokeOpacity={s.opacity}
              strokeWidth={s.width * weight * unitsPerPx}
              strokeDasharray={t < 1 ? `${dash} ${dash}` : undefined}
              strokeDashoffset={t < 1 ? dash * (1 - t) : undefined}
            />
          );
        })}
      </g>
      {showPenTips ? (
        <g fill={COLOR.ink}>
          {schedule.map((p, i) => {
            const local = (progress - p.start) / Math.max(penSpan, 1e-6);
            if (local <= 0 || local >= 1) {
              return null;
            }
            // Tip marker: one short dash sitting at the head of the stroke (pattern starts with the
            // gap via a negative offset, so round caps never leave a dot at the stroke's origin).
            const dash = p.len * 1.02 + 2 * unitsPerPx;
            const head = dash * local;
            const tip = 3 * unitsPerPx;
            return (
              <path
                key={i}
                d={p.d}
                fill="none"
                stroke={COLOR.ink}
                strokeWidth={3.5 * unitsPerPx}
                strokeLinecap="round"
                strokeDasharray={`${tip} ${dash * 2 + tip}`}
                strokeDashoffset={-(head - tip)}
              />
            );
          })}
        </g>
      ) : null}
    </svg>
  );
};
