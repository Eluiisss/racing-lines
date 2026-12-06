import React from "react";
import { AbsoluteFill } from "remotion";
import { CENTER } from "../theme";
import { EASE, lerp, ramp } from "../lib/ease";
import { useDrawing } from "../lib/drawing";
import { InkDrawing } from "../components/InkDrawing";
import { FrameSvg } from "../components/Primitives";
import { BEAT } from "./timing";
import type { CarReelData } from "./schema";

/* ------------------------------------------------------------------------------------------ */
/* Camera: one function of the ABSOLUTE frame, shared by the drawing and every overlay that is   */
/* registered to it (dimension lines, wheel marks), so they never drift apart.                  */
/* ------------------------------------------------------------------------------------------ */
/** Rendered width of the whole side view once the camera has pulled out. */
const FIT_WIDTH = 900;
/** On-screen radius of the front wheel face at the start of the pull-out. */
const WHEEL_PX = 230;
/** Vertical centre of the drawing (leaves room for the commit card underneath). */
export const STAGE_Y = 820;

export type Camera = { s: number; toScreen: (p: [number, number]) => [number, number]; left: number; top: number; width: number };

export const cameraAt = (abs: number, data: CarReelData): Camera => {
  const [vx, vy, vw, vh] = data.side.viewBox;
  const fitS = FIT_WIDTH / vw;
  const centre: [number, number] = [vx + vw / 2, vy + vh / 2];
  const wheel = data.side.front;
  const zoomS = wheel ? WHEEL_PX / wheel.r : fitS * 3;
  const datum: [number, number] = wheel ? [wheel.cx, wheel.cy] : centre;

  const hold = data.axleHoldFrames;
  const z = ramp(abs, BEAT.zoomOut[0] + hold, BEAT.zoomOut[1] + hold, EASE.snap);
  // A slow push keeps the held drawing alive until the crossfade.
  const push = 1 + 0.025 * ramp(abs, BEAT.zoomOut[1], BEAT.signStart, EASE.linear);
  const s = Math.exp(lerp(Math.log(zoomS), Math.log(fitS), z)) * push;
  const p0: [number, number] = [lerp(datum[0], centre[0], z), lerp(datum[1], centre[1], z)];
  const ay = lerp(CENTER.y, STAGE_Y, z);
  const toScreen = (p: [number, number]): [number, number] => [CENTER.x + (p[0] - p0[0]) * s, ay + (p[1] - p0[1]) * s];
  const [left, top] = toScreen([vx, vy]);
  return { s, toScreen, left, top, width: vw * s };
};

/** Draw-on progress of the side view. */
export const inkProgress = (abs: number) => ramp(abs, BEAT.ink[0], BEAT.ink[1], EASE.linear);

/** The side view drawing on (radially from the front wheel, where the camera starts). */
export const DrawingStage: React.FC<{ data: CarReelData; abs: number }> = ({ data, abs }) => {
  const drawing = useDrawing(data.side.file);
  if (!drawing) {
    return null;
  }
  const cam = cameraAt(abs, data);
  const origin: [number, number] = data.side.front ? [data.side.front.cx, data.side.front.cy] : [data.side.viewBox[0], data.side.viewBox[1]];
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: cam.left, top: cam.top }}>
        <InkDrawing drawing={drawing} width={cam.width} progress={inkProgress(abs)} order="radial" origin={origin} penSpan={0.1} showPenTips />
      </div>
    </AbsoluteFill>
  );
};

/** Frame-space overlay helper. */
export const Overlay: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill>
    <FrameSvg>{children}</FrameSvg>
  </AbsoluteFill>
);
