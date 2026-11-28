import React from "react";
import { COLOR, OPACITY, STROKE, TYPE, CENTER } from "../../theme";
import { EASE, clamp01, lerp, ramp } from "../../lib/ease";
import { Arrowhead, SvgText } from "../../components/Primitives";
import { YearCounter } from "../../components/YearCounter";
import {
  COL,
  COUNTER,
  COUNTER_FRAME,
  COUNTER_LEFT,
  COUNTER_W,
  HEAD_INDEX,
  HEAD_ROLL_SHARE,
  LOG,
  MONO,
  MORPH,
  branchOffset,
  counterWidth,
  depthAt,
  haloAt,
  headYear,
  implodeScale,
  rowSlot,
  slotY,
  toFrame,
} from "./layout";

/**
 * HEAD's year: a rail label in the commit log until the collapse, then it grows into the big
 * odometer (Scene 2's counter, centred) that rolls 2021 → 2026 above the HEAD node, holds 2026
 * still (SIGNATURE.yearHold), and finally implodes with the node into the centre point.
 */

/** Uniform scale about the frame centre (the implosion). */
const toward = (x: number, y: number, k: number) => ({ x: CENTER.x + (x - CENTER.x) * k, y: CENTER.y + (y - CENTER.y) * k });

/**
 * Top-left + size of HEAD's odometer at frame f (frame space, before the implosion).
 *
 * The morph is steered by the digits' bottom-right corner, relative to HEAD's node (which is
 * itself travelling to the centre): it RISES first (EASE.out), then SLIDES over (EASE.snap), so
 * the growing year lifts off the rail and passes above the node instead of through it.
 */
const headYearBox = (f: number) => {
  const o = branchOffset(f);
  const node = toFrame(COL.trunkX + o.x, slotY(rowSlot(HEAD_INDEX, f)) + o.y, f);
  const m = ramp(f, MORPH[0], MORPH[1], EASE.snap);
  const rise = ramp(f, MORPH[0], MORPH[0] + 3, EASE.out);
  const slide = ramp(f, MORPH[0] + 1.5, MORPH[1], EASE.snap);
  const size = lerp(LOG.yearSize * node.s, COUNTER.size, m);
  // Digits' bottom-right corner relative to the node centre: on the rail → above the node.
  const fromX = (COL.yearRight - COL.trunkX) * node.s;
  const fromY = (MONO.baseline - 0.5) * LOG.yearSize * node.s;
  const toX = COUNTER_LEFT + COUNTER_W - CENTER.x;
  const toY = COUNTER.top + MONO.baseline * COUNTER.size - CENTER.y;
  const bx = lerp(fromX, toX, slide);
  const by = lerp(fromY, toY, rise);
  return {
    left: node.x + bx - counterWidth(size),
    top: node.y + by - MONO.baseline * size,
    size,
    m,
  };
};

/** text-shadow ring that knocks the odometer's digits out of whatever passes behind them. */
const paperHalo = (r: number) =>
  Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * 2 * Math.PI;
    return `${(Math.cos(a) * r).toFixed(2)}px ${(Math.sin(a) * r).toFixed(2)}px 0 ${COLOR.paper}`;
  }).join(", ");

/** HTML layer: HEAD's odometer. */
export const HeadYear: React.FC<{ frame: number }> = ({ frame: f }) => {
  const k = implodeScale(f);
  if (k <= 0.02) {
    return null;
  }
  const box = headYearBox(f);
  const p = toward(box.left, box.top, k);
  const size = box.size * k;
  // Clip to the counter window once it is up (Scene 2 clips its odometer the same way).
  const inset = ((COUNTER.windowTop - COUNTER.top) / COUNTER.size) * size * box.m;
  const opacity = (box.m > 0 ? 1 : depthAt(HEAD_INDEX, f)) * clamp01(k / 0.3);
  if (opacity <= 0.001) {
    return null;
  }
  // While HEAD travels to the top in front of the other rows, a paper halo keeps its digits clean.
  const halo = haloAt(HEAD_INDEX, f);
  return (
    <div style={{ position: "absolute", left: p.x, top: p.y, opacity, clipPath: `inset(${inset}px 0px ${inset}px 0px)` }}>
      <YearCounter
        value={headYear(f)}
        size={size}
        weight={COUNTER.weight}
        color={COLOR.ink}
        rollShare={HEAD_ROLL_SHARE}
        style={halo > 0.05 ? { textShadow: paperHalo(halo) } : undefined}
      />
    </div>
  );
};

/** SVG layer (frame space): window strip, column rules, index carets and the HEAD label. */
export const HeadCounterFrame: React.FC<{ frame: number }> = ({ frame: f }) => {
  const k = implodeScale(f);
  const p = ramp(f, COUNTER_FRAME[0], COUNTER_FRAME[1], EASE.out);
  if (p <= 0 || k <= 0.02) {
    return null;
  }
  const x0 = COUNTER_LEFT;
  const x1 = COUNTER_LEFT + COUNTER_W;
  const y0 = COUNTER.windowTop;
  const y1 = COUNTER.windowBottom;
  const mid = (y0 + y1) / 2;
  const col = COUNTER_W / 4;
  const perimeter = 2 * (x1 - x0 + (y1 - y0));
  const caret = 18 * (1 - p);
  const dividers = [1, 2, 3].map((i) => `M${x0 + i * col} ${y0}V${y1}`).join("");
  return (
    <g
      transform={`translate(${CENTER.x} ${CENTER.y}) scale(${k}) translate(${-CENTER.x} ${-CENTER.y})`}
      opacity={clamp01(k / 0.3)}
    >
      <rect
        x={x0}
        y={y0}
        width={x1 - x0}
        height={y1 - y0}
        fill="none"
        stroke={COLOR.line}
        strokeOpacity={OPACITY.soft}
        strokeWidth={STROKE.hair}
        strokeDasharray={p < 1 ? `${perimeter * p} ${perimeter}` : undefined}
      />
      <path d={dividers} stroke={COLOR.line} strokeOpacity={OPACITY.faint * p} strokeWidth={STROKE.hair} />
      <Arrowhead x={x0 - 6 - caret} y={mid} angle={0} size={14} color={COLOR.ink} opacity={p} />
      <Arrowhead x={x1 + 6 + caret} y={mid} angle={180} size={14} color={COLOR.ink} opacity={p} />
      <SvgText x={x0} y={COUNTER.labelBaseline} size={TYPE.small} color={COLOR.line} typeOn={p}>
        Head
      </SvgText>
    </g>
  );
};
