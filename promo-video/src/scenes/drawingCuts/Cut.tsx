import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { COLOR } from "../../theme";
import { EASE, lerp, ramp } from "../../lib/ease";
import { useDrawing, type PreparedDrawing, type Tier } from "../../lib/drawing";
import type { DrawOrder } from "../../components/InkDrawing";
import { Callout, DimensionLine, FrameSvg } from "../../components/Primitives";
import { DatumFlash, PenTip, RpmStrip, TitleBlock, type TitleText } from "./Annotations";
import { breath, camFrom, onBeat, poseAt, sx, sy, toScreen, visibleRegion, type Cam, type Pose } from "./layout";
import type { EngineId } from "./engineRpm";
import { Plate } from "./Plate";
import { penHeads, scheduleStrokes } from "./schedule";

/**
 * One quick cut: a large drawing drawing on behind a blur (+ a larger, softer ghost plate for the
 * overlapping-plans depth), a snap camera move, and the crisp annotation system in front.
 * Everything is a pure function of the CUT-local frame; the parent <Sequence> hard-cuts it.
 */

export type GhostSpec = {
  /** Scale relative to the main plate (about the camera focus). */
  k: number;
  /** Offset of the ghost (px) at rest. */
  dx: number;
  dy: number;
  /** Extra share of the camera move the ghost travels (parallax: it sits nearer the lens). */
  parallax: number;
  /** Blur multiplier vs. the main plate. */
  blurK: number;
  /** Progress lead (the ghost runs slightly ahead, a faint pre-image of the next strokes). */
  lead: number;
};

export type CutSpec = {
  duration: number;
  drawing: string;
  /** Drawing point (viewBox units) the camera frames. */
  focus: [number, number];
  from: Pose;
  to: Pose;
  progress: [number, number];
  order: DrawOrder;
  origin?: [number, number];
  penSpan: number;
  weight: number;
  minLength?: number;
  /** Blur sigma: on the cut → focus peak → at the cut out. */
  blur: [number, number, number];
  ghost: GhostSpec;
  title: TitleText;
  titleY: number;
  /** Datum for the cut flash (viewBox units). */
  datum: [number, number];
  /** Tachometer: follows `engine`'s synthesised rpm; `target` is the archive spec figure (caret). */
  rpm: { engine: EngineId; target: number; note: string; scaleIn?: boolean };
  callout: {
    anchor: [number, number];
    /** Elbow + label are fixed on the frame; the leader tracks the moving drawing. */
    elbow: [number, number];
    run: number;
    label: string;
    sub?: string;
    size?: number;
    at: [number, number];
  };
  dimension?: {
    a: [number, number];
    b: [number, number];
    /** Perpendicular offset in px AT THE REST POSE (`to`); it scales with the camera. */
    offset: number;
    label: string;
    at: [number, number];
  };
  /** Crisp pen tips on the heads of the strokes being drawn, for these tiers (none if omitted). */
  pens?: Tier[];
  /** Extra crisp construction geometry in drawing space (ground line, centre lines…). */
  construction?: (cam: Cam, f: number) => React.ReactNode;
  /** Extra crisp overlay (spec table…). */
  extra?: (f: number, cam: Cam) => React.ReactNode;
};

export const MAIN_TIERS = {
  1: { opacity: 0.5 },
  2: { opacity: 0.8 },
  3: { opacity: 1 },
} as const;

/**
 * The ghost (depth) plate's own tiers, drawn at plate opacity 1: every tier is #666 inside the
 * 0.3–0.8 band at rest (plate × stroke ≥ 0.3), faint by weight and blur rather than by opacity.
 */
export const GHOST_TIERS = {
  1: { stroke: COLOR.line, opacity: 0.3 },
  2: { stroke: COLOR.line, opacity: 0.34 },
  3: { stroke: COLOR.line, opacity: 0.4 },
} as const;

export const ghostCam = (spec: CutSpec, pose: Pose): Cam => {
  const g = spec.ghost;
  const rest = spec.to;
  const p: Pose = {
    // Always k× the main plate; a zoom carries it a little further (it sits nearer the lens).
    s: pose.s * g.k * Math.pow(pose.s / rest.s, g.parallax * 0.5),
    ax: pose.ax + g.dx + (pose.ax - rest.ax) * g.parallax,
    ay: pose.ay + g.dy + (pose.ay - rest.ay) * g.parallax,
  };
  return camFrom(spec.focus, p);
};

