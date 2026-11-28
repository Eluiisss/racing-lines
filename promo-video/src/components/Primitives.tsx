import React from "react";
import { COLOR, FONT_FAMILY, OPACITY, STROKE, TRACKING, TYPE, VIDEO, lineAlpha } from "../theme";
import { clamp01 } from "../lib/ease";

/**
 * Drafting primitives. All coordinates are FRAME pixels (1080×1920) and every component renders
 * SVG children, so place them inside <FrameSvg> (or any <svg> using frame coordinates).
 * Every primitive takes `progress` (0–1) and is a pure function of it: drive it with ramp().
 */

/* ---------------------------------------------------------------------------------------- */

export const FrameSvg: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ children, style }) => (
  <svg
    width={VIDEO.width}
    height={VIDEO.height}
    viewBox={`0 0 ${VIDEO.width} ${VIDEO.height}`}
    style={{ position: "absolute", left: 0, top: 0, overflow: "visible", ...style }}
  >
    {children}
  </svg>
);

/* ---------------------------------------------------------------------------------------- */

export type SvgTextProps = {
  x: number;
  y: number;
  children: React.ReactNode;
  size?: number;
  color?: string;
  weight?: number;
  anchor?: "start" | "middle" | "end";
  /** Letter-spacing (CSS length). Defaults to the site's .label tracking. */
  tracking?: string;
  /** Uppercase the string children (like the site's .label). */
  upper?: boolean;
  /** Paper-coloured halo so text stays legible over linework. */
  knockout?: boolean;
  opacity?: number;
  /** Type-on: 0–1 fraction of characters visible (string children only). */
  typeOn?: number;
};

/** Monospace technical label, the SVG twin of the site's `.label`. */
export const SvgText: React.FC<SvgTextProps> = ({
  x,
  y,
  children,
  size = TYPE.small,
  color = COLOR.line,
  weight = 500,
  anchor = "start",
  tracking = TRACKING.label,
  upper = true,
  knockout = false,
  opacity = 1,
  typeOn,
}) => {
  let content = children;
  if (typeof children === "string") {
    const s = upper ? children.toUpperCase() : children;
    content = typeOn === undefined ? s : s.slice(0, Math.round(s.length * clamp01(typeOn)));
  }
  return (
    <text
      x={x}
      y={y}
      fill={color}
      opacity={opacity}
      fontFamily={FONT_FAMILY}
      fontSize={size}
      fontWeight={weight}
      textAnchor={anchor}
      style={{ letterSpacing: tracking, fontVariantNumeric: "tabular-nums" }}
      stroke={knockout ? COLOR.paper : undefined}
      strokeWidth={knockout ? Math.max(6, size * 0.35) : undefined}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {content}
    </text>
  );
};

/* ---------------------------------------------------------------------------------------- */

export type LineStyle = {
  stroke?: string;
  /** Stroke opacity. #666666 should sit in 0.3–0.8. */
  opacity?: number;
  width?: number;
  dash?: string;
};

/** Straight line that draws from its start (or grows out from its midpoint). */
export const DrawLine: React.FC<
  { x1: number; y1: number; x2: number; y2: number; progress?: number; from?: "start" | "center" | "end" } & LineStyle
> = ({ x1, y1, x2, y2, progress = 1, from = "start", stroke = COLOR.line, opacity = OPACITY.strong, width = STROKE.fine, dash }) => {
  const p = clamp01(progress);
  if (p <= 0) {
    return null;
  }
  let a = [x1, y1];
  let b = [x2, y2];
  if (from === "start") {
    b = [x1 + (x2 - x1) * p, y1 + (y2 - y1) * p];
  } else if (from === "end") {
    a = [x2 + (x1 - x2) * p, y2 + (y1 - y2) * p];
  } else {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    a = [mx + (x1 - mx) * p, my + (y1 - my) * p];
    b = [mx + (x2 - mx) * p, my + (y2 - my) * p];
  }
  return (
    <line
      x1={a[0]}
      y1={a[1]}
      x2={b[0]}
      y2={b[1]}
      stroke={stroke}
      strokeOpacity={opacity}
      strokeWidth={width}
      strokeDasharray={dash}
      strokeLinecap="butt"
    />
  );
};

