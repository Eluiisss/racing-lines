import React from "react";
import { COLOR, OPACITY, STROKE } from "../../theme";
import { DRAWING_CUTS } from "../../timeline";
import { EASE, ramp } from "../../lib/ease";
import { carBySlug, commitHash, commitMessage, type ArchiveCar } from "../../lib/archive";
import { CentreLine, Datum, SpecTable, type TitleText } from "./Annotations";
import type { CutSpec, GhostSpec } from "./Cut";
import type { XraySpec } from "./XrayCut";
import { onBeat, sx, sy, type Cam } from "./layout";

/**
 * The four cuts. Every number that lands on screen as a spec comes from ARCHIVE (src/lib/archive.ts);
 * drawing coordinates come from assets/svg/README.md (manifest landmarks) and probe renders.
 */

const titleFor = (index: number): TitleText => {
  const cut = DRAWING_CUTS[index];
  const car: ArchiveCar = carBySlug(cut.slug);
  return {
    fig: `Fig. ${String(index + 1).padStart(2, "0")}`,
    view: cut.view,
    year: car.year,
    make: car.make,
    model: car.model,
    hash: commitHash(car.slug),
    message: commitMessage(car),
  };
};

/** Top of a title block placed low (bottom-anchored cuts): clears the RPM strip readout. */
const TITLE_LOW = 1236;

const GHOST: GhostSpec = { k: 1.08, dx: 34, dy: -30, parallax: 0.6, blurK: 1.9, lead: 0.06 };

/**
 * Ground pad under a tyre: a firm line with 45° hatching beneath (the drafting "fixed ground"
 * symbol), so it never reads as one of the paper's grid lines. Grows from its middle.
 */
const GroundPad: React.FC<{ y: number; x0: number; x1: number; progress: number }> = ({ y, x0, x1, progress }) => {
  if (progress <= 0) {
    return null;
  }
  const mid = (x0 + x1) / 2;
  const half = ((x1 - x0) / 2) * progress;
  const a = mid - half;
  const b = mid + half;
  const hatch: string[] = [];
  for (let x = Math.ceil(a / 14) * 14 + 10; x <= b; x += 14) {
    hatch.push(`M${x} ${y + 2}l-10 10`);
  }
  return (
    <g>
      <line x1={a} y1={y} x2={b} y2={y} stroke={COLOR.line} strokeOpacity={OPACITY.strong} strokeWidth={STROKE.fine} />
      <path d={hatch.join("")} stroke={COLOR.line} strokeOpacity={OPACITY.soft} strokeWidth={STROKE.hair} />
    </g>
  );
};

/* ------------------------------------------------------------------------------------------ */
/* FIG. 01 · Volkswagen Beetle 1963 · front elevation                                          */
/* ------------------------------------------------------------------------------------------ */

const beetle = carBySlug(DRAWING_CUTS[0].slug);
/**
 * Schematic hidden-line envelope of the rear engine as seen through the front elevation: on the
 * car's axis, low, between the wheels (drawing units). A drafting convention marking where the
 * engine sits behind this view, not a measured outline.
 */
const BEETLE_ENGINE = { x0: 440, x1: 840, y0: 622, y1: 738 } as const;
const BEETLE_ENGINE_ANCHOR: [number, number] = [639.75, 738];

/** Hidden-line (short dashes) rectangle in drawing units; opens out from the car's axis. */
const HiddenOutline: React.FC<{ cam: Cam; box: { x0: number; x1: number; y0: number; y1: number }; progress: number }> = ({
  cam,
  box,
  progress,
}) => {
  if (progress <= 0) {
    return null;
  }
  const cx = sx(cam, (box.x0 + box.x1) / 2);
  const half = ((box.x1 - box.x0) / 2) * cam.s * progress;
  const y0 = sy(cam, box.y0);
  const y1 = sy(cam, box.y1);
  const d = `M${cx - half} ${y0}H${cx + half}V${y1}H${cx - half}Z`;
  return (
    <g>
      {/* Paper under the dashes so they read over the blurred plate. */}
      <path d={d} fill="none" stroke={COLOR.paper} strokeOpacity={0.7} strokeWidth={6} />
      <path d={d} fill="none" stroke={COLOR.line} strokeOpacity={OPACITY.strong} strokeWidth={STROKE.fine} strokeDasharray="12 7" />
    </g>
  );
};