/** Global draw-on progress at a cut-local frame (linear: the pen never eases). */
export const cutProgress = (spec: Pick<CutSpec, "progress" | "duration">, f: number) =>
  lerp(spec.progress[0], spec.progress[1], ramp(f, 0, spec.duration - 1, EASE.linear));

const useRegion = (spec: CutSpec) =>
  React.useMemo(() => visibleRegion([camFrom(spec.focus, spec.from), camFrom(spec.focus, spec.to)], 120), [spec]);

const CutPlates: React.FC<{ spec: CutSpec; drawing: PreparedDrawing; f: number; cam: Cam; ghost: Cam }> = ({ spec, drawing, f, cam, ghost }) => {
  const region = useRegion(spec);
  const progress = cutProgress(spec, f);
  const blur = breath(f, spec.duration, spec.blur[0], spec.blur[1], spec.blur[2]);
  const common = {
    drawing,
    order: spec.order,
    origin: spec.origin,
    region,
    penSpan: spec.penSpan,
    minLength: spec.minLength,
    tierStyle: MAIN_TIERS,
  };
  return (
    <>
      <Plate
        {...common}
        tierStyle={GHOST_TIERS}
        cam={ghost}
        progress={Math.min(1, progress + spec.ghost.lead)}
        blur={blur * spec.ghost.blurK}
        weight={spec.weight * 0.8}
      />
      <Plate {...common} cam={cam} progress={progress} blur={blur} weight={spec.weight} />
    </>
  );
};

/** The plotter pens: crisp tips on the heads of the strokes the blurred plate is drawing. */
const CutPens: React.FC<{ spec: CutSpec; drawing: PreparedDrawing; f: number; cam: Cam }> = ({ spec, drawing, f, cam }) => {
  const region = useRegion(spec);
  const strokes = React.useMemo(
    () => scheduleStrokes(drawing, spec.order, spec.penSpan, region, spec.minLength, spec.origin),
    [drawing, spec.order, spec.penSpan, region, spec.minLength, spec.origin],
  );
  if (!spec.pens || f < 1) {
    return null;
  }
  const heads = penHeads(strokes, cutProgress(spec, f), spec.penSpan, 1 / cam.s, spec.pens);
  return (
    <g>
      {heads.map((h, i) => (
        <PenTip key={i} x={sx(cam, h.x)} y={sy(cam, h.y)} />
      ))}
    </g>
  );
};

export const Cut: React.FC<{ spec: CutSpec }> = ({ spec }) => {
  const f = useCurrentFrame();
  const drawing = useDrawing(spec.drawing);
  if (!drawing) {
    return null;
  }
  const pose = poseAt(f, spec.from, spec.to, spec.duration);
  const cam = camFrom(spec.focus, pose);
  const ghost = ghostCam(spec, pose);
  const datum = toScreen(cam, spec.datum);

  const c = spec.callout;
  const anchor = toScreen(cam, c.anchor);
  const d = spec.dimension;

  return (
    <AbsoluteFill>
      <CutPlates spec={spec} drawing={drawing} f={f} cam={cam} ghost={ghost} />
      <FrameSvg>
        {spec.construction ? spec.construction(cam, f) : null}
        {d
          ? (() => {
              const a = toScreen(cam, d.a);
              const b = toScreen(cam, d.b);
              return (
                <DimensionLine
                  x1={a[0]}
                  y1={a[1]}
                  x2={b[0]}
                  y2={b[1]}
                  offset={(d.offset * cam.s) / spec.to.s}
                  label={d.label}
                  labelSize={30}
                  progress={onBeat(f, d.at[0], d.at[1], EASE.out)}
                  color={COLOR.line}
                  opacity={0.8}
                  width={1.5}
                />
              );
            })()
          : null}
        <CutPens spec={spec} drawing={drawing} f={f} cam={cam} />
        <Callout
          ax={anchor[0]}
          ay={anchor[1]}
          ex={c.elbow[0]}
          ey={c.elbow[1]}
          run={c.run}
          label={c.label}
          sub={c.sub}
          size={c.size ?? 30}
          progress={ramp(f, c.at[0], c.at[1], EASE.out)}
        />
        {spec.extra ? spec.extra(f, cam) : null}
        <TitleBlock f={f} y={spec.titleY} text={spec.title} />
        <RpmStrip f={f} engine={spec.rpm.engine} target={spec.rpm.target} note={spec.rpm.note} scaleIn={spec.rpm.scaleIn} />
        <DatumFlash f={f} x={datum[0]} y={datum[1]} />
      </FrameSvg>
    </AbsoluteFill>
  );
};
