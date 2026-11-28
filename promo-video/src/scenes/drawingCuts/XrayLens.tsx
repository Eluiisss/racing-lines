import React from "react";
import { COLOR, STROKE } from "../../theme";
import { clamp01, pad } from "../../lib/ease";
import { SvgText } from "../../components/Primitives";
import { CAP, textWidth } from "./layout";

/**
 * The site's X-ray lens (`.bay__lens`): an ink ring with four inward crosshair ticks and a paper
 * halo; the `.xray-icon` + "X-RAY" label rides above the ring, the live sheet coordinate below it.
 * Frame pixels.
 */
export const XrayLens: React.FC<{
  cx: number;
  cy: number;
  r: number;
  /** Lens centre in drawing units (for the coordinate readout). */
  ux: number;
  uy: number;
  /** 0–1: label + readout reveal. */
  label: number;
}> = ({ cx, cy, r, ux, uy, label }) => {
  if (r <= 1) {
    return null;
  }
  const tick = Math.min(24, r * 0.25);
  const pl = clamp01(label);
  const size = 28;
  const coords = `X ${pad(ux, 4)} · Y ${pad(uy, 4)}`;
  const textW = textWidth("X-RAY", size, 0.08);
  // One row above the ring, centred: icon · X-RAY · live sheet coordinate.
  const rowW = 24 + 10 + textW + 22 + textWidth(coords, 22, 0.08);
  const lx = cx - rowW / 2;
  const ly = cy - r - 34;
  return (
    <g>
      {/* Paper halo (the site's 6px white box-shadow at 60%). */}
      <circle cx={cx} cy={cy} r={r + 6} fill="none" stroke={COLOR.paper} strokeOpacity={0.6} strokeWidth={10} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={COLOR.ink} strokeWidth={STROKE.ink} />
      <path
        d={`M${cx} ${cy - r}v${tick}M${cx} ${cy + r}v${-tick}M${cx - r} ${cy}h${tick}M${cx + r} ${cy}h${-tick}`}
        stroke={COLOR.ink}
        strokeWidth={STROKE.line}
      />
      {/* Centre mark, very small: the lens is a reticle, not a target. */}
      <path d={`M${cx - 7} ${cy}h14M${cx} ${cy - 7}v14`} stroke={COLOR.ink} strokeWidth={STROKE.hair} />
      {pl > 0 ? (
        <g opacity={pl}>
          {/* .xray-icon: ring + crosshair. */}
          <circle cx={lx + 12} cy={ly} r={11} fill={COLOR.paper} stroke={COLOR.ink} strokeWidth={STROKE.fine} />
          <path d={`M${lx + 12} ${ly - 5}v10M${lx + 7} ${ly}h10`} stroke={COLOR.ink} strokeWidth={STROKE.hair} />
          <SvgText x={lx + 34} y={ly + (size * CAP) / 2} size={size} color={COLOR.ink} weight={700} knockout>
            X-ray
          </SvgText>
          <SvgText x={lx + 34 + textW + 22} y={ly + (22 * CAP) / 2} size={22} color={COLOR.line} knockout>
            {coords}
          </SvgText>
        </g>
      ) : null}
    </g>
  );
};
