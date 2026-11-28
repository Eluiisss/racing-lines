import React from "react";
import { AbsoluteFill, Composition, Sequence } from "remotion";
import { COLOR, VIDEO } from "../theme";
import { SCENES, type SceneKey } from "../timeline";
import { HudLayer, PaperLayer } from "../components/Backdrop";

/**
 * Builds a Remotion root that renders ONE scene in context (paper + HUD, absolute clock) without
 * importing the other scenes — so a half-edited scene file elsewhere can't break this bundle.
 * Used by src/dev/<sceneKey>.tsx entry points. No audio here (see src/audio/Soundtrack.tsx).
 */
export const devRoot = (scene: SceneKey, SceneComponent: React.FC) => {
  const { from, durationInFrames } = SCENES[scene];
  const Dev: React.FC = () => (
    <AbsoluteFill style={{ backgroundColor: COLOR.paper }}>
      <PaperLayer />
      <Sequence name={scene} from={from} durationInFrames={durationInFrames} premountFor={30}>
        <SceneComponent />
      </Sequence>
      <HudLayer />
    </AbsoluteFill>
  );
  const Root: React.FC = () => (
    <Composition
      id="Dev"
      component={Dev}
      width={VIDEO.width}
      height={VIDEO.height}
      fps={VIDEO.fps}
      durationInFrames={VIDEO.durationInFrames}
    />
  );
  return Root;
};
