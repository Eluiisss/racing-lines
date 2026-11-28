import React from "react";
import { Composition, Folder } from "remotion";
import { RacingLinesPromo } from "./RacingLinesPromo";
import { ColdOpen } from "./scenes/ColdOpen";
import { CommitTree } from "./scenes/CommitTree";
import { DrawingCuts } from "./scenes/DrawingCuts";
import { Signature } from "./scenes/Signature";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="RacingLinesPromo"
        component={RacingLinesPromo}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={360}
      />
      {/* Connected compositions: each scene on its own timeline (transparent, no paper/HUD). */}
      <Folder name="Scenes">
        <Composition id="S1-ColdOpen" component={ColdOpen} width={1080} height={1920} fps={30} durationInFrames={90} />
        <Composition id="S2-CommitTree" component={CommitTree} width={1080} height={1920} fps={30} durationInFrames={90} />
        <Composition id="S3-DrawingCuts" component={DrawingCuts} width={1080} height={1920} fps={30} durationInFrames={105} />
        <Composition id="S4-Signature" component={Signature} width={1080} height={1920} fps={30} durationInFrames={75} />
      </Folder>
    </>
  );
};
