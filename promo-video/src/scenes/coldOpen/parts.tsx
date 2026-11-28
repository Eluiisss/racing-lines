import React from "react";
import { COLOR, FONT_FAMILY, OPACITY, STROKE, TRACKING, TYPE } from "../../theme";
import { COLD_OPEN } from "../../timeline";
import { EASE, clamp01, pad, ramp } from "../../lib/ease";
import { Arrowhead, DrawCircle, DrawLine, SvgText } from "../../components/Primitives";
import type { ArchContact } from "./ContourPens";
import {
  DATUM_TAG,
  DIM_ARCH,
  DIM_FACE,
  LOCK,
  READOUT,
  RETICLE,
  armL,
  armR,
  armV,
  axesAt,
  readoutAt,
  reticleRadiusAt,
  toLocal,
} from "./layout";

/** Every component here renders SVG children in DATUM-LOCAL px (origin = datum). */

/**
 * Monospace advance of FONT_FAMILY as the renderer resolves it. Measured: the stack lands on
 * Cascadia Mono in Remotion's headless Chrome (1200/2048 em), not Consolas (1126/2048 em).
 */
const ADVANCE = 0.5859;
const CAP = 0.7;
/** Inked width of a single-line label (no trailing letter-spacing). */
const inkWidth = (s: string, size: number, trackingEm = 0.08) => s.length * ADVANCE * size + Math.max(0, s.length - 1) * trackingEm * size;

/**
 * Left x for a label whose FINAL string is anchored at `x`: type-ons then grow left → right in
 * place instead of sliding (right-aligned / centred text would re-anchor every frame).
 */
const startX = (x: number, full: string, size: number, anchor: "end" | "middle") =>
  anchor === "end" ? x - inkWidth(full, size) : x - inkWidth(full, size) / 2;

const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (cx: number, cy: number, r: number, deg: number) => ({ x: cx + r * Math.cos(rad(deg)), y: cy + r * Math.sin(rad(deg)) });

/** Arc path from a0 to a1 (deg, clockwise when a1 > a0). Keeps any dash pattern while it sweeps. */
const arcPath = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const s = polar(cx, cy, r, a0);
  const e = polar(cx, cy, r, a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `M${s.x} ${s.y}A${r} ${r} 0 ${large} ${sweep} ${e.x} ${e.y}`;
};

/* ---------------------------------------------------------------------------------------- */
/* Construction axes + graduations (back plane)                                             */
/* ---------------------------------------------------------------------------------------- */

export const DatumAxes: React.FC<{ f: number }> = ({ f }) => {
  const p = axesAt(f);
  if (p <= 0) {
    return null;
  }
  // Graduations: every 20px out to 400px, majors every 100px; they appear as the axis passes them.
  const reachH = 640 * p;
  const reachV = 1040 * p;
  const ticks: string[] = [];
  for (let s = 40; s <= 400; s += 20) {
    const major = s % 100 === 0;
    const h = major ? 7 : 3.5;
    if (s <= reachH) {
      ticks.push(`M${s} ${-h}V${h}M${-s} ${-h}V${h}`);
    }
    if (s <= reachV) {
      ticks.push(`M${-h} ${s}H${h}M${-h} ${-s}H${h}`);
    }
  }
  return (
    <g>
      <DrawLine x1={-640} y1={0} x2={640} y2={0} progress={p} from="center" opacity={OPACITY.soft} width={STROKE.hair} />
      <DrawLine x1={0} y1={-1040} x2={0} y2={1040} progress={p} from="center" opacity={OPACITY.soft} width={STROKE.hair} />
      {ticks.length > 0 ? <path d={ticks.join("")} stroke={COLOR.line} strokeOpacity={OPACITY.soft} strokeWidth={STROKE.hair} fill="none" /> : null}
    </g>
  );
};

/* ---------------------------------------------------------------------------------------- */
/* Crosshair arms + reticle (front plane)                                                   */
/* ---------------------------------------------------------------------------------------- */

/**
 * Instrument colour: #2C2C2C while it is the subject, handing over to #666 @ 0.8 once the drawing
 * takes the foreground (`recede` 0 → 1). Crossfaded by opacity, so only palette colours render.
 */
const InstrumentInk: React.FC<{ recede: number; children: (stroke: string, opacity: number) => React.ReactNode }> = ({ recede, children }) => {
  const k = clamp01(recede);
  if (k <= 0) {
    return <>{children(COLOR.ink, 1)}</>;
  }
  if (k >= 1) {
    return <>{children(COLOR.line, OPACITY.strong)}</>;
  }
  return (
    <>
      <g opacity={1 - k}>{children(COLOR.ink, 1)}</g>
      <g opacity={k}>{children(COLOR.line, OPACITY.strong)}</g>
    </>
  );
};

