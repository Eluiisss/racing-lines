import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { COLOR, OPACITY, SAFE, SHEET_INSET, STROKE, VIDEO } from "../../theme";
import { EASE, lerp, pad, ramp } from "../../lib/ease";
import { useDrawing } from "../../lib/drawing";
import { Callout, CornerTicks, DrawLine, FrameSvg } from "../../components/Primitives";
import { DatumFlash, HudBox, RpmStrip, TitleBlock, type TitleText } from "./Annotations";
import { GHOST_TIERS, MAIN_TIERS } from "./Cut";
import type { EngineId } from "./engineRpm";
import { breath, camFrom, lin, onBeat, poseAt, toScreen, visibleRegion, type Pose } from "./layout";
import { Plate } from "./Plate";
import { XrayLens } from "./XrayLens";

/**
 * FIG. 03 — the Ford GT X-ray, staged like the site's EngineBay inspection window: a fixed band
 * with corner ticks, the bay (glass engine cover on) drawing on behind a blur, and the X-ray lens
 * sweeping across it showing the bare engine inside the ring, nearly in focus ("seeing through").
 * The camera pushes into the engine; the assembly radiates from the site's own origin.
 */

export type XraySpec = {
  duration: number;
  cover: string;
  internals: string;
  /** Engine block centre (viewBox units) — the camera focus and the datum. */
  focus: [number, number];
  from: Pose;
  to: Pose;
  /** The inspection window, fixed on the frame (px). */
  stage: { top: number; bottom: number };
  /** Radial assembly origin (viewBox units). */
  origin: [number, number];
  progress: [number, number];
  insideProgress: [number, number];
  penSpan: number;
  weight: number;
  blur: [number, number, number];
  /** Lens path in drawing units, radius in px. */
  lens: { from: [number, number]; to: [number, number]; r: number; open: [number, number]; move: [number, number] };
  title: TitleText;
  titleY: number;
  rpm: { engine: EngineId; target: number; note: string };
  callout: { anchor: [number, number]; elbow: [number, number]; run: number; label: string; sub?: string; at: [number, number] };
  /** The site's HUD part count for this engine drawing (paths in v6-engine-no-cover.svg). */
  parts: number;
};

