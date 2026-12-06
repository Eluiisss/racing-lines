import React from "react";
import { Composition, Folder } from "remotion";
import { RacingLinesPromo } from "./RacingLinesPromo";
import { ColdOpen } from "./scenes/ColdOpen";
import { CommitTree } from "./scenes/CommitTree";
import { DrawingCuts } from "./scenes/DrawingCuts";
import { Signature } from "./scenes/Signature";
import { IgCover } from "./covers/IgCover";
import { igCoverSchema } from "./covers/schema";
import { COVER } from "./covers/layout";
import { ARCHIVE } from "./lib/archive";
import { CarReel, CarReelCover, calculateCarReelMetadata } from "./carReel/CarReel";
import { carReelSchema } from "./carReel/schema";
import { defaultCarSlug } from "./carReel/data";
import { CAR_REEL, CROP_4X5 } from "./carReel/timing";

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
      {/* Instagram post covers + web posters: the car reel in cover mode, rendered as a still at BEAT.cover (npm run covers), driven by `slug`. */}
      <Folder name="Covers">
        <Composition
          id="CarReelCover"
          component={CarReelCover}
          schema={carReelSchema}
          defaultProps={{ slug: defaultCarSlug(), format: "4x5" as const }}
          calculateMetadata={calculateCarReelMetadata}
          width={CROP_4X5.width}
          height={CROP_4X5.height}
          fps={CAR_REEL.fps}
          durationInFrames={CAR_REEL.durationInFrames}
        />
        <Composition
          id="CarReelCover9x16"
          component={CarReelCover}
          schema={carReelSchema}
          defaultProps={{ slug: defaultCarSlug() }}
          calculateMetadata={calculateCarReelMetadata}
          width={CAR_REEL.width}
          height={CAR_REEL.height}
          fps={CAR_REEL.fps}
          durationInFrames={CAR_REEL.durationInFrames}
        />
        {/* First draft of the cover (superseded by CarReelCover; no longer rendered by any script). */}
        <Composition
          id="IgCover"
          component={IgCover}
          schema={igCoverSchema}
          defaultProps={{ slug: ARCHIVE[0].slug }}
          width={COVER.width}
          height={COVER.height}
          fps={COVER.fps}
          durationInFrames={1}
        />
      </Folder>
      {/* Per-car reel (12.5 s, 375 frames), driven by `slug`; the car record is read in calculateMetadata. */}
      <Folder name="CarReels">
        <Composition
          id="CarReel"
          component={CarReel}
          schema={carReelSchema}
          defaultProps={{ slug: defaultCarSlug() }}
          calculateMetadata={calculateCarReelMetadata}
          width={CAR_REEL.width}
          height={CAR_REEL.height}
          fps={CAR_REEL.fps}
          durationInFrames={CAR_REEL.durationInFrames}
        />
        <Composition
          id="CarReel4x5"
          component={CarReel}
          schema={carReelSchema}
          defaultProps={{ slug: defaultCarSlug(), format: "4x5" as const }}
          calculateMetadata={calculateCarReelMetadata}
          width={CROP_4X5.width}
          height={CROP_4X5.height}
          fps={CAR_REEL.fps}
          durationInFrames={CAR_REEL.durationInFrames}
        />
      </Folder>
    </>
  );
};
