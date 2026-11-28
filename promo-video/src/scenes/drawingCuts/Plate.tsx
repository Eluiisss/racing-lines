import React from "react";
import { VIDEO } from "../../theme";
import type { Box, PreparedDrawing, Tier } from "../../lib/drawing";
import { InkDrawing, type DrawOrder, type TierStyle } from "../../components/InkDrawing";
import type { Cam } from "./layout";

/**
 * A prepared drawing seen through a cut camera, drawing on, on its own blurred plate.
 *
 * The plate is a frame-sized layer (+ a margin so the blur never fades in at the frame edge) that
 * clips its content BEFORE the CSS blur (overflow clip → filter → clip-path), so the blur only ever
 * processes ~1.2 Mpx however large the drawing is, and an optional clip-path cuts the blurred result
 * with a crisp edge (the X-ray lens).
 */

/** Plate margin beyond the frame (px). Must exceed ~2σ of the strongest blur used. */
export const PLATE_MARGIN = 72;

export type PlateProps = {
  drawing: PreparedDrawing;
  cam: Cam;
  progress: number;
  /** Gaussian sigma in px (CSS blur). 0 = crisp. */
  blur: number;
  opacity?: number;
  order?: DrawOrder;
  origin?: [number, number];
  region?: Box;
  penSpan?: number;
  minLength?: number;
  weight?: number;
  tierStyle?: Partial<Record<Tier, Partial<TierStyle>>>;
  massOpacity?: number;
  /** CSS clip-path in FRAME coordinates; receives the plate margin to offset its geometry. */
  clip?: (margin: number) => string;
};

export const Plate: React.FC<PlateProps> = ({
  drawing,
  cam,
  progress,
  blur,
  opacity = 1,
  order,
  origin,
  region,
  penSpan,
  minLength,
  weight,
  tierStyle,
  massOpacity = 0,
  clip,
}) => {
  if (opacity <= 0) {
    return null;
  }
  const M = PLATE_MARGIN;
  const [vx, vy, vw] = drawing.viewBox;
  return (
    <div
      style={{
        position: "absolute",
        left: -M,
        top: -M,
        width: VIDEO.width + 2 * M,
        height: VIDEO.height + 2 * M,
        overflow: "hidden",
        filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined,
        clipPath: clip ? clip(M) : undefined,
        opacity,
      }}
    >
      <InkDrawing
        drawing={drawing}
        width={vw * cam.s}
        progress={progress}
        order={order}
        origin={origin}
        region={region}
        penSpan={penSpan}
        minLength={minLength}
        weight={weight}
        tierStyle={tierStyle}
        massOpacity={massOpacity}
        style={{ position: "absolute", left: cam.tx + vx * cam.s + M, top: cam.ty + vy * cam.s + M }}
      />
    </div>
  );
};

/** clip-path: everything EXCEPT a circle (frame coords) — the bodywork with the X-ray hole. */
export const clipOutsideCircle = (cx: number, cy: number, r: number) => (m: number) => {
  const W = VIDEO.width + 2 * m;
  const H = VIDEO.height + 2 * m;
  const x = cx + m;
  const y = cy + m;
  return `path(evenodd, "M0 0H${W}V${H}H0Z M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0Z")`;
};

/** clip-path: only a circle (frame coords) — what the X-ray lens sees. */
export const clipInsideCircle = (cx: number, cy: number, r: number) => (m: number) =>
  `circle(${r.toFixed(2)}px at ${(cx + m).toFixed(2)}px ${(cy + m).toFixed(2)}px)`;

/** clip-path: a frame-space rectangle (x0, y0) – (x1, y1). */
export const clipRect = (x0: number, y0: number, x1: number, y1: number) => (m: number) =>
  `polygon(${x0 + m}px ${y0 + m}px, ${x1 + m}px ${y0 + m}px, ${x1 + m}px ${y1 + m}px, ${x0 + m}px ${y1 + m}px)`;
