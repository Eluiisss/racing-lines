import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ARCHIVE } from "../lib/archive";
import { COMMIT_TREE } from "../timeline";
import { COLOR, OPACITY, SAFE, STROKE, VIDEO } from "../theme";
import { EASE, ramp } from "../lib/ease";
import { FrameSvg, TickScale } from "../components/Primitives";
import { CommitRow } from "./commitTree/CommitRow";
import { BranchBar, Header } from "./commitTree/Header";
import { CLIP_Y, END_BAR_TREE_Y, GRID, ROW, cameraAt, nodeScreenY, treeToScreen, trunkTipAt } from "./commitTree/layout";

const N = COMMIT_TREE.nodeFrames;

/**
 * Construction layout: before the ink arrives, every commit slot is already blocked in on the
 * sheet as a dashed #666 outline + a station tick on the axis (drawn on over the first frames,
 * so the opening of the scene isn't empty below the header). Each slot hands over to its inked
 * card as the card frame draws.
 */
const PlannedSlot: React.FC<{ index: number; frame: number; y: number }> = ({ index, frame: f, y }) => {
  const n = N[index];
  const pIn = ramp(f, index * 1.5, index * 1.5 + 7, EASE.out);
  const out = 1 - ramp(f, n + 1, n + 9, EASE.out);
  if (pIn <= 0 || out <= 0) {
    return null;
  }
  const L = GRID.cardLeft;
  const R = GRID.right;
  const top = y + ROW.cardTop;
  const bottom = y + ROW.cardBottom;
  const clip = `ct-slot-${index}`;
  return (
    <g opacity={out}>
      <defs>
        <clipPath id={clip}>
          <rect x={L - 4} y={top - 4} width={(R - L + 8) * pIn} height={bottom - top + 8} />
        </clipPath>
      </defs>
      <rect
        x={L}
        y={top}
        width={R - L}
        height={bottom - top}
        fill="none"
        stroke={COLOR.line}
        strokeOpacity={OPACITY.soft}
        strokeWidth={STROKE.fine}
        strokeDasharray="10 8"
        clipPath={`url(#${clip})`}
      />
      {/* Station: where the node will land on the axis (dashed ring + cross tick). */}
      <circle
        cx={GRID.trunkX}
        cy={y}
        r={ROW.nodeR}
        fill="none"
        stroke={COLOR.line}
        strokeOpacity={OPACITY.soft}
        strokeWidth={STROKE.fine}
        strokeDasharray="5 5"
        opacity={pIn}
      />
      <path
        d={`M${GRID.trunkX - 34 * pIn} ${y}H${GRID.trunkX + 34 * pIn}`}
        stroke={COLOR.line}
        strokeOpacity={OPACITY.strong}
        strokeWidth={STROKE.hair}
      />
    </g>
  );
};

/**
 * Scene 2 · Commit tree (3.0–6.0 s, local frames 0–89).
 *
 * The site's timeline rebuilt as line art: a fixed header (odometer year counter, HEAD/TAG/ORDER
 * title block, `origin/main` branch bar) over a commit tree that scrolls beneath it. The trunk
 * draws down ahead of the nodes; node i pops on COMMIT_TREE.nodeFrames[i] (= the frame the counter
 * reaches its year); once the first two commits fill the sheet, the camera snaps one row per
 * commit and lands on each pop.
 */
export const CommitTree: React.FC = () => {
  const f = useCurrentFrame();
  const cam = cameraAt(f);
  const tip = treeToScreen(trunkTipAt(f), f);
  const endBarY = treeToScreen(END_BAR_TREE_Y, f);
  const pEnd = ramp(f, COMMIT_TREE.trunk[1] - 5, COMMIT_TREE.trunk[1] + 6, EASE.linear);
  // The construction axis already "knows" where the branch ends.
  const axisEnd = Math.min(endBarY, SAFE.bottom);

  return (
    <AbsoluteFill>
      <FrameSvg>
        <defs>
          <clipPath id="ct-tree-clip">
            <rect x={0} y={CLIP_Y} width={VIDEO.width} height={VIDEO.height - CLIP_Y} />
          </clipPath>
        </defs>
        <g clipPath="url(#ct-tree-clip)">
          {/* Mid-depth measurement ticks along the trunk, scrolling at half the camera speed. */}
          <TickScale
            x={GRID.trunkX + 9}
            y={CLIP_Y}
            length={axisEnd - CLIP_Y}
            orientation="v"
            step={16}
            majorEvery={10}
            minor={5}
            major={12}
            offset={cam * 0.5 + 8}
            opacity={OPACITY.soft}
          />
          {/* Terminal mark where the construction axis stops (the branch's planned end). */}
          {endBarY < SAFE.bottom && pEnd <= 0 ? (
            <path d={`M${GRID.trunkX - 12} ${endBarY}h24`} stroke={COLOR.line} strokeOpacity={OPACITY.strong} strokeWidth={STROKE.hair} />
          ) : null}
          {/* Construction axis (dash-dot centre line) the pen follows. */}
          {tip < axisEnd ? (
            <line
              x1={GRID.trunkX}
              y1={Math.max(tip, CLIP_Y)}
              x2={GRID.trunkX}
              y2={axisEnd}
              stroke={COLOR.line}
              strokeOpacity={OPACITY.soft}
              strokeWidth={STROKE.hair}
              strokeDasharray="26 7 4 7"
              strokeDashoffset={-(tip + cam)}
            />
          ) : null}
          {/* The trunk. */}
          <line x1={GRID.trunkX} y1={CLIP_Y} x2={GRID.trunkX} y2={tip} stroke={COLOR.ink} strokeWidth={STROKE.ink} />
          {/* Pen tip. */}
          {f < COMMIT_TREE.trunk[1] ? (
            <g>
              <circle cx={GRID.trunkX} cy={tip} r={4.5} fill={COLOR.ink} />
              <path
                d={`M${GRID.trunkX - 24} ${tip}h14M${GRID.trunkX + 10} ${tip}h14`}
                stroke={COLOR.line}
                strokeOpacity={OPACITY.strong}
                strokeWidth={STROKE.hair}
              />
            </g>
          ) : null}

          {ARCHIVE.map((car, i) => {
            const y = nodeScreenY(i, f);
            if (y + ROW.cardBottom < CLIP_Y - 10 || y + ROW.cardTop > VIDEO.height) {
              return null;
            }
            return <PlannedSlot key={`slot-${car.slug}`} index={i} frame={f} y={y} />;
          })}

          {ARCHIVE.map((car, i) => {
            const y = nodeScreenY(i, f);
            if (y + ROW.cardBottom < CLIP_Y - 10 || y + ROW.cardTop > VIDEO.height) {
              return null;
            }
            return <CommitRow key={car.slug} index={i} frame={f} y={y} />;
          })}

          <BranchBar y={endBarY} text={`end of branch · ${ARCHIVE.length} of ${ARCHIVE.length} shown`} progress={pEnd} />
        </g>
      </FrameSvg>

      <Header frame={f} />
    </AbsoluteFill>
  );
};