/** Circle/arc swept like a compass from `startAngle` (deg, 0 = 3 o'clock, -90 = 12 o'clock). */
export const DrawCircle: React.FC<
  { cx: number; cy: number; r: number; progress?: number; startAngle?: number; sweep?: number } & LineStyle
> = ({ cx, cy, r, progress = 1, startAngle = -90, sweep = 360, stroke = COLOR.line, opacity = OPACITY.strong, width = STROKE.fine, dash }) => {
  const p = clamp01(progress);
  if (p <= 0 || r <= 0) {
    return null;
  }
  const circumference = 2 * Math.PI * r;
  const visible = circumference * (sweep / 360) * p;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill="none"
      stroke={stroke}
      strokeOpacity={opacity}
      strokeWidth={width}
      strokeDasharray={dash ?? `${visible} ${circumference + 1}`}
      transform={`rotate(${startAngle} ${cx} ${cy})`}
    />
  );
};

/** Filled arrowhead whose tip sits on (x, y), pointing along `angle` (deg). */
export const Arrowhead: React.FC<{ x: number; y: number; angle: number; size?: number; color?: string; opacity?: number }> = ({
  x,
  y,
  angle,
  size = 14,
  color = COLOR.line,
  opacity = OPACITY.strong,
}) => (
  <path
    d={`M0 0 L${-size} ${size * 0.32} L${-size} ${-size * 0.32} Z`}
    fill={color}
    fillOpacity={opacity}
    transform={`translate(${x} ${y}) rotate(${angle})`}
  />
);

/* ---------------------------------------------------------------------------------------- */

export type DimensionLineProps = {
  /** The two measured points (on the object). */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Perpendicular offset of the dimension line from the measured points (px, sign = side). */
  offset?: number;
  /** Text centred on the dimension line, e.g. "4,763". */
  label?: string;
  labelSize?: number;
  progress?: number;
  color?: string;
  opacity?: number;
  width?: number;
  /** "arrow" (engineering) or "tick" (architectural 45° slashes). */
  terminator?: "arrow" | "tick";
};

/**
 * Engineering dimension: extension lines from the object, a dimension line with terminators,
 * and a knocked-out label. Draws as: extension lines → line grows from centre → label types on.
 */
export const DimensionLine: React.FC<DimensionLineProps> = ({
  x1,
  y1,
  x2,
  y2,
  offset = 40,
  label,
  labelSize = TYPE.micro,
  progress = 1,
  color = COLOR.line,
  opacity = OPACITY.strong,
  width = STROKE.hair,
  terminator = "arrow",
}) => {
  const p = clamp01(progress);
  if (p <= 0) {
    return null;
  }
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Perpendicular (left-hand normal).
  const nx = -uy;
  const ny = ux;
  const gap = 6 * Math.sign(offset || 1);
  const over = 10 * Math.sign(offset || 1);
  const ax = x1 + nx * offset;
  const ay = y1 + ny * offset;
  const bx = x2 + nx * offset;
  const by = y2 + ny * offset;

  const pExt = clamp01(p / 0.35);
  const pLine = clamp01((p - 0.2) / 0.5);
  const pLabel = clamp01((p - 0.55) / 0.45);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const midx = (ax + bx) / 2;
  const midy = (ay + by) / 2;
  const textAngle = angle > 90 || angle < -90 ? angle + 180 : angle;

  return (
    <g>
      <DrawLine x1={x1 + nx * gap} y1={y1 + ny * gap} x2={ax + nx * over} y2={ay + ny * over} progress={pExt} stroke={color} opacity={opacity * 0.75} width={width} />
      <DrawLine x1={x2 + nx * gap} y1={y2 + ny * gap} x2={bx + nx * over} y2={by + ny * over} progress={pExt} stroke={color} opacity={opacity * 0.75} width={width} />
      <DrawLine x1={ax} y1={ay} x2={bx} y2={by} progress={pLine} from="center" stroke={color} opacity={opacity} width={width} />
      {pLine >= 0.98 ? (
        terminator === "arrow" ? (
          <>
            <Arrowhead x={ax} y={ay} angle={angle + 180} color={color} opacity={opacity} size={12} />
            <Arrowhead x={bx} y={by} angle={angle} color={color} opacity={opacity} size={12} />
          </>
        ) : (
          <>
            <DrawLine x1={ax - 8 * (ux + nx)} y1={ay - 8 * (uy + ny)} x2={ax + 8 * (ux + nx)} y2={ay + 8 * (uy + ny)} stroke={COLOR.ink} opacity={1} width={STROKE.fine} />
            <DrawLine x1={bx - 8 * (ux + nx)} y1={by - 8 * (uy + ny)} x2={bx + 8 * (ux + nx)} y2={by + 8 * (uy + ny)} stroke={COLOR.ink} opacity={1} width={STROKE.fine} />
          </>
        )
      ) : null}
      {label && pLabel > 0 ? (
        <g transform={`rotate(${textAngle} ${midx} ${midy})`}>
          <SvgText x={midx} y={midy + labelSize * 0.35} size={labelSize} anchor="middle" color={COLOR.ink} knockout typeOn={pLabel}>
            {label}
          </SvgText>
        </g>
      ) : null}
    </g>
  );
};

