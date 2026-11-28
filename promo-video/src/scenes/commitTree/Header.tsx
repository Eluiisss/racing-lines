import React from "react";
import { ARCHIVE, ARCHIVE_SPAN, commitHash } from "../../lib/archive";
import { COMMIT_TREE, counterYearAt } from "../../timeline";
import { COLOR, OPACITY, STROKE, TYPE } from "../../theme";
import { EASE, ramp } from "../../lib/ease";
import { Arrowhead, FrameSvg, SvgText } from "../../components/Primitives";
import { YearCounter } from "../../components/YearCounter";
import { BRANCH_BAR, CLIP_Y, COUNTER, COUNTER_COL, COUNTER_RIGHT, GRID, TABLE, headIndexAt, onBeat } from "./layout";

const N = COMMIT_TREE.nodeFrames;

/* ------------------------------------------------------------------------------------------ */

/**
 * Counter value + speed at a frame. Rate-aware: the fast stretches (a year shorter than a 3-frame
 * roll) snap from year to year, the slow 2017 → 2021 stretch rolls in even steps, and
 * a year that lands ON a commit (a keyframe year) always snaps in, so the digits are at rest
 * from the frame before each node pop onward.
 */
export const counterAt = (frame: number) => {
  const v = counterYearAt(frame);
  const rate = Math.max(0, counterYearAt(frame + 1) - v);
  const whole = Math.floor(v + 1e-6);
  const landsOnCommit = (COMMIT_TREE.counterYears as readonly number[]).includes(whole + 1);
  return { value: landsOnCommit ? whole : v, rate };
};

/** The odometer (HTML), clipped to its window. */
export const CounterDigits: React.FC<{ frame: number }> = ({ frame }) => {
  const { value, rate } = counterAt(frame);
  return (
    <div
      style={{
        position: "absolute",
        left: COUNTER.left,
        top: COUNTER.top,
        clipPath: `inset(${COUNTER.windowTop - COUNTER.top}px 0px ${COUNTER.top + COUNTER.size - COUNTER.windowBottom}px 0px)`,
      }}
    >
      <YearCounter value={value} rate={rate} rollFrames={3} size={COUNTER.size} weight={COUNTER.weight} color={COLOR.ink} />
    </div>
  );
};

/** Window strip, index carets and micro label around the odometer (SVG). `lock` 0–1 flashes on each commit. */
export const CounterFrame: React.FC<{ lock?: number }> = ({ lock = 0 }) => {
  const x0 = COUNTER.left;
  const y0 = COUNTER.windowTop;
  const y1 = COUNTER.windowBottom;
  const mid = (y0 + y1) / 2;
  const dividers = [1, 2, 3].map((k) => `M${x0 + k * COUNTER_COL} ${y0}V${y1}`).join("");
  // Carets latch in by a few px on each commit, then ease back (no overshoot).
  const nudge = 5 * lock;
  return (
    <g>
      <rect
        x={x0}
        y={y0}
        width={COUNTER_RIGHT - x0}
        height={y1 - y0}
        fill="none"
        stroke={COLOR.line}
        strokeOpacity={OPACITY.soft}
        strokeWidth={STROKE.hair}
      />
      <path d={dividers} stroke={COLOR.line} strokeOpacity={OPACITY.faint} strokeWidth={STROKE.hair} />
      {/* Latch flash: the window inks in on the commit, then relaxes back to #666. */}
      {lock > 0.01 ? (
        <rect
          x={x0}
          y={y0}
          width={COUNTER_RIGHT - x0}
          height={y1 - y0}
          fill="none"
          stroke={COLOR.ink}
          strokeOpacity={lock}
          strokeWidth={STROKE.line}
        />
      ) : null}
      <Arrowhead x={x0 - 6 + nudge} y={mid} angle={0} size={14} color={COLOR.ink} opacity={1} />
      <Arrowhead x={COUNTER_RIGHT + 6 - nudge} y={mid} angle={180} size={14} color={COLOR.ink} opacity={1} />
      <SvgText x={x0} y={COUNTER.labelBaseline} size={TYPE.micro} color={COLOR.line}>
        Year
      </SvgText>
    </g>
  );
};

/* ------------------------------------------------------------------------------------------ */