export const BEETLE: CutSpec = {
  duration: DRAWING_CUTS[0].durationInFrames,
  drawing: DRAWING_CUTS[0].drawing,
  // Zoom centre on the windscreen header: the roof stays under the title block while the camera
  // pulls back from a mid crop to the full face (fender flanks just inside the sheet border). It
  // opens with the dome, windscreen and the fender tops already down, so the cut reads as a car.
  focus: [639.75, 250],
  from: { s: 1.0, ax: 540, ay: 752 },
  to: { s: 0.74, ax: 540, ay: 752 },
  progress: [0.36, 0.73],
  // Scanned top to bottom: the dome and windscreen read first, bumper and tyres never finish.
  order: "top-to-bottom",
  pens: [3],
  penSpan: 0.12,
  weight: 2.2,
  blur: [12, 6, 9],
  ghost: GHOST,
  title: titleFor(0),
  titleY: 230,
  datum: [639.75, 491],
  rpm: { engine: "beetle", target: 3600, note: beetle.power, scaleIn: true },
  callout: {
    // The flat-four sits at the far end of the car, behind this face: the leader lands on its
    // hidden-line envelope (dashed, on the axis, between the wheels), not on the front bodywork.
    anchor: BEETLE_ENGINE_ANCHOR,
    elbow: [760, 1336],
    run: -60,
    label: beetle.engine,
    sub: beetle.layout,
    at: [6, 16],
  },
  dimension: {
    // Fender flanks (vertical from y 529 to 650): overall width, dimensioned above the roof.
    a: [0.25, 589.64],
    b: [1279.25, 589.64],
    offset: -494,
    label: beetle.width ?? "",
    at: [11, 18],
  },
  construction: (cam: Cam, f: number) => {
    const p = onBeat(f, 0, 8);
    const cx = sx(cam, 639.75);
    return (
      <g>
        <CentreLine x1={cx} y1={sy(cam, -70)} x2={cx} y2={sy(cam, 990)} progress={p} />
        <GroundPad y={sy(cam, 907.38)} x0={sx(cam, 20)} x1={sx(cam, 245)} progress={p} />
        <GroundPad y={sy(cam, 907.38)} x0={sx(cam, 1035)} x1={sx(cam, 1260)} progress={p} />
        <CentreLine x1={sx(cam, 40)} y1={sy(cam, 491)} x2={sx(cam, 1240)} y2={sy(cam, 491)} progress={ramp(f, 2, 10, EASE.out)} opacity={OPACITY.faint} />
        <Datum x={sx(cam, 190)} y={sy(cam, 491)} progress={onBeat(f, 1, 5)} />
        <Datum x={sx(cam, 1089.5)} y={sy(cam, 491)} progress={onBeat(f, 3, 7)} />
        <HiddenOutline cam={cam} box={BEETLE_ENGINE} progress={ramp(f, 5, 11, EASE.out)} />
      </g>
    );
  },
};

/* ------------------------------------------------------------------------------------------ */
/* FIG. 02 · Toyota Sprinter Trueno AE86 1983 · side elevation                                 */
/* ------------------------------------------------------------------------------------------ */

const ae86 = carBySlug(DRAWING_CUTS[1].slug);
const AE86_WHEELS = { front: [316.15, 443.65], rear: [1447.15, 443.65], ground: 575.15 } as const;

