import React from "react";
import { useCurrentFrame } from "remotion";
import { COLD_OPEN, SCENES, SIGNATURE } from "../timeline";
import { EASE, ramp } from "../lib/ease";
import { Paper } from "./Paper";
import { SheetHUD } from "./SheetHUD";

/**
 * Global (absolute-frame) texture layers shared by the main composition and the per-scene dev
 * harness: the paper grid behind everything and the sheet HUD on top.
 */

/** 1 while the texture is up, → 0 as the end card clears to plain white. */
export const useTextureOpacity = () => {
  const frame = useCurrentFrame();
  const from = SCENES.signature.from + SIGNATURE.paperFade[0];
  const to = SCENES.signature.from + SIGNATURE.paperFade[1];
  return 1 - ramp(frame, from, to, EASE.in);
};

export const PaperLayer: React.FC = () => {
  const frame = useCurrentFrame();
  const opacity = useTextureOpacity();
  return (
    <Paper
      reveal={ramp(frame, COLD_OPEN.gridReveal[0], COLD_OPEN.gridReveal[1], EASE.out)}
      drift={{ x: frame * 0.15, y: -frame * 0.5 }}
      opacity={opacity}
    />
  );
};

export const HudLayer: React.FC = () => {
  const opacity = useTextureOpacity();
  return <SheetHUD opacity={opacity} />;
};