/** Title-block table to the right of the counter: HEAD / TAG / ORDER. */
export const HeadTable: React.FC<{ frame: number }> = ({ frame }) => {
  const h = headIndexAt(frame);
  const rowH = (TABLE.bottom - TABLE.top) / 3;
  const rowMid = (k: number) => TABLE.top + rowH * k + rowH / 2;
  const hash = h >= 0 ? commitHash(ARCHIVE[h].slug) : "-------";
  const tag = h >= 0 ? String(ARCHIVE[h].year) : "----";
  const typed = h >= 0 ? onBeat(frame, N[h], N[h] + 4, EASE.linear) : 1;
  const lines = [
    `M${TABLE.left} ${TABLE.top + rowH}H${TABLE.right}`,
    `M${TABLE.left} ${TABLE.top + rowH * 2}H${TABLE.right}`,
    `M${TABLE.dividerX} ${TABLE.top}V${TABLE.bottom}`,
  ].join("");
  const valueSize = TYPE.small;
  const arrowX = TABLE.valueX + 6;
  return (
    <g>
      <rect
        x={TABLE.left}
        y={TABLE.top}
        width={TABLE.right - TABLE.left}
        height={TABLE.bottom - TABLE.top}
        fill="none"
        stroke={COLOR.line}
        strokeOpacity={OPACITY.soft}
        strokeWidth={STROKE.hair}
      />
      <path d={lines} stroke={COLOR.line} strokeOpacity={OPACITY.faint} strokeWidth={STROKE.hair} />
      {["Head", "Tag", "Order"].map((k, i) => (
        <SvgText key={k} x={TABLE.keyX} y={rowMid(i) + 8} size={TYPE.micro} color={COLOR.line}>
          {k}
        </SvgText>
      ))}
      <SvgText x={TABLE.valueX} y={rowMid(0) + 9} size={valueSize} color={COLOR.ink} weight={600} upper={false} tracking="0.04em" typeOn={typed}>
        {hash}
      </SvgText>
      <SvgText x={TABLE.valueX} y={rowMid(1) + 9} size={valueSize} color={COLOR.ink} weight={600} tracking="0.04em" typeOn={typed}>
        {tag}
      </SvgText>
      {/* ↑ Oldest first — the site's pressed order chip (scene 4 flips it). */}
      <path d={`M${arrowX} ${rowMid(2) + 10}V${rowMid(2) - 4}`} stroke={COLOR.ink} strokeWidth={STROKE.line} />
      <Arrowhead x={arrowX} y={rowMid(2) - 11} angle={-90} size={10} color={COLOR.ink} opacity={1} />
      <SvgText x={TABLE.valueX + 22} y={rowMid(2) + 8} size={TYPE.micro} color={COLOR.ink} weight={600} tracking="0.06em">
        Oldest first
      </SvgText>
    </g>
  );
};

/* ------------------------------------------------------------------------------------------ */

/** The site's `.branch-bar`: ■ label on the left, the archive span on the right. */
export const BranchBar: React.FC<{
  y: number;
  text: string;
  progress?: number;
  opacity?: number;
}> = ({ y, text, progress = 1, opacity = 1 }) => {
  const w = GRID.right - GRID.left;
  const h = BRANCH_BAR.height;
  if (progress <= 0 || opacity <= 0) {
    return null;
  }
  const p = ramp(progress, 0, 0.6, EASE.out);
  const pText = ramp(progress, 0.2, 1, EASE.linear);
  const perimeter = 2 * (w + h);
  const baseline = y + h / 2 + 9;
  return (
    <g opacity={opacity}>
      <rect
        x={GRID.left}
        y={y}
        width={w}
        height={h}
        fill="none"
        stroke={COLOR.line}
        strokeOpacity={OPACITY.strong}
        strokeWidth={STROKE.hair}
        strokeDasharray={p < 1 ? `${perimeter * p} ${perimeter}` : undefined}
      />
      {pText > 0 ? <rect x={GRID.left + 18} y={y + h / 2 - 7} width={14} height={14} fill={COLOR.ink} /> : null}
      <SvgText x={GRID.left + 44} y={baseline} size={TYPE.small} color={COLOR.ink} weight={600} typeOn={pText}>
        {text}
      </SvgText>
      <SvgText x={GRID.right - 18} y={baseline} size={TYPE.small} color={COLOR.ink} weight={600} anchor="end" opacity={pText > 0.6 ? 1 : 0}>
        {`[${ARCHIVE_SPAN.from}–${ARCHIVE_SPAN.to}]`}
      </SvgText>
    </g>
  );
};

/* ------------------------------------------------------------------------------------------ */

export const Header: React.FC<{ frame: number }> = ({ frame }) => {
  const h = headIndexAt(frame);
  const lock = h >= 0 ? 1 - ramp(frame, N[h], N[h] + 6, EASE.out) : 0;
  return (
    <>
      <FrameSvg>
        <CounterFrame lock={lock} />
        <HeadTable frame={frame} />
        <BranchBar y={BRANCH_BAR.top} text="origin/main · master blueprint track" />
        {/* Ink rule under the bar: the edge the tree scrolls beneath. */}
        <path d={`M${GRID.left} ${CLIP_Y}H${GRID.right}`} stroke={COLOR.ink} strokeWidth={STROKE.fine} />
      </FrameSvg>
      <CounterDigits frame={frame} />
    </>
  );
};
