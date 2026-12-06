import React from "react";
import { AbsoluteFill, useCurrentFrame, type CalculateMetadataFunction } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { COLOR } from "../theme";
import { Paper } from "../components/Paper";
import { SheetHUD } from "../components/SheetHUD";
import { AXLE_HOLD_DEFAULT, CAR_REEL, CROP_4X5, SCENE, TRANSITION } from "./timing";
import { ElevationScene, IntroScene, SignatureScene, YearScene } from "./scenes";
import { resolveCarReel } from "./data";
import type { CarReelProps } from "./schema";

/** Reads the slug's car record (../src/content/cars) and resolves everything the reel draws. */
export const calculateCarReelMetadata: CalculateMetadataFunction<CarReelProps> = ({ props }) => ({
  durationInFrames: CAR_REEL.durationInFrames,
  props: { ...props, data: { ...resolveCarReel(props.slug), axleHoldFrames: Math.round((props.axleHold ?? AXLE_HOLD_DEFAULT) * CAR_REEL.fps) } },
});

/** Seamless-loop paper drift: one slow sine period over the whole reel (back to 0 at the last frame + 1). */
const LoopPaper: React.FC = () => {
  const f = useCurrentFrame();
  const t = (2 * Math.PI * f) / CAR_REEL.durationInFrames;
  return <Paper reveal={1} drift={{ x: 24 * Math.sin(t), y: 60 * Math.sin(t) }} />;
};

const crossfade = () => (
  <TransitionSeries.Transition presentation={fade({ shouldFadeOutExitingScene: true })} timing={linearTiming({ durationInFrames: TRANSITION })} />
);

/**
 * Per-car reel, 18 s (540 frames) at 1080×1920, parametrised by `slug`: intro → year → drawing + commit card →
 * JL signature (signed, then un-signed in reverse back to the empty sheet of frame 0). Paper and HUD sit outside
 * the scenes (one continuous sheet); only scene content crossfades. No audio (edited elsewhere).
 * The 4:5 web version is a centred crop of this master (scripts/render-car-reels.mjs).
 */
export const CarReel: React.FC<CarReelProps> = ({ data, format = "9x16", cover = false }) => {
  if (!data) {
    // Only before calculateMetadata has run.
    return <AbsoluteFill style={{ backgroundColor: COLOR.paper }} />;
  }
  const cut = format === "4x5";
  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.paper, overflow: "hidden" }}>
      {/* The master layout, shifted so the 4:5 cut shows its centred band (same pixels as a crop). */}
      <div style={{ position: "absolute", left: 0, top: cut ? -CROP_4X5.y : 0, width: CAR_REEL.width, height: CAR_REEL.height }}>
      <LoopPaper />
      <TransitionSeries>
        <TransitionSeries.Sequence name="1 · Intro" durationInFrames={SCENE.intro.durationInFrames}>
          <IntroScene data={data} />
        </TransitionSeries.Sequence>
        {crossfade()}
        <TransitionSeries.Sequence name="2 · Year" durationInFrames={SCENE.year.durationInFrames} premountFor={30}>
          <YearScene data={data} rail={cover} />
        </TransitionSeries.Sequence>
        {crossfade()}
        <TransitionSeries.Sequence name="3 · Elevation + commit" durationInFrames={SCENE.elevation.durationInFrames} premountFor={30}>
          <ElevationScene data={data} />
        </TransitionSeries.Sequence>
        {crossfade()}
        <TransitionSeries.Sequence name="4 · Signature" durationInFrames={SCENE.signature.durationInFrames} premountFor={30}>
          <SignatureScene />
        </TransitionSeries.Sequence>
      </TransitionSeries>
      </div>
      {/* Fixed labels (no timecode, no per-scene sheet names) so frame 374 matches frame 0. */}
      <SheetHUD
        animateIn={false}
        sections={[{ from: 0, durationInFrames: CAR_REEL.durationInFrames, sheet: `Dossier · ${data.hash}` }]}
        topRight={cover ? "" : "Side elevation"}
        bottomLeft="Sheet 01 / 01"
        size={cut ? { width: CROP_4X5.width, height: CROP_4X5.height } : undefined}
      />
    </AbsoluteFill>
  );
};

/**
 * Instagram post cover and web poster: the reel in cover mode. Rendered as a still at BEAT.cover (end of the
 * year scene) by scripts/render-ig-covers.mjs — the composition keeps the reel's full length, because a Sequence
 * is clipped to its composition's duration (a 1-frame composition would drop every scene after the first).
 */
export const CarReelCover: React.FC<CarReelProps> = (props) => <CarReel {...props} cover />;
