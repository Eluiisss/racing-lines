import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { COLOR, OPACITY, SHEET_INSET, STROKE, TYPE, VIDEO } from "../theme";
import { COLD_OPEN, FPS, SCENES, SCENE_ORDER } from "../timeline";
import { ramp, EASE } from "../lib/ease";
import { CornerTicks, FrameSvg, SvgText } from "./Primitives";

export type SheetSection = { from: number; durationInFrames: number; sheet: string };

export type SheetHUDProps = {
  opacity?: number;
  /** Sheet sections (default: the brand reel's SCENES). */
  sections?: SheetSection[];
  /** Draw the border/ticks/labels in over the first frames (default true). False = present from frame 0 (loops). */
  animateIn?: boolean;
  /** Replaces the timecode (top right). A fixed string keeps a looping video seamless. */
  topRight?: string;
  /** Replaces "Sheet 0N / 0M" (bottom left). */
  bottomLeft?: string;
  /** Replaces "Scale 1 : 10 · mm" (bottom right). */
  bottomRight?: string;
  /** Frame size the sheet border fits (default: the 1080×1920 video), e.g. a 1080×1350 cut. */
  size?: { width: number; height: number };
};

/**
 * Persistent drawing-sheet frame: inset border, corner registration ticks and a sparse title
 * block (sheet name, timecode, sheet number, scale) in #666666. Reads the ABSOLUTE frame, so
 * render it at the top level of the main composition, outside any scene <Sequence>.
 * Defaults reproduce the brand reel; the per-car reel passes its own sections and fixed labels.
 */
export const SheetHUD: React.FC<SheetHUDProps> = ({ opacity = 1, sections, animateIn = true, topRight, bottomLeft, bottomRight, size }) => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = size ?? VIDEO;
  const x0 = SHEET_INSET;
  const y0 = SHEET_INSET;
  const w = W - SHEET_INSET * 2;
  const h = H - SHEET_INSET * 2;

  const list: SheetSection[] = sections ?? SCENE_ORDER.map((k) => SCENES[k]);
  const sceneIndex = Math.max(
    0,
    list.findIndex((s) => frame >= s.from && frame < s.from + s.durationInFrames),
  );
  const scene = list[sceneIndex];
  const sinceCut = animateIn ? frame - scene.from : Infinity;

  const ticks = animateIn ? ramp(frame, COLD_OPEN.cornerTicks[0], COLD_OPEN.cornerTicks[1], EASE.out) : 1;
  const border = animateIn ? ramp(frame, 4, 22, EASE.out) : 1;
  const text = animateIn ? ramp(frame, 8, 20) : 1;

  const totalSeconds = frame / FPS;
  const ss = Math.floor(totalSeconds);
  const ff = frame % FPS;
  const timecode = `TC 00:00:${String(ss).padStart(2, "0")}:${String(ff).padStart(2, "0")}`;

  if (opacity <= 0) {
    return null;
  }

  return (
    <AbsoluteFill style={{ opacity }}>
      <FrameSvg>
        {border > 0 ? (
          <rect
            x={x0}
            y={y0}
            width={w}
            height={h}
            fill="none"
            stroke={COLOR.line}
            strokeOpacity={OPACITY.soft}
            strokeWidth={STROKE.hair}
            strokeDasharray={border < 1 ? `${2 * (w + h) * border} ${2 * (w + h)}` : undefined}
          />
        ) : null}
        <CornerTicks x={x0} y={y0} w={w} h={h} size={34} progress={ticks} />
        {text > 0 ? (
          <g opacity={text}>
            <SvgText x={x0 + 24} y={y0 + 46} size={TYPE.micro} color={COLOR.ink} weight={600} typeOn={Math.min(1, sinceCut / 6)}>
              {scene.sheet}
            </SvgText>
            <SvgText x={x0 + w - 24} y={y0 + 46} size={TYPE.micro} anchor="end" opacity={OPACITY.strong}>
              {topRight ?? timecode}
            </SvgText>
            <SvgText x={x0 + 24} y={y0 + h - 30} size={TYPE.micro} opacity={OPACITY.strong}>
              {bottomLeft ?? `Sheet ${String(sceneIndex + 1).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}`}
            </SvgText>
            <SvgText x={x0 + w - 24} y={y0 + h - 30} size={TYPE.micro} anchor="end" opacity={OPACITY.strong}>
              {bottomRight ?? "Scale 1 : 10 · mm"}
            </SvgText>
          </g>
        ) : null}
      </FrameSvg>
    </AbsoluteFill>
  );
};
