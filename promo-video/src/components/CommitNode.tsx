import React from "react";
import { COLOR, STROKE } from "../theme";
import { clamp01 } from "../lib/ease";

/**
 * A commit-tree node, matching the site's `.commit__node` (ring + inner dot) and the X-ray
 * variant `.commit--xray .commit__node` (ring with crosshair ticks). SVG; frame coordinates.
 */
export type CommitNodeProps = {
  x: number;
  y: number;
  r?: number;
  /** 0–1 ring draws in (compass sweep). */
  ring?: number;
  /** 0–1 inner dot scale (the "pop"). The site's resting dot is 0.45; hover is 1. */
  dot?: number;
  xray?: boolean;
  stroke?: string;
};

export const CommitNode: React.FC<CommitNodeProps> = ({ x, y, r = 20, ring = 1, dot = 1, xray = false, stroke = COLOR.ink }) => {
  const pr = clamp01(ring);
  const pd = Math.max(0, dot);
  if (pr <= 0 && pd <= 0) {
    return null;
  }
  const c = 2 * Math.PI * r;
  const inner = (r - 6) * pd * (xray ? 0.55 : 1);
  const tick = r * 0.42;
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={COLOR.paper} fillOpacity={pr > 0 ? 1 : 0} />
      <circle
        cx={x}
        cy={y}
        r={r}
        fill="none"
        stroke={stroke}
        strokeWidth={STROKE.ink}
        strokeDasharray={pr < 1 ? `${c * pr} ${c + 1}` : undefined}
        transform={`rotate(-90 ${x} ${y})`}
      />
      {xray && pr >= 1 ? (
        <path
          d={`M${x} ${y - r}v${tick}M${x} ${y + r}v${-tick}M${x - r} ${y}h${tick}M${x + r} ${y}h${-tick}`}
          stroke={stroke}
          strokeWidth={STROKE.ink}
        />
      ) : null}
      {inner > 0 ? <circle cx={x} cy={y} r={inner} fill={stroke} /> : null}
    </g>
  );
};