export const XrayCut: React.FC<{ spec: XraySpec }> = ({ spec }) => {
  const f = useCurrentFrame();
  const cover = useDrawing(spec.cover);
  const inside = useDrawing(spec.internals);
  const region = React.useMemo(() => visibleRegion([camFrom(spec.focus, spec.from), camFrom(spec.focus, spec.to)], 120), [spec]);
  if (!cover || !inside) {
    return null;
  }
  const D = spec.duration;
  const W = VIDEO.width;
  const { top, bottom } = spec.stage;
  const pose = poseAt(f, spec.from, spec.to, D);
  const cam = camFrom(spec.focus, pose);
  // Ghost: 8% larger about the engine, offset up-left, travelling a little further on the zoom.
  const ghostPose: Pose = {
    s: pose.s * 1.08 * Math.pow(pose.s / spec.to.s, 0.35),
    ax: pose.ax - 30,
    ay: pose.ay - 26,
  };
  const ghost = camFrom(spec.focus, ghostPose);

  const progress = lerp(spec.progress[0], spec.progress[1], ramp(f, 0, D - 1, EASE.linear));
  const insideProgress = lerp(spec.insideProgress[0], spec.insideProgress[1], ramp(f, 0, D - 1, EASE.out));
  const blur = breath(f, D, spec.blur[0], spec.blur[1], spec.blur[2]);
  // The cover thins a little as the camera pushes in, so the window never fills with grey
  // (×0.78 keeps its #666 tiers at 0.39 / 0.62, inside the band).
  const coverOpacity = lerp(1, 0.78, ramp(f, 0, D - 1, EASE.site));

  // Lens: opens on the cut, then sweeps across the engine (registered to the drawing).
  const L = spec.lens;
  const pm = ramp(f, L.move[0], L.move[1], EASE.snap);
  const lu: [number, number] = [lerp(L.from[0], L.to[0], pm), lerp(L.from[1], L.to[1], pm)];
  const [lx, ly] = toScreen(cam, lu);
  const r = L.r * onBeat(f, L.open[0], L.open[1], EASE.out);

  // Plates are frame-sized layers offset by the plate margin m; the stage clips them all.
  const coverClip = (m: number) => {
    const x = lx + m;
    const y = ly + m;
    const hole =
      r > 0.5
        ? ` M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0Z`
        : "";
    return `path(evenodd, "M0 0H${W + 2 * m}V${VIDEO.height + 2 * m}H0Z${hole}")`;
  };
  const lensClip = (m: number) => `circle(${r.toFixed(2)}px at ${(lx + m).toFixed(2)}px ${(ly + m).toFixed(2)}px)`;

  const c = spec.callout;
  const anchor = toScreen(cam, c.anchor);
  const datum = toScreen(cam, spec.focus);
  const pStage = onBeat(f, 0, 6, EASE.out);
  const assembly = Math.round(insideProgress * 100);

  return (
    <AbsoluteFill>
      {/* Inspection window: everything drawing-related lives inside the band. */}
      <AbsoluteFill style={{ clipPath: `polygon(0px ${top}px, ${W}px ${top}px, ${W}px ${bottom}px, 0px ${bottom}px)` }}>
        {/* Far: ghost of the bay (no hole — a double exposure under the lens). */}
        <Plate
          drawing={cover}
          cam={ghost}
          progress={Math.min(1, progress + 0.06)}
          blur={blur * 1.9}
          order="radial"
          origin={spec.origin}
          region={region}
          penSpan={spec.penSpan}
          weight={spec.weight * 0.8}
          tierStyle={GHOST_TIERS}
        />
        {/* Mid: the bay with its glass engine cover, blurred, with the X-ray hole. */}
        <Plate
          drawing={cover}
          cam={cam}
          progress={progress}
          blur={blur}
          order="radial"
          origin={spec.origin}
          region={region}
          penSpan={spec.penSpan}
          weight={spec.weight}
          tierStyle={MAIN_TIERS}
          opacity={coverOpacity}
          clip={coverClip}
        />
        {/* Inside the lens: the bare engine assembling from its core, nearly in focus. */}
        {r > 0.5 ? (
          <Plate
            drawing={inside}
            cam={cam}
            progress={insideProgress}
            blur={blur * 0.2}
            order="radial"
            origin={spec.origin}
            penSpan={0.12}
            weight={spec.weight * 0.6}
            tierStyle={MAIN_TIERS}
            massOpacity={0.35 * ramp(f, 4, 14, EASE.out)}
            clip={lensClip}
          />
        ) : null}
      </AbsoluteFill>

      <FrameSvg>
        {/* Window rules + the site's corner ticks. */}
        <DrawLine x1={0} y1={top} x2={W} y2={top} progress={pStage} from="center" stroke={COLOR.line} opacity={OPACITY.strong} width={STROKE.hair} />
        <DrawLine x1={0} y1={bottom} x2={W} y2={bottom} progress={pStage} from="center" stroke={COLOR.line} opacity={OPACITY.strong} width={STROKE.hair} />
        <CornerTicks x={SHEET_INSET} y={top} w={W - 2 * SHEET_INSET} h={bottom - top} size={26} progress={pStage} />

        <HudBox
          x={SAFE.left}
          y={top + 18}
          rows={[{ label: "View · top / rear" }, { label: "Assembly", value: `${pad(assembly, 3)}%` }]}
          progress={lin(f, 2, 5)}
        />
        <HudBox x={SAFE.right} y={top + 18} alignRight rows={[{ label: "Parts", value: pad(spec.parts, 3) }]} progress={lin(f, 3, 6)} />

        <Callout
          ax={anchor[0]}
          ay={anchor[1]}
          ex={c.elbow[0]}
          ey={c.elbow[1]}
          run={c.run}
          label={c.label}
          sub={c.sub}
          size={30}
          progress={ramp(f, c.at[0], c.at[1], EASE.out)}
        />
        {/* The lens sits over the leader: the ring and its halo cut it cleanly. */}
        <XrayLens cx={lx} cy={ly} r={r} ux={lu[0]} uy={lu[1]} label={lin(f, 2, 6)} />
        <TitleBlock f={f} y={spec.titleY} text={spec.title} />
        <RpmStrip f={f} engine={spec.rpm.engine} target={spec.rpm.target} note={spec.rpm.note} />
        <DatumFlash f={f} x={datum[0]} y={datum[1]} />
      </FrameSvg>
    </AbsoluteFill>
  );
};