export const AE86: CutSpec = {
  duration: DRAWING_CUTS[1].durationInFrames,
  drawing: DRAWING_CUTS[1].drawing,
  // Wheelbase midpoint on the axle line: both wheel centres clearly inside the sheet border at
  // rest, bumpers cropped by the frame. The camera tracks the plotter as it sweeps left → right.
  focus: [881.65, 443.65],
  from: { s: 0.8, ax: 540 + 210, ay: 872 },
  to: { s: 0.8, ax: 540, ay: 872 },
  // Starts with the front quarter already down so the cut lands on ink, never finishes the tail.
  progress: [0.16, 0.66],
  order: "left-to-right",
  pens: [3],
  penSpan: 0.12,
  weight: 2.8,
  blur: [10, 5, 8],
  ghost: { ...GHOST, k: 1.1 },
  title: titleFor(1),
  titleY: TITLE_LOW,
  datum: [316.15, 443.65],
  rpm: { engine: "ae86", target: 6600, note: ae86.power },
  callout: {
    // On the bonnet line (tier-3 stroke from the windscreen base (580, 156) to the nose), over the
    // front-mounted 4A-GE just behind the front axle.
    anchor: [470, 170],
    // Label on the title block's make / model column (x 410).
    elbow: [360, 412],
    run: 40,
    label: "4A-GE 1,587 cc inline-4",
    sub: "DOHC 16-valve",
    at: [5, 15],
  },
  dimension: {
    a: [AE86_WHEELS.front[0], AE86_WHEELS.front[1]],
    b: [AE86_WHEELS.rear[0], AE86_WHEELS.rear[1]],
    offset: 168,
    label: ae86.wheelbase ?? "",
    at: [7, 16],
  },
  construction: (cam: Cam, f: number) => {
    const p = onBeat(f, 0, 8);
    const ay = sy(cam, AE86_WHEELS.front[1]);
    return (
      <g>
        <GroundPad y={sy(cam, AE86_WHEELS.ground)} x0={sx(cam, 160)} x1={sx(cam, 490)} progress={p} />
        <GroundPad y={sy(cam, AE86_WHEELS.ground)} x0={sx(cam, 1275)} x1={sx(cam, 1605)} progress={p} />
        <CentreLine x1={sx(cam, 316.15) - 70} y1={ay} x2={sx(cam, 1447.15) + 70} y2={ay} progress={p} opacity={OPACITY.faint} />
        {[AE86_WHEELS.front, AE86_WHEELS.rear].map((w, i) => (
          <g key={i}>
            <CentreLine x1={sx(cam, w[0])} y1={sy(cam, w[1] - 190)} x2={sx(cam, w[0])} y2={sy(cam, w[1]) + 140} progress={ramp(f, 1 + i * 2, 9 + i * 2, EASE.out)} />
            <Datum x={sx(cam, w[0])} y={sy(cam, w[1])} progress={onBeat(f, 1 + i * 2, 5 + i * 2)} />
          </g>
        ))}
      </g>
    );
  },
};

/* ------------------------------------------------------------------------------------------ */
/* FIG. 03 · Ford GT 2017 · X-ray V6 cutaway                                                   */
/* ------------------------------------------------------------------------------------------ */

const gt = carBySlug(DRAWING_CUTS[2].slug);

export const FORD_GT: XraySpec = {
  duration: DRAWING_CUTS[2].durationInFrames,
  cover: DRAWING_CUTS[2].drawing,
  internals: DRAWING_CUTS[2].drawingInside,
  // Engine block centre (manifest: block 609 258 701.85 384.5), held on the window's centre while
  // the camera pushes in from the whole bay to the cam covers.
  focus: [960, 450],
  // A gentle push (not a crash zoom), so the cover stays a readable outline around the lens.
  from: { s: 1.08, ax: 540, ay: 962 },
  to: { s: 1.26, ax: 540, ay: 962 },
  stage: { top: 478, bottom: 1446 },
  // The site's EngineBay assembles from (sheet W / 2, sheet H × 0.45) of its 1920 × 1080 canvas.
  origin: [960, 486],
  progress: [0.2, 0.7],
  insideProgress: [0.3, 0.78],
  penSpan: 0.12,
  weight: 2.2,
  // Focus holds near its sharpest through the push-in instead of drifting back to mush.
  blur: [12, 6, 6.5],
  lens: { from: [760, 440], to: [1140, 440], r: 236, open: [0, 6], move: [1, 23] },
  title: titleFor(2),
  titleY: 236,
  rpm: { engine: "fordgt", target: 6250, note: gt.power },
  callout: {
    // Right-bank turbo plumbing at the end of the sweep.
    anchor: [1110, 470],
    elbow: [830, 1374],
    run: -60,
    label: gt.engine,
    sub: gt.layout,
    at: [8, 18],
  },
  // What the live site's HUD reads for this bay: the <path> count of v6-engine-no-cover.svg.
  parts: 155,
};

