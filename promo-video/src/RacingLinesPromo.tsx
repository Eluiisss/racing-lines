import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { COLOR } from "./theme";
import { SCENES } from "./timeline";
import { HudLayer, PaperLayer } from "./components/Backdrop";
import { ColdOpen } from "./scenes/ColdOpen";
import { CommitTree } from "./scenes/CommitTree";
import { DrawingCuts } from "./scenes/DrawingCuts";
import { Signature } from "./scenes/Signature";
import { Soundtrack } from "./audio/Soundtrack";

/**
 * Racing Lines — 12 s preview reel (1080×1920, 30 fps, 360 frames).
 *
 *   0.0–3.0 s  Cold open: grid, converging crosshair, first ink lines
 *   3.0–6.0 s  Commit tree: nodes pop chronologically, year counter rolls, camera pans down
 *   6.0–9.5 s  Drawing cuts: blurred line drawings drawing on, engines firing
 *   9.5–12 s   Order toggle → collapse to the current year → JL signature
 *
 * Timing lives in ./timeline.ts; tokens in ./theme.ts.
 */
export const RacingLinesPromo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.paper }}>
      <PaperLayer />
      <Sequence name="01 · Cold open" from={SCENES.coldOpen.from} durationInFrames={SCENES.coldOpen.durationInFrames} premountFor={30}>
        <ColdOpen />
      </Sequence>
      <Sequence name="02 · Commit tree" from={SCENES.commitTree.from} durationInFrames={SCENES.commitTree.durationInFrames} premountFor={30}>
        <CommitTree />
      </Sequence>
      <Sequence name="03 · Drawing cuts" from={SCENES.drawingCuts.from} durationInFrames={SCENES.drawingCuts.durationInFrames} premountFor={30}>
        <DrawingCuts />
      </Sequence>
      <Sequence name="04 · Signature" from={SCENES.signature.from} durationInFrames={SCENES.signature.durationInFrames} premountFor={30}>
        <Signature />
      </Sequence>
      <HudLayer />
      <Soundtrack />
    </AbsoluteFill>
  );
};
