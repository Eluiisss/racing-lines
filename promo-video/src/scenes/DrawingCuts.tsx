import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { DRAWING_CUTS } from "../timeline";
import { Cut } from "./drawingCuts/Cut";
import { XrayCut } from "./drawingCuts/XrayCut";
import { AE86, BEETLE, FORD_GT, VALKYRIE } from "./drawingCuts/specs";

/**
 * Scene 3 · Drawing cuts (6.0–9.5 s, local frames 0–104).
 *
 * Four hard cuts, one per engine (DRAWING_CUTS): a large drawing drawing on behind a breathing
 * blur (+ a 30 % ghost plate), never finished, with crisp plotter pens on the strokes being drawn
 * and the annotation system in front (FIG line, year + make / model, commit hash, one real spec
 * callout, dimension / spec table, the RPM strip that re-arms with each engine). Each cut is its own
 * <Sequence>, so the picture cuts on exactly the frames the shutter click and the engine cue
 * start / stop; there are no transitions.
 *
 *   FIG. 01  0–26   Beetle front elevation · scanned top → bottom · pull back to full width
 *   FIG. 02  27–52  AE86 side elevation · plotter sweep left → right · slide left with the pen
 *   FIG. 03  53–78  Ford GT X-ray · bay assembles from the core · lens sweeps the V6 · push in
 *   FIG. 04  79–104 Valkyrie side elevation · spun out of the rear hub · slide right · 11,000 rpm
 *
 * Each cut is premounted by the project default (Config.setDefaultPremountInSeconds), so the
 * Studio / Player preload its drawing before the cut; premounting is off during renders.
 */
export const DrawingCuts: React.FC = () => {
  const [c1, c2, c3, c4] = DRAWING_CUTS;
  return (
    <AbsoluteFill>
      <Sequence name={`Fig. 01 · ${c1.id}`} from={c1.from} durationInFrames={c1.durationInFrames}>
        <Cut spec={BEETLE} />
      </Sequence>
      <Sequence name={`Fig. 02 · ${c2.id}`} from={c2.from} durationInFrames={c2.durationInFrames}>
        <Cut spec={AE86} />
      </Sequence>
      <Sequence name={`Fig. 03 · ${c3.id}`} from={c3.from} durationInFrames={c3.durationInFrames}>
        <XrayCut spec={FORD_GT} />
      </Sequence>
      <Sequence name={`Fig. 04 · ${c4.id}`} from={c4.from} durationInFrames={c4.durationInFrames}>
        <Cut spec={VALKYRIE} />
      </Sequence>
    </AbsoluteFill>
  );
};
