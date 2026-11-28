import React from "react";
import { COLOR, OPACITY, STROKE, TRACKING, VIDEO } from "../../theme";
import { EASE, clamp01, ramp } from "../../lib/ease";
import { DrawLine, SvgText, TickScale } from "../../components/Primitives";
import { CAP, COL, lin, onBeat, textWidth } from "./layout";
import { gaugeRpm, type EngineId } from "./engineRpm";

/**
 * Crisp annotation system shared by the four cuts (frame pixels, cut-local frames). One title
 * block, one RPM strip, one spec table, one datum flash — the cuts only re-arrange them.
 */

/* ------------------------------------------------------------------------------------------ */
/* Title block: FIG line · big year · make / model · commit hash                               */
/* ------------------------------------------------------------------------------------------ */

export const TITLE = {
  fig: 30,
  year: 128,
  yearTracking: -0.02,
  make: 44,
  model: 56,
  hash: 26,
  message: 24,
  /** Block height (top of FIG caps → bottom of the hash badge). */
  height: 214,
} as const;

const yearWidth = (year: string) => textWidth(year, TITLE.year, TITLE.yearTracking);

export type TitleText = {
  fig: string;
  view: string;
  year: number;
  make: string;
  model: string;
  hash: string;
  message: string;
};

/** Path drawn on by dasharray (length must be the path's true length). */
const DrawPath: React.FC<{ d: string; length: number; progress: number; stroke?: string; opacity?: number; width?: number }> = ({
  d,
  length,
  progress,
  stroke = COLOR.line,
  opacity = OPACITY.soft,
  width = STROKE.hair,
}) => {
  if (progress <= 0) {
    return null;
  }
  return (
    <path
      d={d}
      fill="none"
      stroke={stroke}
      strokeOpacity={opacity}
      strokeWidth={width}
      strokeDasharray={progress < 1 ? `${length * progress} ${length + 1}` : undefined}
      strokeLinecap="butt"
    />
  );
};

/** The site's `.hash` badge: 1px #666 @ 0.5 frame, ink digits. Returns its width. */
export const hashBadgeWidth = (hash: string, size: number = TITLE.hash) => textWidth(hash, size, 0.04) + 22;

export const HashBadge: React.FC<{ x: number; y: number; hash: string; size?: number; progress: number }> = ({
  x,
  y,
  hash,
  size = TITLE.hash,
  progress,
}) => {
  const w = hashBadgeWidth(hash, size);
  const h = Math.round(size * 1.5);
  const pFrame = clamp01(progress / 0.7);
  const pText = clamp01((progress - 0.25) / 0.5);
  // Frame draws from the top-left corner both ways round and meets bottom-right.
  const half = w + h;
  return (
    <g>
      <DrawPath d={`M${x} ${y}H${x + w}V${y + h}`} length={half} progress={pFrame} opacity={OPACITY.soft} width={STROKE.hair} />
      <DrawPath d={`M${x} ${y}V${y + h}H${x + w}`} length={half} progress={pFrame} opacity={OPACITY.soft} width={STROKE.hair} />
      {pText > 0 ? (
        <SvgText x={x + 11} y={y + h / 2 + (size * CAP) / 2} size={size} color={COLOR.ink} weight={600} tracking="0.04em" upper={false} typeOn={pText}>
          {hash}
        </SvgText>
      ) : null}
    </g>
  );
};

