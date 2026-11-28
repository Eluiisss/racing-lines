import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { useDrawing } from "../lib/drawing";
import { COLOR, OPACITY, STROKE } from "../theme";
import { EASE, ramp } from "../lib/ease";
import { FrameSvg } from "../components/Primitives";
import { RadialInk } from "./coldOpen/RadialInk";
import { ContourPens, useContours } from "./coldOpen/ContourPens";
import { P207, TEXT_CLEARANCE, datumAt, joltAt, zoomAt } from "./coldOpen/layout";
import {
  ArchDimension,
  CrosshairArms,
  DatumAxes,
  DatumDot,
  DatumTag,
  FaceDimension,
  Readouts,
  Reticle,
} from "./coldOpen/parts";

/** Bodywork sits one plane behind the wheel: #666 @ 0.8, a touch finer than the tyre. */
const ARCH_STYLE = { stroke: COLOR.line, opacity: OPACITY.strong, width: STROKE.line };

/** Instrument → drawing hand-over: the crosshair recedes to #666 as the ink takes the foreground. */
const RECEDE: [number, number] = [44, 54];

/**
 * Scene 1 · Cold open (0.0–3.0 s, local frames 0–89). Transparent: paper + HUD are global.
 *
 *   0       poster frame: dot grid + a patch of major grid, rulers, a short graduated datum cross
 *           and the four crosshair arms parked as ink stubs in the sheet border
 *   2–20    datum axes (graduated) grow out of the dot, with the global grid
 *   10–38   crosshair arms deploy out of the sheet border (left 10, right 12, vertical 14), travel
 *           long and heavy, and compact into the detent (EASE.snap); the readouts count with them
 *           and hunt in the last hundredths
 *   34–37   a loose #666 reticle sweeps on and closes in, faster and faster
 *   38      LOCK: arms latch, reticle snaps tight in ink, readouts freeze to ink, 1.5px jolt, DATUM A
 *   40–50   graduated ring sweeps on and turns
 *   42–89   the P207's front wheel blooms out of the hub and sweeps round — never resolves
 *   44–54   the instrument recedes to #666 @ 0.8: the drawing takes the foreground
 *   58      Ø of the face circle lands → two pens trace the tyre up from the ground contact
 *   72      R from datum A lands on the arch lip → two pens trace the arch from the arrow tip
 *   0–89    slow push-in toward the datum (three depth planes); hard cut at 90
 */
export const ColdOpen: React.FC = () => {
  const f = useCurrentFrame();
  const drawing = useDrawing(P207.file);
  const contours = useContours(drawing);
  const d = datumAt(f);
  const zBack = zoomAt(f, "back");
  const zInk = zoomAt(f, "ink");
  const zFront = zoomAt(f, "front");
  const jolt = joltAt(f);
  const recede = ramp(f, RECEDE[0], RECEDE[1], EASE.site);

  // The text block lives on the front plane; express its clearance in ink-plane px.
  const k = zFront / zInk;
  const clear = {
    x: TEXT_CLEARANCE.x0 * k,
    y: TEXT_CLEARANCE.y0 * k,
    w: (TEXT_CLEARANCE.x1 - TEXT_CLEARANCE.x0) * k,
    h: (TEXT_CLEARANCE.y1 - TEXT_CLEARANCE.y0) * k,
  };

  const contact = contours?.contact ?? null;
  return (
    <AbsoluteFill>
      <FrameSvg>
        <defs>
          <mask id="cold-open-ink-clearance" maskUnits="userSpaceOnUse" x={-1400} y={-1400} width={2800} height={2800}>
            <rect x={-1400} y={-1400} width={2800} height={2800} fill="#FFFFFF" />
            <rect x={clear.x} y={clear.y} width={clear.w} height={clear.h} fill="#000000" />
          </mask>
        </defs>
        {/* Back plane: construction. */}
        <g transform={`translate(${d.x} ${d.y}) scale(${zBack})`}>
          <DatumAxes f={f} />
        </g>
        {/* Ink plane: the drawing and the dimensions that measure it (they must register). */}
        <g transform={`translate(${d.x} ${d.y}) scale(${zInk})`}>
          {/* Construction (the dashed face circle) breaks round the readout block like the ink. */}
          <g mask="url(#cold-open-ink-clearance)">
            <FaceDimension f={f} part="lines" />
            <ArchDimension f={f} part="lines" contact={contact} />
          </g>
          {drawing && contours ? (
            <g mask="url(#cold-open-ink-clearance)">
              <RadialInk drawing={drawing} frame={f} zoom={zInk} />
              <ContourPens contours={contours} frame={f} zoom={zInk} archStyle={ARCH_STYLE} />
            </g>
          ) : null}
          <FaceDimension f={f} part="label" />
          <ArchDimension f={f} part="label" contact={contact} />
          <DatumDot />
        </g>
        {/* Front plane: the instrument (gets the registration jolt on the latch). */}
        <g transform={`translate(${d.x + jolt.x} ${d.y + jolt.y}) scale(${zFront})`}>
          <Reticle f={f} recede={recede} />
          <CrosshairArms f={f} recede={recede} />
          <Readouts f={f} />
          <DatumTag f={f} />
        </g>
      </FrameSvg>
    </AbsoluteFill>
  );
};