/* ---------------------------------------------------------------------------------------- */

export type CalloutProps = {
  /** Anchor on the object. */
  ax: number;
  ay: number;
  /** Elbow point. */
  ex: number;
  ey: number;
  /** Horizontal run after the elbow (signed px). */
  run?: number;
  label: string;
  sub?: string;
  size?: number;
  progress?: number;
  color?: string;
};

/** Leader-line callout: dot on the object → elbow → shelf → label (+ optional sub-label). */
export const Callout: React.FC<CalloutProps> = ({ ax, ay, ex, ey, run = 120, label, sub, size = TYPE.small, progress = 1, color = COLOR.line }) => {
  const p = clamp01(progress);
  if (p <= 0) {
    return null;
  }
  const p1 = clamp01(p / 0.4);
  const p2 = clamp01((p - 0.3) / 0.3);
  const pText = clamp01((p - 0.5) / 0.5);
  const endX = ex + run;
  const anchor = run >= 0 ? "start" : "end";
  const tx = endX + (run >= 0 ? 10 : -10);
  return (
    <g>
      <circle cx={ax} cy={ay} r={4.5 * clamp01(p / 0.15)} fill={COLOR.ink} />
      <DrawLine x1={ax} y1={ay} x2={ex} y2={ey} progress={p1} stroke={color} opacity={OPACITY.strong} width={STROKE.hair} />
      <DrawLine x1={ex} y1={ey} x2={endX} y2={ey} progress={p2} stroke={color} opacity={OPACITY.strong} width={STROKE.hair} />
      {pText > 0 ? (
        <>
          <SvgText x={tx} y={ey + size * 0.35} size={size} anchor={anchor} color={COLOR.ink} weight={600} knockout typeOn={pText}>
            {label}
          </SvgText>
          {sub ? (
            <SvgText x={tx} y={ey + size * 0.35 + size * 1.25} size={size * 0.8} anchor={anchor} color={COLOR.line} knockout typeOn={pText}>
              {sub}
            </SvgText>
          ) : null}
        </>
      ) : null}
    </g>
  );
};

/* ---------------------------------------------------------------------------------------- */

export type CrosshairProps = {
  x: number;
  y: number;
  /** 0–1: horizontal halves slide in from the left/right extents to the datum. */
  progressH?: number;
  /** 0–1: vertical halves slide in from the top/bottom extents. */
  progressV?: number;
  /** Clear gap around the datum (px). */
  gap?: number;
  extentX?: [number, number];
  extentY?: [number, number];
  stroke?: string;
  opacity?: number;
  width?: number;
};

/**
 * Converging crosshair. At progress 0 each half is a short stub at its frame edge; at 1 it
 * spans edge → datum (minus `gap`). Pair with <DrawCircle> for a reticle.
 */
