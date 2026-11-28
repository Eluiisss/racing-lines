import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { COLOR, OPACITY, SHEET_INSET, STROKE, TYPE, VIDEO } from "../theme";
import { COLD_OPEN, FPS, SCENES, SCENE_ORDER } from "../timeline";
import { ramp, EASE } from "../lib/ease";
import { CornerTicks, FrameSvg, SvgText } from "./Primitives";

/**
 * Persistent drawing-sheet frame: inset border, corner registration ticks and a sparse title
 * block (sheet name, timecode, sheet number, scale) in #666666. Reads the ABSOLUTE frame, so
 * render it at the top level of the main composition, outside any scene <Sequence>.
 */
export const SheetHUD: React.FC<{ opacity?: number }> = ({ opacity = 1 }) => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = VIDEO;
  const x0 = SHEET_INSET;
  const y0 = SHEET_INSET;
  const w = W - SHEET_INSET * 2;
  const h = H - SHEET_INSET * 2;

  const sceneIndex = Math.max(
    0,
    SCENE_ORDER.findIndex((k) => frame >= SCENES[k].from && frame < SCENES[k].from + SCENES[k].durationInFrames),
  );
  const scene = SCENES[SCENE_ORDER[sceneIndex]];
  const sinceCut = frame - scene.from;

  const ticks = ramp(frame, COLD_OPEN.cornerTicks[0], COLD_OPEN.cornerTicks[1], EASE.out);
  const border = ramp(frame, 4, 22, EASE.out);
  const text = ramp(frame, 8, 20);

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
              {timecode}
            </SvgText>
            <SvgText x={x0 + 24} y={y0 + h - 30} size={TYPE.micro} opacity={OPACITY.strong}>
              {`Sheet ${String(sceneIndex + 1).padStart(2, "0")} / ${String(SCENE_ORDER.length).padStart(2, "0")}`}
            </SvgText>
            <SvgText x={x0 + w - 24} y={y0 + h - 30} size={TYPE.micro} anchor="end" opacity={OPACITY.strong}>
              Scale 1 : 10 · mm
            </SvgText>
          </g>
        ) : null}
      </FrameSvg>
    </AbsoluteFill>
  );
};
