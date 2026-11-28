import React, { useMemo } from "react";
import { COLOR } from "../../theme";
import type { PreparedDrawing } from "../../lib/drawing";
import { DEFAULT_TIER_STYLE, type TierStyle } from "../../components/InkDrawing";
import { chainInk, contourRunsFrom, findInk, pointAtBearing, type ContourRun, type Pt } from "./penRuns";
import { ARCH_PENS, DIM_ARCH, P207, SCALE, TYRE_PENS, contourDrawn, type ContourSpec } from "./layout";

/**
 * The long silhouette strokes outside the rim, each set off by the dimension that measured it:
 * Ø lands → two pens trace the tyre up both flanks from the ground contact; R lands → two pens
 * trace the arch lip both ways from the point the arrow touched. Constant pen speed, so the cut
 * at 90 always falls mid-stroke.
 */

export type ArchContact = {
  /** Contact point of the R arrow on the arch lip (drawing units). */
  point: Pt;
  /** Its distance from datum A (= the hub), drawing units. */
  r: number;
};

export type Contours = {
  tyre: ContourRun[];
  arch: ContourRun[];
  contact: ArchContact | null;
};

/** Measured once per drawing. Strokes are found by their data-bbox, so re-ordering is harmless. */
export const useContours = (drawing: PreparedDrawing | null): Contours | null =>
  useMemo(() => {
    if (!drawing) {
      return null;
    }
    const tyreIndex = findInk(drawing, P207.tyre.bbox);
    const tyre = tyreIndex >= 0 ? contourRunsFrom(chainInk(drawing, [tyreIndex]), P207.tyre.ground) : [];

    const archIndices = P207.arch.map((b) => findInk(drawing, b));
    let arch: ContourRun[] = [];
    let contact: ArchContact | null = null;
    if (archIndices.every((i) => i >= 0)) {
      const chain = chainInk(drawing, archIndices);
      const point = pointAtBearing(chain.segs, P207.hub, DIM_ARCH.bearing);
      contact = { point, r: Math.hypot(point[0] - P207.hub[0], point[1] - P207.hub[1]) };
      arch = contourRunsFrom(chain, point);
    }
    return { tyre, arch, contact };
  }, [drawing]);

const Run: React.FC<{ run: ContourRun; drawn: number; style: TierStyle; unitsPerPx: number }> = ({ run, drawn, style, unitsPerPx }) => {
  if (drawn <= 0) {
    return null;
  }
  const t = Math.min(1, drawn / run.len);
  const dash = run.len * 1.02 + 2 * unitsPerPx;
  const head = dash * t;
  const tip = 2.5 * unitsPerPx;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path
        d={run.d}
        stroke={style.stroke}
        strokeOpacity={style.opacity}
        strokeWidth={style.width * unitsPerPx}
        strokeDasharray={t < 1 ? `${dash} ${dash}` : undefined}
        strokeDashoffset={t < 1 ? dash * (1 - t) : undefined}
      />
      {t < 1 && head >= 4 * unitsPerPx ? (
        <path
          d={run.d}
          stroke={COLOR.ink}
          strokeWidth={4 * unitsPerPx}
          strokeDasharray={`${tip} ${dash * 2 + tip}`}
          strokeDashoffset={-(head - tip)}
        />
      ) : null}
    </g>
  );
};

const PenPair: React.FC<{ runs: ContourRun[]; spec: ContourSpec; frame: number; style: TierStyle; unitsPerPx: number }> = ({
  runs,
  spec,
  frame,
  style,
  unitsPerPx,
}) => {
  return (
    <>
      {runs.map((run, i) => (
        <Run key={i} run={run} drawn={contourDrawn(spec, frame, i)} style={style} unitsPerPx={unitsPerPx} />
      ))}
    </>
  );
};

export type ContourPensProps = {
  contours: Contours;
  frame: number;
  /** Camera scale of the parent group, so stroke widths stay in true screen px. */
  zoom: number;
  tyreStyle?: Partial<TierStyle>;
  archStyle?: Partial<TierStyle>;
};

/** SVG children in DATUM-LOCAL px (origin = hub), like <RadialInk>. */
export const ContourPens: React.FC<ContourPensProps> = ({ contours, frame, zoom, tyreStyle, archStyle }) => {
  const unitsPerPx = 1 / (SCALE * zoom);
  const base = DEFAULT_TIER_STYLE[3];
  return (
    <g transform={`scale(${SCALE}) translate(${-P207.hub[0]} ${-P207.hub[1]})`}>
      <PenPair runs={contours.arch} spec={ARCH_PENS} frame={frame} style={{ ...base, ...archStyle }} unitsPerPx={unitsPerPx} />
      <PenPair runs={contours.tyre} spec={TYRE_PENS} frame={frame} style={{ ...base, ...tyreStyle }} unitsPerPx={unitsPerPx} />
    </g>
  );
};