/* ------------------------------------------------------------------------------------------ */
/* FIG. 04 · Aston Martin Valkyrie AMR Pro 2021 · side elevation                               */
/* ------------------------------------------------------------------------------------------ */

const valk = carBySlug(DRAWING_CUTS[3].slug);
/** Rear wheel face centre (manifest). */
const VALK_REAR: [number, number] = [1590.75, 240.09];
/**
 * Mid-mounted V12, under the rear deck: the leader lands on the deck line, which the pen draws from
 * the wheel arch forward and reaches here at about f14; the callout starts there (drawing units).
 */
const VALK_V12: [number, number] = [1300, 93];

export const VALKYRIE: CutSpec = {
  duration: DRAWING_CUTS[3].durationInFrames,
  drawing: DRAWING_CUTS[3].drawing,
  // A tight detail: engine bay → rear wheel; cockpit and rear wing are cropped by the frame.
  focus: [1380, 190],
  from: { s: 1.4, ax: 540 - 200, ay: 856 },
  to: { s: 1.4, ax: 540, ay: 856 },
  progress: [0.12, 0.7],
  // Spun out of the rear hub: the spokes land on the cut, the haunch, strakes and V12 bay follow.
  order: "radial",
  origin: [1591.25, 239.59],
  pens: [3],
  penSpan: 0.12,
  weight: 2.6,
  blur: [11, 5, 8],
  ghost: { ...GHOST, dx: -34, k: 1.1 },
  title: titleFor(3),
  titleY: TITLE_LOW,
  datum: VALK_REAR,
  rpm: { engine: "valkyrie", target: 11000, note: `Rev limit ${valk.revLimit ?? ""}` },
  callout: {
    anchor: VALK_V12,
    // Label on the title block's make / model column (x 410).
    elbow: [360, 470],
    run: 40,
    label: valk.engine,
    sub: valk.propulsion,
    // The dot lands once the pen has drawn the deck line through the anchor (≈ f14).
    at: [14, 22],
  },
  construction: (cam: Cam, f: number) => {
    const p = onBeat(f, 0, 8);
    const ay = sy(cam, VALK_REAR[1]);
    return (
      <g>
        <GroundPad y={sy(cam, 369.09)} x0={sx(cam, 1420)} x1={sx(cam, 1760)} progress={p} />
        <CentreLine x1={sx(cam, 1410)} y1={ay} x2={sx(cam, 1770)} y2={ay} progress={p} opacity={OPACITY.faint} />
        <CentreLine x1={sx(cam, VALK_REAR[0])} y1={sy(cam, VALK_REAR[1] - 200)} x2={sx(cam, VALK_REAR[0])} y2={sy(cam, 369.09) + 40} progress={ramp(f, 1, 9, EASE.out)} />
        <Datum x={sx(cam, VALK_REAR[0])} y={sy(cam, VALK_REAR[1])} progress={onBeat(f, 1, 5)} />
      </g>
    );
  },
  extra: (f: number) => (
    <SpecTable
      f={f}
      x={90}
      y={230}
      width={900}
      caption="Technical sheet"
      rows={[
        { label: "Power", value: valk.power },
        { label: "Layout", value: valk.layout },
      ]}
      start={3}
    />
  ),
};