export const Crosshair: React.FC<CrosshairProps> = ({
  x,
  y,
  progressH = 1,
  progressV = 1,
  gap = 18,
  extentX = [0, VIDEO.width],
  extentY = [0, VIDEO.height],
  stroke = COLOR.ink,
  opacity = 1,
  width = STROKE.fine,
}) => {
  const h = clamp01(progressH);
  const v = clamp01(progressV);
  return (
    <g>
      {h > 0 ? (
        <>
          <DrawLine x1={extentX[0]} y1={y} x2={x - gap} y2={y} progress={h} stroke={stroke} opacity={opacity} width={width} />
          <DrawLine x1={extentX[1]} y1={y} x2={x + gap} y2={y} progress={h} stroke={stroke} opacity={opacity} width={width} />
        </>
      ) : null}
      {v > 0 ? (
        <>
          <DrawLine x1={x} y1={extentY[0]} x2={x} y2={y - gap} progress={v} stroke={stroke} opacity={opacity} width={width} />
          <DrawLine x1={x} y1={extentY[1]} x2={x} y2={y + gap} progress={v} stroke={stroke} opacity={opacity} width={width} />
        </>
      ) : null}
    </g>
  );
};

/** Registration corner ticks around a rect (the site's `.ticks`, all four corners). */
export const CornerTicks: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  size?: number;
  progress?: number;
  stroke?: string;
  width?: number;
  opacity?: number;
}> = ({ x, y, w, h, size = 28, progress = 1, stroke = COLOR.ink, width = STROKE.line, opacity = 1 }) => {
  const s = size * clamp01(progress);
  if (s <= 0) {
    return null;
  }
  const d = [
    `M${x} ${y + s}V${y}H${x + s}`,
    `M${x + w - s} ${y}H${x + w}V${y + s}`,
    `M${x + w} ${y + h - s}V${y + h}H${x + w - s}`,
    `M${x + s} ${y + h}H${x}V${y + h - s}`,
  ].join("");
  return <path d={d} fill="none" stroke={stroke} strokeOpacity={opacity} strokeWidth={width} strokeLinecap="square" />;
};

/** Printer's registration mark: circle + cross. */
export const RegMark: React.FC<{ x: number; y: number; r?: number; progress?: number; stroke?: string; opacity?: number }> = ({
  x,
  y,
  r = 14,
  progress = 1,
  stroke = COLOR.ink,
  opacity = 1,
}) => {
  const p = clamp01(progress);
  if (p <= 0) {
    return null;
  }
  return (
    <g>
      <DrawCircle cx={x} cy={y} r={r} progress={p} stroke={stroke} opacity={opacity} width={STROKE.hair} />
      <DrawLine x1={x - r * 1.6} y1={y} x2={x + r * 1.6} y2={y} progress={p} from="center" stroke={stroke} opacity={opacity} width={STROKE.hair} />
      <DrawLine x1={x} y1={y - r * 1.6} x2={x} y2={y + r * 1.6} progress={p} from="center" stroke={stroke} opacity={opacity} width={STROKE.hair} />
    </g>
  );
};

/**
 * Measurement ticks along a straight segment (a scale bar / ruler edge).
 * `step` px between minor ticks; every `majorEvery`-th tick is long. `offset` scrolls the ticks.
 */
export const TickScale: React.FC<{
  x: number;
  y: number;
  length: number;
  orientation?: "h" | "v";
  step?: number;
  majorEvery?: number;
  minor?: number;
  major?: number;
  offset?: number;
  progress?: number;
  /** Ticks grow toward -normal when true. */
  flip?: boolean;
  color?: string;
  opacity?: number;
}> = ({
  x,
  y,
  length,
  orientation = "h",
  step = 10,
  majorEvery = 10,
  minor = 8,
  major = 18,
  offset = 0,
  progress = 1,
  flip = false,
  color = COLOR.line,
  opacity = OPACITY.soft,
}) => {
  const p = clamp01(progress);
  if (p <= 0) {
    return null;
  }
  const visible = length * p;
  const first = Math.ceil(offset / step) * step - offset;
  const parts: string[] = [];
  for (let s = first; s <= visible; s += step) {
    const index = Math.round((s + offset) / step);
    const tick = index % majorEvery === 0 ? major : index % (majorEvery / 2) === 0 ? (minor + major) / 2 : minor;
    const t = flip ? -tick : tick;
    if (orientation === "h") {
      parts.push(`M${x + s} ${y}v${t}`);
    } else {
      parts.push(`M${x} ${y + s}h${t}`);
    }
  }
  return (
    <path d={parts.join("")} stroke={color} strokeOpacity={opacity} strokeWidth={STROKE.hair} fill="none" />
  );
};

export { lineAlpha };
