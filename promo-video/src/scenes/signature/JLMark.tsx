import React, { useMemo } from "react";
import { COLOR } from "../../theme";
import { EASE, clamp01, lerp, ramp } from "../../lib/ease";
import { useDrawing } from "../../lib/drawing";
import {
  HATCH_DRAW,
  HATCH_FILL,
  HATCH_SWEEP,
  LOGO,
  LOGO_BOX as BRAND_BOX,
  LOGO_SCALE as BRAND_SCALE,
  OUTLINE_SETTLE,
  PENS,
  PEN_FADE,
} from "./layout";

/**
 * The JL signature (assets/svg/jl-logo.svg: 4 closed outlines in signature order).
 *
 *  1. Pens: each outline traces itself in #000 (stroke-dashoffset), staggered like a hand signing,
 *     with a pen-tip dot riding the head of every active stroke.
 *  2. Seal: a 45° engineering hatch sweeps across the letterforms (clipped to them), the hatch
 *     lines thicken until they close up into solid #000, and the outline relaxes to the source's
 *     0.25-unit hairline — at rest the silhouette is exactly the original logo (fill + 0.25 stroke).
 *
 * SVG children in frame space (render inside <FrameSvg>).
 */

/** Outline weight while signing (px) and the source file's hairline (viewBox units). */
const PEN_PX = 3;
const SOURCE_HAIRLINE = 0.25;
/** Hatch pitch (perpendicular, px) and line weight (px). */
const HATCH_PITCH_PX = 10;
const HATCH_LINE_PX = 1.25;
/** Range of x + y covered by the letterforms (viewBox units), padded. */
const K_MIN = 58;
const K_MAX = 476;

/** Frame windows of the signature (the brand reel's defaults live in ./layout). */
export type JLMarkTiming = {
  pens: [number, number][];
  penFade: readonly number[];
  hatchSweep: [number, number];
  hatchDraw: number;
  hatchFill: [number, number];
  outlineSettle: [number, number];
};

export const BRAND_JL_TIMING: JLMarkTiming = {
  pens: PENS,
  penFade: PEN_FADE,
  hatchSweep: HATCH_SWEEP,
  hatchDraw: HATCH_DRAW,
  hatchFill: HATCH_FILL,
  outlineSettle: OUTLINE_SETTLE,
};

/** Where the mark sits: top-left of its box in frame px and px per viewBox unit. */
export type JLMarkPlacement = { x: number; y: number; scale: number };

export const JLMark: React.FC<{
  frame: number;
  /** Retimed windows for another scene length (default: the brand reel's scene 4). */
  timing?: JLMarkTiming;
  /** Position/size (default: centred, 640 px wide). */
  placement?: JLMarkPlacement;
  /** Unique clip-path id when several marks can be on screen. */
  clipId?: string;
}> = ({ frame: f, timing = BRAND_JL_TIMING, placement, clipId = "sig-jl-clip" }) => {
  const drawing = useDrawing("svg/jl-logo.svg");
  const { pens: PENS, penFade: PEN_FADE, hatchSweep: HATCH_SWEEP, hatchDraw: HATCH_DRAW, hatchFill: HATCH_FILL, outlineSettle: OUTLINE_SETTLE } = timing;
  const LOGO_SCALE = placement?.scale ?? BRAND_SCALE;
  const LOGO_BOX = placement ?? { x: BRAND_BOX.x, y: BRAND_BOX.y };

  const hatch = useMemo(() => {
    const pitch = (HATCH_PITCH_PX / LOGO_SCALE) * Math.SQRT2;
    const lines: { k: number; d: string; len: number }[] = [];
    const ext = LOGO.vbH + 12;
    for (let k = K_MIN; k <= K_MAX; k += pitch) {
      // x + y = k, drawn bottom-left → top-right across the whole box.
      lines.push({ k, d: `M${k - ext + 6} ${ext - 6}L${k + 6} ${-6}`, len: ext * Math.SQRT2 });
    }
    return lines;
  }, [LOGO_SCALE]);

  if (!drawing || f < PENS[0][0]) {
    return null;
  }

  const unit = 1 / LOGO_SCALE;
  const settle = ramp(f, OUTLINE_SETTLE[0], OUTLINE_SETTLE[1], EASE.out);
  const penWidth = lerp(PEN_PX * unit, SOURCE_HAIRLINE, settle);
  const fillDone = f >= HATCH_FILL[1];
  const thick = ramp(f, HATCH_FILL[0], HATCH_FILL[1], EASE.linear);
  const hatchWidth = lerp(HATCH_LINE_PX * unit, (HATCH_PITCH_PX * unit) * 1.2, thick);

  return (
    <g transform={`translate(${LOGO_BOX.x} ${LOGO_BOX.y}) scale(${LOGO_SCALE})`}>
      <defs>
        <clipPath id={clipId}>
          {drawing.mass.map((m, i) => (
            <path key={i} d={m.d} />
          ))}
        </clipPath>
      </defs>

      {/* Seal: hatch → solid. */}
      {fillDone ? (
        <g fill={COLOR.black}>
          {drawing.mass.map((m, i) => (
            <path key={i} d={m.d} />
          ))}
        </g>
      ) : f >= HATCH_SWEEP[0] ? (
        <g clipPath={`url(#${clipId})`} stroke={COLOR.black} strokeWidth={hatchWidth} fill="none" strokeLinecap="butt">
          {hatch.map((h, i) => {
            const t0 = lerp(HATCH_SWEEP[0], HATCH_SWEEP[1], (h.k - K_MIN) / (K_MAX - K_MIN));
            const p = ramp(f, t0, t0 + HATCH_DRAW, EASE.out);
            if (p <= 0) {
              return null;
            }
            return (
              <path
                key={i}
                d={h.d}
                strokeDasharray={p < 1 ? `${h.len * p} ${h.len}` : undefined}
              />
            );
          })}
        </g>
      ) : null}

      {/* Pens: the four outlines in signature order. */}
      <g fill="none" stroke={COLOR.black} strokeLinecap="round" strokeLinejoin="round">
        {drawing.ink.map((path, i) => {
          const [a, b] = PENS[i] ?? PENS[PENS.length - 1];
          const p = ramp(f, a, b, EASE.snap);
          if (p <= 0) {
            return null;
          }
          const dash = path.len * 1.02 + 2 * unit;
          return (
            <path
              key={i}
              d={path.d}
              strokeWidth={penWidth}
              strokeOpacity={clamp01(p / (PEN_FADE[i] ?? PEN_FADE[PEN_FADE.length - 1]))}
              strokeDasharray={p < 1 ? `${dash} ${dash}` : undefined}
              strokeDashoffset={p < 1 ? dash * (1 - p) : undefined}
            />
          );
        })}
      </g>

      {/* Pen tips. */}
      <g fill="none" stroke={COLOR.black} strokeLinecap="round">
        {drawing.ink.map((path, i) => {
          const [a, b] = PENS[i] ?? PENS[PENS.length - 1];
          const p = ramp(f, a, b, EASE.snap);
          if (p <= (PEN_FADE[i] ?? PEN_FADE[PEN_FADE.length - 1]) || p >= 0.995) {
            return null;
          }
          const dash = path.len * 1.02 + 2 * unit;
          return (
            <path
              key={i}
              d={path.d}
              strokeWidth={7 * unit}
              strokeDasharray={`${0.01} ${dash * 2}`}
              strokeDashoffset={-dash * p}
            />
          );
        })}
      </g>
    </g>
  );
};
