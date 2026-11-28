import React from "react";
import { ARCHIVE, commitHash } from "../../lib/archive";
import { COLOR, FONT_FAMILY, OPACITY, STROKE } from "../../theme";
import { lerp } from "../../lib/ease";
import { CommitNode } from "../../components/CommitNode";
import {
  COL,
  DIVIDER_OFFSET,
  HASH_W,
  HEAD_INDEX,
  LOG,
  MONO,
  STUB,
  TITLE_BASELINE,
  branchOffset,
  branchProgress,
  collapseProgress,
  dotAt,
  haloAt,
  implodeScale,
  laneAt,
  rowSlot,
  slotY,
  textOut,
} from "./layout";

/**
 * Compact commit log in the visual language of Scene 2: #2C2C2C 3px trunk, ring + dot nodes
 * (X-ray lens node for the Ford GT, full dot for HEAD), year on the rail, MAKE · CC over the
 * uppercase model, commit hash badge on the right. SVG children in UI space (the caller applies
 * the camera). HEAD's year is an HTML odometer (<HeadYear>) so it can grow into the big counter.
 */

const META_TRACKING = "0.08em";
const TITLE_TRACKING = "-0.01em";
/** Same tracking as <YearCounter>, so SVG rail years and HEAD's odometer share one right edge. */
const YEAR_TRACKING = "-0.02em";

/** Monospace label with an optional paper halo (px each side) knocking out what lies behind. */
const Label: React.FC<{
  x: number;
  y: number;
  size: number;
  color: string;
  weight?: number;
  tracking: string;
  upper?: boolean;
  anchor?: "start" | "end";
  halo?: number;
  children: string;
}> = ({ x, y, size, color, weight = 500, tracking, upper = true, anchor = "start", halo = 0, children }) => {
  const knock = halo > 0.05;
  return (
    <text
      x={x}
      y={y}
      fill={color}
      fontFamily={FONT_FAMILY}
      fontSize={size}
      fontWeight={weight}
      textAnchor={anchor}
      style={{ letterSpacing: tracking, fontVariantNumeric: "tabular-nums" }}
      stroke={knock ? COLOR.paper : undefined}
      strokeWidth={knock ? 2 * halo : undefined}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {upper ? children.toUpperCase() : children}
    </text>
  );
};

/** One row's text + hash badge (+ rail year unless it is HEAD's). Node and trunk are drawn apart. */
const Row: React.FC<{ index: number; y: number; halo: number }> = ({ index, y, halo }) => {
  const car = ARCHIVE[index];
  const hashX = COL.right - HASH_W;
  return (
    <g>
      <rect
        x={hashX}
        y={y - LOG.hashHeight / 2}
        width={HASH_W}
        height={LOG.hashHeight}
        fill={halo > 0.05 ? COLOR.paper : "none"}
        stroke={COLOR.line}
        strokeOpacity={OPACITY.soft}
        strokeWidth={STROKE.hair}
      />
      {index === HEAD_INDEX ? null : (
        <Label
          x={COL.yearRight}
          y={y + (MONO.baseline - 0.5) * LOG.yearSize}
          size={LOG.yearSize}
          color={COLOR.ink}
          weight={600}
          tracking={YEAR_TRACKING}
          anchor="end"
          halo={halo}
        >
          {String(car.year)}
        </Label>
      )}
      <Label x={COL.text} y={y + LOG.metaBaseline} size={LOG.metaSize} color={COLOR.line} tracking={META_TRACKING} halo={halo * 0.6}>
        {`${car.make} · ${car.countryCode}`}
      </Label>
      <Label x={COL.text} y={y + TITLE_BASELINE} size={LOG.titleSize} color={COLOR.ink} weight={600} tracking={TITLE_TRACKING} halo={halo}>
        {car.model}
      </Label>
      <Label
        x={hashX + LOG.hashPadX}
        y={y + (MONO.cap * LOG.hashSize) / 2}
        size={LOG.hashSize}
        color={COLOR.ink}
        weight={600}
        upper={false}
        tracking="0em"
      >
        {commitHash(car.slug)}
      </Label>
    </g>
  );
};

export const CompactLogSvg: React.FC<{ frame: number }> = ({ frame: f }) => {
  const out = textOut(f);
  const c = collapseProgress(f);
  const k = implodeScale(f);
  if (k <= 0) {
    return null;
  }
  const o = branchOffset(f);
  const x = COL.trunkX;
  const headY = slotY(0);

  // Trunk (branch space): static through the reorder, then it retracts into HEAD — the top end
  // settles on the counter window's bottom edge, the bottom end follows the last commit up.
  const topEnd = headY - lerp(headY - LOG.trunkTop, STUB, branchProgress(f)) * k;
  const bottom = slotY(4 * (1 - c)) + LOG.trunkTail * (1 - c);

  // Draw order = ARCHIVE order = back → front (older rows sink behind, HEAD travels on top).
  const rows = ARCHIVE.map((_, i) => ({ i, y: slotY(rowSlot(i, f)) }));
  // Clear lanes: a label is hidden while a higher-priority label passes it; same for nodes.
  const lane = laneAt(f);

  return (
    <g transform={`translate(${o.x} ${o.y})`}>
      {/* Dashed row separators (the site's table rules), fixed to the slots. */}
      {out < 1 ? (
        <path
          d={[0, 1, 2, 3].map((s) => `M${COL.text} ${slotY(s) + DIVIDER_OFFSET}H${COL.right}`).join("")}
          stroke={COLOR.line}
          strokeOpacity={OPACITY.faint * (1 - out)}
          strokeWidth={STROKE.hair}
          strokeDasharray="6 5"
          transform={`translate(${-o.x} ${-o.y})`}
        />
      ) : null}

      <line x1={x} y1={topEnd} x2={x} y2={Math.max(bottom, headY)} stroke={COLOR.ink} strokeWidth={STROKE.ink} />

      {out < 1
        ? rows.map(({ i, y }) =>
            lane.text[i] * (1 - out) > 0.003 ? (
              <g key={ARCHIVE[i].slug} opacity={lane.text[i] * (1 - out)}>
                <Row index={i} y={y} halo={haloAt(i, f)} />
              </g>
            ) : null,
          )
        : null}

      {/* Nodes ride on the trunk at full ink (they are the rail); HEAD is drawn last. */}
      {rows.map(({ i, y }) =>
        i === HEAD_INDEX || c >= 0.999 || lane.node[i] <= 0.02 ? null : (
          <CommitNode key={i} x={x} y={y} r={LOG.nodeR * k * lane.node[i]} dot={dotAt(i, f)} xray={ARCHIVE[i].xray} />
        ),
      )}
      <CommitNode x={x} y={rows[HEAD_INDEX].y} r={LOG.nodeR * k} dot={1} xray={ARCHIVE[HEAD_INDEX].xray} />
    </g>
  );
};