export const TitleBlock: React.FC<{ f: number; x?: number; y: number; text: TitleText }> = ({ f, x = COL.left, y, text }) => {
  const figBase = y + TITLE.fig * CAP;
  const figW = textWidth(text.fig, TITLE.fig, 0.08);
  const ruleX0 = x + figW + 12;
  const ruleX1 = ruleX0 + 44;
  const viewX = ruleX1 + 16;

  const yearTop = figBase + 30;
  const yearBase = yearTop + TITLE.year * CAP;
  const nameX = x + yearWidth(String(text.year)) + 30;
  const makeBase = yearTop + TITLE.make * CAP;
  const modelBase = yearBase;

  const hashTop = yearBase + 28;
  const msgX = x + hashBadgeWidth(text.hash) + 14;
  const msgBase = hashTop + Math.round(TITLE.hash * 1.5) / 2 + (TITLE.message * CAP) / 2;

  return (
    <g>
      <SvgText x={x} y={figBase} size={TITLE.fig} color={COLOR.ink} weight={700} knockout>
        {text.fig}
      </SvgText>
      <DrawLine x1={ruleX0} y1={figBase - (TITLE.fig * CAP) / 2} x2={ruleX1} y2={figBase - (TITLE.fig * CAP) / 2} progress={onBeat(f, 1, 5)} stroke={COLOR.ink} opacity={1} width={STROKE.fine} />
      <SvgText x={viewX} y={figBase} size={TITLE.fig} color={COLOR.line} weight={500} typeOn={lin(f, 1, 6)} knockout>
        {text.view}
      </SvgText>

      {/* The year lands ON the cut (no type-on): it is what the eye reads first. */}
      <SvgText x={x - 4} y={yearBase} size={TITLE.year} color={COLOR.ink} weight={600} tracking={`${TITLE.yearTracking}em`} upper={false} knockout>
        {String(text.year)}
      </SvgText>
      <SvgText x={nameX} y={makeBase} size={TITLE.make} color={COLOR.ink} weight={500} tracking={TRACKING.label} typeOn={lin(f, 1, 5)} knockout>
        {text.make}
      </SvgText>
      <SvgText x={nameX - 2} y={modelBase} size={TITLE.model} color={COLOR.ink} weight={700} tracking="0em" typeOn={lin(f, 2, 7)} knockout>
        {text.model}
      </SvgText>

      <HashBadge x={x} y={hashTop} hash={text.hash} progress={ramp(f, 3, 9, EASE.out)} />
      <SvgText x={msgX} y={msgBase} size={TITLE.message} color={COLOR.line} weight={500} tracking="0.02em" upper={false} typeOn={lin(f, 5, 12)} knockout>
        {text.message}
      </SvgText>
    </g>
  );
};

/* ------------------------------------------------------------------------------------------ */
/* RPM strip: the dyno readout that re-arms on every cut                                       */
/* ------------------------------------------------------------------------------------------ */

export const RPM = {
  x0: COL.left,
  x1: 900,
  /** Scale baseline y (ticks hang below it, the bar sits above it). */
  y: 1574,
  max: 12000,
} as const;

const rpmX = (rpm: number) => RPM.x0 + ((RPM.x1 - RPM.x0) * rpm) / RPM.max;

const fmtRpm = (rpm: number) => (Math.round(rpm / 10) * 10).toLocaleString("en-US");

export const RpmStrip: React.FC<{
  f: number;
  /** Which synthesised engine the needle follows (audio/clips/engines.mjs, mirrored in engineRpm.ts). */
  engine: EngineId;
  /** The archive spec figure: target caret on the scale (the note label carries it in words). */
  target: number;
  note: string;
  /** Draw the scale in (first cut only); later cuts find it in place and only re-arm the bar. */
  scaleIn?: boolean;
}> = ({ f, engine, target, note, scaleIn = false }) => {
  const { x0, x1, y } = RPM;
  const rpm = gaugeRpm(engine, f);
  const xBar = rpmX(rpm);
  const pScale = scaleIn ? onBeat(f, 0, 6) : 1;
  const readoutBase = y - 34;
  const unitX = x0 + textWidth(fmtRpm(target), 44, 0) + 14;
  const tx = rpmX(target);
  const labels = Array.from({ length: RPM.max / 1000 + 1 }, (_, i) => i);
  return (
    <g>
      {/* Readout: live figure + unit, the archive fact on the right. */}
      <SvgText x={x0 - 2} y={readoutBase} size={44} color={COLOR.ink} weight={600} tracking="0em" upper={false} knockout>
        {fmtRpm(rpm)}
      </SvgText>
      <SvgText x={unitX} y={readoutBase} size={26} color={COLOR.line} weight={500} knockout>
        rpm
      </SvgText>
      <SvgText x={x1} y={readoutBase} size={24} anchor="end" color={COLOR.line} weight={500} typeOn={lin(f, 2, 9)} knockout>
        {note}
      </SvgText>

      {/* Track, bar and needle. */}
      <rect x={x0} y={y - 13} width={(x1 - x0) * pScale} height={9} fill="none" stroke={COLOR.line} strokeOpacity={OPACITY.faint} strokeWidth={STROKE.hair} />
      <rect x={x0} y={y - 13} width={Math.max(0, xBar - x0)} height={9} fill={COLOR.ink} />
      <line x1={xBar} y1={y - 22} x2={xBar} y2={y + 20} stroke={COLOR.ink} strokeWidth={STROKE.fine} />

      {/* Target caret: where this engine's figure sits on the scale. */}
      <path d={`M${tx - 7} ${y - 30}h14l-7 10z`} fill={COLOR.ink} opacity={onBeat(f, 0, 3)} />

      {/* Scale. */}
      <DrawLine x1={x0} y1={y} x2={x1} y2={y} progress={pScale} stroke={COLOR.line} opacity={OPACITY.strong} width={STROKE.hair} />
      <TickScale x={x0} y={y} length={x1 - x0} step={(x1 - x0) / 48} majorEvery={4} minor={6} major={16} progress={pScale} opacity={OPACITY.strong} />
      {labels.map((i) => {
        const lx = rpmX(i * 1000);
        // Label i lands as the scale's draw passes it (the 12 at the end included).
        const show = clamp01((pScale * (RPM.max / 1000) - i + 1) * 2);
        return show > 0 ? (
          <SvgText key={i} x={lx} y={y + 40} size={22} anchor="middle" color={COLOR.line} opacity={show} tracking="0em">
            {String(i)}
          </SvgText>
        ) : null;
      })}
      <SvgText x={x1 + 26} y={y + 40} size={22} color={COLOR.line} opacity={clamp01((pScale - 0.85) / 0.15)} tracking="0.04em">
        ×1000
      </SvgText>
    </g>
  );
};

