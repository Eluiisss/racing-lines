import React from "react";
import { CENTER, COLOR, OPACITY, STROKE, VIDEO } from "../../theme";
import { EASE, ramp } from "../../lib/ease";
import { CornerTicks } from "../../components/Primitives";
import { CROSS_GAP, CROSS_HEAD, CROSS_TAIL, LOGO_BOX, TICKS_IN, TICK_PAD, TICK_SIZE, datumOpacity } from "./layout";

/**
 * The end card's framing. ONE thin crosshair is born on the datum (the point HEAD imploded
 * into): a "+" whose four arms race out to the frame edges while their inner ends pull back to a
 * clear box round the mark, so the finished crosshair FRAMES the JL instead of striking through
 * it; a small perpendicular stop marks each inner end. #666 at OPACITY.strong / STROKE.fine so the
 * arms survive the phone downscale. Four #2C2C2C registration corners snap
 * in with the seal. Bookends the cold open, where a crosshair converged from the edges.
 */
export const EndFrame: React.FC<{ frame: number }> = ({ frame: f }) => {
  const head = ramp(f, CROSS_HEAD[0], CROSS_HEAD[1], EASE.out);
  const tail = ramp(f, CROSS_TAIL[0], CROSS_TAIL[1], EASE.out);
  const stops = ramp(f, CROSS_TAIL[1] - 2, CROSS_TAIL[1] + 1, EASE.out);
  const ticks = ramp(f, TICKS_IN[0], TICKS_IN[1], EASE.out);
  const datum = datumOpacity(f);
  if (head <= 0 && ticks <= 0 && datum <= 0) {
    return null;
  }
  const { x: cx, y: cy } = CENTER;
  const arms = [
    { ux: -1, uy: 0, gap: LOGO_BOX.w / 2 + CROSS_GAP, edge: cx },
    { ux: 1, uy: 0, gap: LOGO_BOX.w / 2 + CROSS_GAP, edge: VIDEO.width - cx },
    { ux: 0, uy: -1, gap: LOGO_BOX.h / 2 + CROSS_GAP, edge: cy },
    { ux: 0, uy: 1, gap: LOGO_BOX.h / 2 + CROSS_GAP, edge: VIDEO.height - cy },
  ];
  const armPath = arms
    .map(({ ux, uy, gap, edge }) => {
      const a = gap * tail;
      const b = edge * head;
      return b - a > 0.5 ? `M${cx + ux * a} ${cy + uy * a}L${cx + ux * b} ${cy + uy * b}` : "";
    })
    .join("");
  const s = 9 * stops;
  const stopPath =
    s > 0
      ? arms
          .map(({ ux, uy, gap }) => {
            const px = cx + ux * gap;
            const py = cy + uy * gap;
            return ux !== 0 ? `M${px} ${py - s}V${py + s}` : `M${px - s} ${py}H${px + s}`;
          })
          .join("")
      : "";

  return (
    <g>
      {datum > 0 ? <circle cx={cx} cy={cy} r={4.5} fill={COLOR.ink} opacity={datum} /> : null}
      {armPath ? (
        <path d={armPath} fill="none" stroke={COLOR.line} strokeOpacity={OPACITY.strong} strokeWidth={STROKE.fine} />
      ) : null}
      {stopPath ? <path d={stopPath} stroke={COLOR.line} strokeOpacity={OPACITY.strong} strokeWidth={STROKE.fine} /> : null}
      <CornerTicks
        x={LOGO_BOX.x - TICK_PAD}
        y={LOGO_BOX.y - TICK_PAD}
        w={LOGO_BOX.w + 2 * TICK_PAD}
        h={LOGO_BOX.h + 2 * TICK_PAD}
        size={TICK_SIZE}
        progress={ticks}
        stroke={COLOR.ink}
        width={STROKE.line}
      />
    </g>
  );
};
