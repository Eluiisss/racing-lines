import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { FrameSvg } from "../components/Primitives";
import { OrderToolbar } from "./signature/OrderToolbar";
import { CompactLogSvg } from "./signature/CompactLog";
import { HeadCounterFrame, HeadYear } from "./signature/HeadCounter";
import { EndFrame } from "./signature/EndFrame";
import { JLMark } from "./signature/JLMark";
import { cameraTransform } from "./signature/layout";

/**
 * Scene 4 · Signature (9.5–12.0 s, local frames 0–74). Beats: SIGNATURE in src/timeline.ts.
 *
 *   0–7   hard cut in on the timeline UI at 1.15× (nothing cropped), pulling back to 1.0
 *   5–9   ink tap brackets close in on "Newest first"; 9 = press (lock, heavy outline, 5 px down)
 *   9–15  ink fill slides chip 1 → chip 2
 *   10–18 rows re-sort newest first, one lift per reorder tick (10/11/12/13, HEAD first), on clear
 *         lanes: a label hides while a higher-priority label passes it; sinking rows' text fades
 *   19–28 text clears, the branch slides to the centre and every commit is pulled into HEAD;
 *         HEAD's year grows into the odometer and rolls 2021 → 2026 (21–28), landing on 28
 *   28–37 2026 holds full-size and still
 *   37–40 counter + node implode into the datum point
 *   40–51 one thin crosshair bursts from the datum and opens to frame the mark
 *   41–52 the JL outlines sign themselves (four staggered pens)
 *   50–54 hatch sweeps in on the seal, closes up into solid #000 on 54; 54–74 hold on white
 *
 * Transparent background: the main composition draws the paper grid behind and the HUD on top.
 */
export const Signature: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <FrameSvg>
        <g transform={cameraTransform(frame)}>
          <OrderToolbar frame={frame} />
          <CompactLogSvg frame={frame} />
        </g>
        <HeadCounterFrame frame={frame} />
      </FrameSvg>
      <HeadYear frame={frame} />
      <FrameSvg>
        <EndFrame frame={frame} />
        <JLMark frame={frame} />
      </FrameSvg>
    </AbsoluteFill>
  );
};