/* ------------------------------------------------------------------------------------------ */
/* Spec table nod (the site's .spec-groups table)                                              */
/* ------------------------------------------------------------------------------------------ */

export type SpecRow = { label: string; value: string };

export const SpecTable: React.FC<{
  f: number;
  x: number;
  y: number;
  width: number;
  caption: string;
  rows: SpecRow[];
  start: number;
  labelWidth?: number;
  /** Row type size (px). 36+ so the rows read on a phone (≈12 px at 1/3 scale). */
  size?: number;
}> = ({ f, x, y, width, caption, rows, start, labelWidth = 200, size = 36 }) => {
  const capSize = 26;
  const capH = 46;
  const rowH = Math.round(size * 1.7);
  const h = capH + rowH * rows.length;
  const pFrame = ramp(f, start, start + 7, EASE.out);
  // Caption bar: grows with its own typed text, then runs out to full width — never an empty slab.
  const pType = lin(f, start, start + 4);
  const pFill = ramp(f, start + 2, start + 7, EASE.out);
  const perimeter = 2 * (width + h);
  const capBase = y + capH / 2 + (capSize * CAP) / 2;
  const typedW = Math.min(width, 14 + textWidth(caption, capSize, 0.08) * pType + 14);
  return (
    <g>
      {/* Paper ground so the rows stay legible over blurred linework. */}
      <rect x={x} y={y} width={width} height={h * pFrame} fill={COLOR.paper} fillOpacity={0.86} />
      <rect
        x={x}
        y={y}
        width={width}
        height={h}
        fill="none"
        stroke={COLOR.line}
        strokeOpacity={OPACITY.soft}
        strokeWidth={STROKE.hair}
        strokeDasharray={pFrame < 1 ? `${perimeter * pFrame} ${perimeter}` : undefined}
      />
      {pType > 0 ? (
        <>
          {/* Ink fill grows behind the typed caption, never ahead of it. */}
          <rect x={x} y={y} width={Math.max(typedW, width * pFill)} height={capH} fill={COLOR.ink} />
          <SvgText x={x + 14} y={capBase} size={capSize} color={COLOR.paper} weight={600} typeOn={pType}>
            {caption}
          </SvgText>
        </>
      ) : null}
      {rows.map((r, i) => {
        const top = y + capH + i * rowH;
        const rs = start + 2 + i * 2;
        const pRule = ramp(f, rs, rs + 5, EASE.out);
        const base = top + rowH / 2 + (size * CAP) / 2;
        return (
          <g key={r.label}>
            {i < rows.length - 1 ? (
              <DrawLine x1={x} y1={top + rowH} x2={x + width} y2={top + rowH} progress={pRule} stroke={COLOR.line} opacity={OPACITY.faint} width={1} />
            ) : null}
            <DrawLine x1={x + labelWidth} y1={top} x2={x + labelWidth} y2={top + rowH} progress={pRule} stroke={COLOR.line} opacity={OPACITY.faint} width={1} />
            <SvgText x={x + 16} y={base} size={size} color={COLOR.line} weight={500} tracking="0.04em" typeOn={lin(f, rs, rs + 4)}>
              {r.label}
            </SvgText>
            <SvgText x={x + labelWidth + 18} y={base} size={size} color={COLOR.ink} weight={600} tracking="0.02em" typeOn={lin(f, rs + 1, rs + 6)}>
              {r.value}
            </SvgText>
          </g>
        );
      })}
    </g>
  );
};

/* ------------------------------------------------------------------------------------------ */
/* Cut accent + construction lines                                                             */
/* ------------------------------------------------------------------------------------------ */