/**
 * The four arms: parked as ink stubs in the sheet border from frame 0 (the poster frame already
 * points at the datum), deployed + travelling at heavy weight, seated at ink weight on the latch.
 */
export const CrosshairArms: React.FC<{ f: number; recede?: number }> = ({ f, recede = 0 }) => {
  const l = armL(f);
  const r = armR(f);
  const v = armV(f);
  const d = [
    l.tail > l.head ? `M${-l.head} 0H${-l.tail}` : "",
    r.tail > r.head ? `M${r.head} 0H${r.tail}` : "",
    v.tail > v.head ? `M0 ${-v.head}V${-v.tail}M0 ${v.head}V${v.tail}` : "",
  ].join("");
  if (!d) {
    return null;
  }
  const width = f < LOCK ? STROKE.heavy : STROKE.ink;
  return (
    <InstrumentInk recede={recede}>
      {(stroke, opacity) => <path d={d} stroke={stroke} strokeOpacity={opacity} strokeWidth={width} strokeLinecap="butt" fill="none" />}
    </InstrumentInk>
  );
};

export const Reticle: React.FC<{ f: number; recede?: number }> = ({ f, recede = 0 }) => {
  const [r0] = COLD_OPEN.reticle;
  if (f < r0) {
    return null;
  }
  const locked = f >= LOCK;
  const r = reticleRadiusAt(f);

  // Graduated outer ring: a protractor that sweeps on after the lock, then turns slowly
  // counter-clockwise, with the ink sweep.
  const ringP = ramp(f, LOCK + 2, COLD_OPEN.reticle[1], EASE.out);
  const turn = -Math.max(0, f - (LOCK + 2)) * 0.4;
  const ring: string[] = [];
  for (let a = 0; a < 360; a += 5) {
    if (a / 360 > ringP) break;
    const major = a % 30 === 0;
    const r1 = RETICLE.ringR;
    const r2 = RETICLE.ringR + (major ? RETICLE.ringMajor : RETICLE.ringMinor);
    const ang = -90 + a + turn;
    const p1 = polar(0, 0, r1, ang);
    const p2 = polar(0, 0, r2, ang);
    ring.push(`M${p1.x.toFixed(2)} ${p1.y.toFixed(2)}L${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`);
  }

  // Latch ticks: four short bars across the circle at 45°, there from the lock frame on.
  const latch = [45, 135, 225, 315]
    .map((a) => {
      const p1 = polar(0, 0, RETICLE.r - 8, a);
      const p2 = polar(0, 0, RETICLE.r + 10, a);
      return `M${p1.x.toFixed(2)} ${p1.y.toFixed(2)}L${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    })
    .join("");

  return (
    <g>
      {locked ? (
        <InstrumentInk recede={recede}>
          {(stroke, opacity) => (
            <>
              <circle cx={0} cy={0} r={r} fill="none" stroke={stroke} strokeOpacity={opacity} strokeWidth={STROKE.fine} />
              <path d={latch} stroke={stroke} strokeOpacity={opacity} strokeWidth={STROKE.line} fill="none" />
            </>
          )}
        </InstrumentInk>
      ) : (
        // Loose: sweeps on wide in #666, closes in (accelerating) until the latch snaps it tight.
        <DrawCircle cx={0} cy={0} r={r} progress={ramp(f, r0, r0 + 3, EASE.out)} stroke={COLOR.line} opacity={OPACITY.strong} width={STROKE.fine} />
      )}
      {ring.length > 0 ? <path d={ring.join("")} stroke={COLOR.line} strokeOpacity={OPACITY.soft} strokeWidth={STROKE.hair} fill="none" /> : null}
    </g>
  );
};

/** The datum point itself: on the paper from frame 0 (the cold open's first mark). */
export const DatumDot: React.FC = () => <circle cx={0} cy={0} r={4} fill={COLOR.ink} />;

/* ---------------------------------------------------------------------------------------- */
/* Readouts + datum feature symbol (front plane)                                            */
/* ---------------------------------------------------------------------------------------- */

const Readout: React.FC<{ axis: "X" | "Y"; value: number; baseline: number; typeOn: number; locked: boolean }> = ({
  axis,
  value,
  baseline,
  typeOn,
  locked,
}) => {
  const digits = pad(value, 7, 2);
  const full = `${axis} ${digits}`;
  const n = Math.round(full.length * clamp01(typeOn));
  if (n <= 0) {
    return null;
  }
  const shown = full.slice(0, n);
  return (
    <text
      x={startX(READOUT.right, full, READOUT.size, "end")}
      y={baseline}
      fontFamily={FONT_FAMILY}
      fontSize={READOUT.size}
      fontWeight={500}
      style={{ letterSpacing: TRACKING.label, fontVariantNumeric: "tabular-nums" }}
      stroke={COLOR.paper}
      strokeWidth={14}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      <tspan fill={COLOR.line}>{shown.slice(0, 2)}</tspan>
      <tspan fill={locked ? COLOR.ink : COLOR.line}>{shown.slice(2)}</tspan>
    </text>
  );
};

export const Readouts: React.FC<{ f: number }> = ({ f }) => {
  const [r0] = COLD_OPEN.readout;
  if (f < r0) {
    return null;
  }
  const locked = f >= LOCK;
  const typeOn = ramp(f, r0, r0 + 4, EASE.linear);
  // The values ARE the arm positions: they converge with the arms, hunt in the last hundredths
  // while the arms sit at the detent, and freeze on the latch (digits turn to ink).
  return (
    <g>
      <Readout axis="X" value={readoutAt(f, "x")} baseline={READOUT.xBaseline} typeOn={typeOn} locked={locked} />
      <Readout axis="Y" value={readoutAt(f, "y")} baseline={READOUT.yBaseline} typeOn={typeOn} locked={locked} />
    </g>
  );
};

/** GD&T-style datum identifier on top of the readouts: the point gets its name on the lock. */
export const DatumTag: React.FC<{ f: number }> = ({ f }) => {
  const p = ramp(f, LOCK, LOCK + 3, EASE.out);
  if (p <= 0) {
    return null;
  }
  const s = DATUM_TAG.box;
  const x = READOUT.right - s;
  const y = DATUM_TAG.cy - s / 2;
  const per = 4 * s;
  return (
    <g>
      <rect x={x} y={y} width={s} height={s} fill={COLOR.paper} stroke="none" />
      <rect
        x={x}
        y={y}
        width={s}
        height={s}
        fill="none"
        stroke={COLOR.ink}
        strokeWidth={STROKE.fine}
        strokeDasharray={p < 1 ? `${per * p} ${per}` : undefined}
      />
      {f >= LOCK + 2 ? (
        <SvgText x={x + s / 2} y={DATUM_TAG.cy + DATUM_TAG.letter * CAP * 0.5} size={DATUM_TAG.letter} anchor="middle" color={COLOR.ink} weight={600} tracking="0">
          A
        </SvgText>
      ) : null}
      <SvgText
        x={startX(x - 14, "DATUM", DATUM_TAG.label, "end")}
        y={DATUM_TAG.cy + DATUM_TAG.label * CAP * 0.5}
        size={DATUM_TAG.label}
        color={COLOR.line}
        knockout
        typeOn={ramp(f, LOCK + 1, LOCK + 6, EASE.linear)}
      >
        Datum
      </SvgText>
    </g>
  );
};

/* ---------------------------------------------------------------------------------------- */
/* Dimensions (ink plane: they register with the drawing): lines, then labels                */
/* ---------------------------------------------------------------------------------------- */

const DIM_TEXT = TYPE.body;

/** Ø of the wheel face circle: compass sweep, then a linear dimension under the wheel (beat 58). */
/** Clear space round a dimension value (px): the line is broken and the sheet cleared there. */
const DIM_LABEL_PAD = { x: 14, y: 12 } as const;

export const FaceDimension: React.FC<{ f: number; part: "lines" | "label" }> = ({ f, part }) => {
  const beat = COLD_OPEN.dimension1;
  const { cx, cy, r, lineY, label } = DIM_FACE;
  const labelW = inkWidth(label, DIM_TEXT);
  const gapL = cx - labelW / 2 - DIM_LABEL_PAD.x;
  const gapR = cx + labelW / 2 + DIM_LABEL_PAD.x;
  if (part === "label") {
    const t = ramp(f, beat, beat + 4, EASE.linear);
    if (t <= 0) return null;
    const capH = DIM_TEXT * CAP;
    return (
      <g>
        {/* The value sits in a cleared gap: no axis, grid or dimension line runs through it. */}
        <rect x={gapL} y={lineY - capH / 2 - DIM_LABEL_PAD.y} width={gapR - gapL} height={capH + 2 * DIM_LABEL_PAD.y} fill={COLOR.paper} />
        <SvgText
          x={startX(cx, label, DIM_TEXT, "middle")}
          y={lineY + DIM_TEXT * CAP * 0.5}
          size={DIM_TEXT}
          color={COLOR.ink}
          weight={600}
          knockout
          typeOn={t}
          upper={false}
        >
          {label}
        </SvgText>
      </g>
    );
  }
  const circle = ramp(f, beat - 10, beat - 1, EASE.out);
  const ext = ramp(f, beat - 4, beat - 1, EASE.out);
  const line = ramp(f, beat - 3, beat, EASE.out);
  if (circle <= 0) return null;
  const xl = cx - r;
  const xr = cx + r;
  return (
    <g>
      <path
        d={arcPath(cx, cy, r, 90, 90 + 359.99 * circle)}
        fill="none"
        stroke={COLOR.line}
        strokeOpacity={OPACITY.soft}
        strokeWidth={STROKE.hair}
        strokeDasharray="14 9"
      />
      <DrawLine x1={xl} y1={cy + 8} x2={xl} y2={lineY + 14} progress={ext} opacity={OPACITY.firm} width={STROKE.hair} />
      <DrawLine x1={xr} y1={cy + 8} x2={xr} y2={lineY + 14} progress={ext} opacity={OPACITY.firm} width={STROKE.hair} />
      {/* Dimension line, broken round the value: both halves run out from the gap to the arrows. */}
      <DrawLine x1={gapL} y1={lineY} x2={xl} y2={lineY} progress={line} opacity={OPACITY.strong} width={STROKE.hair} />
      <DrawLine x1={gapR} y1={lineY} x2={xr} y2={lineY} progress={line} opacity={OPACITY.strong} width={STROKE.hair} />
      {f >= beat ? (
        <>
          <Arrowhead x={xl} y={lineY} angle={180} size={16} color={COLOR.ink} opacity={1} />
          <Arrowhead x={xr} y={lineY} angle={0} size={16} color={COLOR.ink} opacity={1} />
        </>
      ) : null}
    </g>
  );
};

/**
 * Radius from datum A to the arch lip (beat 72): the line runs out from the protractor ring and
 * its arrow lands ON the drawn lip — the arch is then traced from that very point.
 */
export const ArchDimension: React.FC<{ f: number; part: "lines" | "label"; contact: ArchContact | null }> = ({ f, part, contact }) => {
  const beat = COLD_OPEN.dimension2;
  if (!contact) {
    return null;
  }
  const tip = toLocal(contact.point[0], contact.point[1]);
  const angle = (Math.atan2(tip.y, tip.x) * 180) / Math.PI;
  const reach = Math.hypot(tip.x, tip.y);
  const elbow = polar(0, 0, reach + DIM_ARCH.elbow, angle);
  const toRight = Math.cos(rad(angle)) >= 0;
  const shelfEnd = { x: elbow.x + (toRight ? DIM_ARCH.shelf : -DIM_ARCH.shelf), y: elbow.y };
  const label = `R ${contact.r.toFixed(2)}`;
  if (part === "label") {
    const t = ramp(f, beat, beat + 4, EASE.linear);
    if (t <= 0) return null;
    const x = toRight ? shelfEnd.x + 12 : startX(shelfEnd.x - 12, label, DIM_TEXT, "end");
    return (
      <SvgText x={x} y={elbow.y + DIM_TEXT * CAP * 0.5} size={DIM_TEXT} color={COLOR.ink} weight={600} knockout typeOn={t} upper={false}>
        {label}
      </SvgText>
    );
  }
  const line = ramp(f, beat - 4, beat, EASE.out);
  const leader = ramp(f, beat, beat + 2, EASE.out);
  if (line <= 0) return null;
  const start = polar(0, 0, RETICLE.ringR + RETICLE.ringMajor + 16, angle);
  return (
    <g>
      <DrawLine x1={start.x} y1={start.y} x2={tip.x} y2={tip.y} progress={line} opacity={OPACITY.strong} width={STROKE.hair} />
      {f >= beat ? <Arrowhead x={tip.x} y={tip.y} angle={angle} size={16} color={COLOR.ink} opacity={1} /> : null}
      <DrawLine x1={tip.x} y1={tip.y} x2={elbow.x} y2={elbow.y} progress={clamp01(leader * 2)} opacity={OPACITY.strong} width={STROKE.hair} />
      <DrawLine x1={elbow.x} y1={elbow.y} x2={shelfEnd.x} y2={shelfEnd.y} progress={clamp01(leader * 2 - 1)} opacity={OPACITY.strong} width={STROKE.hair} />
    </g>
  );
};
