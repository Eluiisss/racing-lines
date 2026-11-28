import React from "react";
import { AbsoluteFill } from "remotion";
import { COLOR, FONT_FAMILY, OPACITY, STROKE, VIDEO } from "../theme";
import { clamp01 } from "../lib/ease";

/**
 * Drafting-sheet background: white paper, the site's dot grid, a major line grid and edge rulers.
 * Everything is #666666 at 30–50% opacity (the "far" depth layer).
 *
 * - `reveal` 0→1 grows the major grid lines outward from the centre (cold open). At 0 the dot
 *   grid, the rulers and a small patch of major grid round the centre are already on the sheet
 *   (frame 0 is the reel's default poster frame: never a blank page).
 * - `drift` scrolls the whole texture slowly (px) for parallax.
 * - `opacity` fades the texture away (end card holds on plain white).
 */
export type PaperProps = {
  reveal?: number;
  drift?: { x: number; y: number };
  opacity?: number;
};

const DOT_STEP = 40;
const MAJOR_STEP = 200;
const RULER = 34;

const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * Paper coordinates of the frame's top-left corner (before drift). Chosen so the major grid lines
 * (which run through the frame centre) fall on round ruler values: the centre node reads
 * (600, 1000), and every labelled ruler major (0200, 0400, …) sits on a grid line.
 */
export const PAPER_ORIGIN = { x: 60, y: 40 } as const;

export const Paper: React.FC<PaperProps> = ({ reveal = 1, drift = { x: 0, y: 0 }, opacity = 1 }) => {
  const { width: W, height: H } = VIDEO;
  const cx = W / 2;
  const cy = H / 2;
  const r = clamp01(reveal);

  // Major grid aligned so the frame centre sits on a line, then drifted.
  const ox = mod(cx + drift.x, MAJOR_STEP);
  const oy = mod(cy + drift.y, MAJOR_STEP);
  const vertical: number[] = [];
  for (let x = ox; x <= W; x += MAJOR_STEP) vertical.push(x);
  const horizontal: number[] = [];
  for (let y = oy; y <= H; y += MAJOR_STEP) horizontal.push(y);

  // Stagger: lines nearer the centre start growing first.
  const grow = (dist: number, maxDist: number) => clamp01(0.3 + r * 1.3 - (dist / maxDist) * 0.6);

  const gridPath = [
    ...vertical.map((x) => {
      const g = grow(Math.abs(x - cx), cx);
      return g > 0 ? `M${x} ${cy - cy * g}V${cy + cy * g}` : "";
    }),
    ...horizontal.map((y) => {
      const g = grow(Math.abs(y - cy), cy);
      return g > 0 ? `M${cx - cx * g} ${y}H${cx + cx * g}` : "";
    }),
  ].join("");

  // Rulers (left + top margins) scroll with the drift; the value under screen position s is
  // s - drift + PAPER_ORIGIN.
  const rulerTicks = (length: number, off: number, horizontal: boolean) => {
    const parts: string[] = [];
    const labels: { pos: number; text: string }[] = [];
    const start = mod(off, 10);
    for (let s = start; s <= length; s += 10) {
      const unit = Math.round((s - off + (horizontal ? PAPER_ORIGIN.x : PAPER_ORIGIN.y)) / 10);
      const tick = mod(unit, 10) === 0 ? 16 : mod(unit, 5) === 0 ? 10 : 6;
      parts.push(horizontal ? `M${s} ${RULER}v${-tick}` : `M${RULER} ${s}h${-tick}`);
      if (mod(unit, 20) === 0 && unit >= 0) {
        labels.push({ pos: s, text: String(unit * 10).padStart(4, "0") });
      }
    }
    return { d: parts.join(""), labels };
  };
  const topRuler = rulerTicks(W, drift.x, true);
  const leftRuler = rulerTicks(H, drift.y, false);
  const rulerOpacity = clamp01(0.6 + r * 2);
  const dotOpacity = OPACITY.faint;

  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.paper }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, opacity }}>
        <defs>
          <pattern
            id="paper-dots"
            width={DOT_STEP}
            height={DOT_STEP}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${mod(cx + drift.x, DOT_STEP)} ${mod(cy + drift.y, DOT_STEP)})`}
          >
            <circle cx={0} cy={0} r={1.7} fill={COLOR.line} />
            <circle cx={DOT_STEP} cy={0} r={1.7} fill={COLOR.line} />
            <circle cx={0} cy={DOT_STEP} r={1.7} fill={COLOR.line} />
            <circle cx={DOT_STEP} cy={DOT_STEP} r={1.7} fill={COLOR.line} />
          </pattern>
        </defs>
        {dotOpacity > 0 ? <rect width={W} height={H} fill="url(#paper-dots)" opacity={dotOpacity} /> : null}
        {gridPath ? (
          <path d={gridPath} stroke={COLOR.line} strokeOpacity={OPACITY.faint} strokeWidth={STROKE.hair} fill="none" />
        ) : null}
        {rulerOpacity > 0 ? (
          <g opacity={rulerOpacity}>
            <path d={`M0 ${RULER}H${W}M${RULER} 0V${H}`} stroke={COLOR.line} strokeOpacity={OPACITY.soft} strokeWidth={STROKE.hair} />
            <path d={topRuler.d} stroke={COLOR.line} strokeOpacity={OPACITY.soft} strokeWidth={STROKE.hair} fill="none" />
            <path d={leftRuler.d} stroke={COLOR.line} strokeOpacity={OPACITY.soft} strokeWidth={STROKE.hair} fill="none" />
            {topRuler.labels.map((l) =>
              l.pos > RULER + 20 && l.pos < W - 20 ? (
                <text key={`t${l.pos}`} x={l.pos + 4} y={14} fontFamily={FONT_FAMILY} fontSize={13} fill={COLOR.line} fillOpacity={OPACITY.soft}>
                  {l.text}
                </text>
              ) : null,
            )}
            {leftRuler.labels.map((l) =>
              l.pos > RULER + 20 && l.pos < H - 20 ? (
                <text
                  key={`l${l.pos}`}
                  x={14}
                  y={l.pos + 4}
                  fontFamily={FONT_FAMILY}
                  fontSize={13}
                  fill={COLOR.line}
                  fillOpacity={OPACITY.soft}
                  transform={`rotate(-90 14 ${l.pos + 4})`}
                >
                  {l.text}
                </text>
              ) : null,
            )}
          </g>
        ) : null}
      </svg>
    </AbsoluteFill>
  );
};