/**
 * Datum flash on the cut: a frame-wide ink crosshair through the new drawing's datum for two
 * frames (registration), handing over to the quiet construction lines.
 */
export const DatumFlash: React.FC<{ f: number; x: number; y: number }> = ({ f, x, y }) => {
  if (f > 1) {
    return null;
  }
  const o = f < 1 ? 1 : 0.4;
  const { width: W, height: H } = VIDEO;
  return (
    <g>
      <line x1={0} y1={y} x2={W} y2={y} stroke={COLOR.ink} strokeOpacity={o} strokeWidth={STROKE.hair} />
      <line x1={x} y1={0} x2={x} y2={H} stroke={COLOR.ink} strokeOpacity={o} strokeWidth={STROKE.hair} />
      <rect x={x - 7} y={y - 7} width={14} height={14} fill="none" stroke={COLOR.ink} strokeOpacity={o} strokeWidth={STROKE.fine} />
    </g>
  );
};

/** Dash-dot centre line (the drafting convention for axes), drawn from its midpoint. */
export const CentreLine: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  progress?: number;
  opacity?: number;
  width?: number;
}> = ({ x1, y1, x2, y2, progress = 1, opacity = OPACITY.soft, width = STROKE.hair }) => (
  <DrawLine x1={x1} y1={y1} x2={x2} y2={y2} progress={progress} from="center" stroke={COLOR.line} opacity={opacity} width={width} dash="34 8 6 8" />
);

/* ------------------------------------------------------------------------------------------ */
/* Site HUD box + pen tips                                                                     */
/* ------------------------------------------------------------------------------------------ */

/** Crisp plotter pen riding the head of a stroke that is drawing on behind the blur. */
export const PenTip: React.FC<{ x: number; y: number; opacity?: number }> = ({ x, y, opacity = 1 }) => (
  <g opacity={opacity}>
    <circle cx={x} cy={y} r={8} fill="none" stroke={COLOR.ink} strokeOpacity={0.8} strokeWidth={STROKE.hair} />
    <circle cx={x} cy={y} r={2.75} fill={COLOR.ink} />
  </g>
);

/** The site's `.hud` corner box (EngineBay): paper 85 %, 1px #666 @ 0.3 border, label + ink value rows. */
export const HudBox: React.FC<{
  x: number;
  y: number;
  rows: { label: string; value?: string }[];
  /** Right-align the box on x. */
  alignRight?: boolean;
  progress: number;
  size?: number;
}> = ({ x, y, rows, alignRight = false, progress, size = 22 }) => {
  const p = clamp01(progress);
  if (p <= 0) {
    return null;
  }
  const padX = 12;
  const rowH = Math.round(size * 1.45);
  const lineW = (r: { label: string; value?: string }) =>
    textWidth(r.label, size, 0.08) + (r.value ? textWidth(" ", size, 0.08) + textWidth(r.value, size, 0.08) : 0);
  const w = Math.max(...rows.map(lineW)) + padX * 2;
  const h = rowH * rows.length + 12;
  const x0 = alignRight ? x - w : x;
  return (
    <g opacity={p}>
      <rect x={x0} y={y} width={w} height={h} fill={COLOR.paper} fillOpacity={0.85} stroke={COLOR.line} strokeOpacity={OPACITY.faint} strokeWidth={1} />
      {rows.map((r, i) => {
        const base = y + 6 + rowH * i + rowH / 2 + (size * CAP) / 2;
        const labelW = textWidth(r.label + " ", size, 0.08);
        return (
          <g key={r.label}>
            <SvgText x={x0 + padX} y={base} size={size} color={COLOR.line}>
              {r.label}
            </SvgText>
            {r.value ? (
              <SvgText x={x0 + padX + labelW} y={base} size={size} color={COLOR.ink} weight={600}>
                {r.value}
              </SvgText>
            ) : null}
          </g>
        );
      })}
    </g>
  );
};

/** Small cross on a datum point (wheel centre, engine axis). */
export const Datum: React.FC<{ x: number; y: number; size?: number; progress?: number; color?: string; opacity?: number }> = ({
  x,
  y,
  size = 16,
  progress = 1,
  color = COLOR.ink,
  opacity = 1,
}) => {
  const p = clamp01(progress);
  if (p <= 0) {
    return null;
  }
  const s = size * p;
  return <path d={`M${x - s} ${y}h${2 * s}M${x} ${y - s}v${2 * s}`} stroke={color} strokeOpacity={opacity} strokeWidth={STROKE.fine} />;
};
