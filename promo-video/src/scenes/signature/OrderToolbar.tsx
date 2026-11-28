import React from "react";
import { COLOR, OPACITY, STROKE, TYPE } from "../../theme";
import { SIGNATURE } from "../../timeline";
import { EASE, lerp, ramp } from "../../lib/ease";
import { CornerTicks, SvgText } from "../../components/Primitives";
import {
  CHIP_BASELINE,
  CHIP_LABELS,
  CHIP_W,
  COL,
  MONO,
  TOOLBAR,
  chipContentLeft,
  chipX,
  textOut,
} from "./layout";

/**
 * The site's order toggle (`.toolbar__group` with "Order" + two `.chip`s), in UI space.
 * Pressed chip = ink fill + paper text. On the toggle the ink fill slides from chip 1 to chip 2;
 * the text under it inverts exactly where the fill passes (paper copy clipped to the fill).
 *
 * The press has to read at phone size, in house style (the cold open's reticle lock): four ink
 * registration brackets close in on "Newest first" and LOCK onto it on the toggle frame (UI click),
 * the chip outline flashes heavy ink and the chip goes down 5 px, then the brackets release outward.
 */

/** Tap brackets: appear at toggle − 4, close in (accelerating) until the lock, release after. */
const TAP = { appear: 4, padFrom: 46, padLock: 7, padRelease: 30, size: 30, release: [1, 5] as [number, number] };

const CAP = MONO.cap * TOOLBAR.textSize;

/** ↑ / ↓ drawn as SVG: stem + filled head, sized to the caps of the chip label. */
const Arrow: React.FC<{ x: number; dir: "up" | "down"; color: string }> = ({ x, dir, color }) => {
  const top = CHIP_BASELINE - CAP;
  const bottom = CHIP_BASELINE;
  const cx = x + TOOLBAR.arrowW / 2;
  const head = 15;
  const half = TOOLBAR.arrowW / 2;
  const stem = 4.5;
  if (dir === "up") {
    return (
      <g fill={color}>
        <path d={`M${cx} ${top}L${cx + half} ${top + head}H${cx - half}Z`} />
        <rect x={cx - stem / 2} y={top + head - 1} width={stem} height={bottom - top - head + 1} />
      </g>
    );
  }
  return (
    <g fill={color}>
      <path d={`M${cx} ${bottom}L${cx + half} ${bottom - head}H${cx - half}Z`} />
      <rect x={cx - stem / 2} y={top} width={stem} height={bottom - top - head + 1} />
    </g>
  );
};

const ChipContent: React.FC<{ k: 0 | 1; color: string; dy: number }> = ({ k, color, dy }) => {
  const left = chipContentLeft(k);
  return (
    <g transform={`translate(0 ${dy})`}>
      <Arrow x={left} dir={k === 0 ? "up" : "down"} color={color} />
      <SvgText
        x={left + TOOLBAR.arrowW + TOOLBAR.arrowGap}
        y={CHIP_BASELINE}
        size={TOOLBAR.textSize}
        color={color}
        weight={600}
        tracking={`${TOOLBAR.trackingEm}em`}
      >
        {CHIP_LABELS[k]}
      </SvgText>
    </g>
  );
};

export const OrderToolbar: React.FC<{ frame: number }> = ({ frame: f }) => {
  const out = textOut(f);
  if (out >= 1) {
    return null;
  }
  const slide = ramp(f, SIGNATURE.chipSlide[0], SIGNATURE.chipSlide[1], EASE.snap);
  const pressed = f >= SIGNATURE.toggle;
  const T = SIGNATURE.toggle;
  // The site's chip states at video scale: `:hover` (ink border, lifts) a beat before the click
  // as anticipation, `:active` (down 5px) on the click frame, then released.
  const hover = ramp(f, T - 3, T - 1, EASE.out);
  const press = pressed ? 5 * (1 - ramp(f, T + 1, T + 5, EASE.site)) : -2 * hover;
  // Heavy ink outline flash on the click, relaxing to the hover border.
  const flash = pressed ? 1 - ramp(f, T + 1, T + 4, EASE.out) : 0;
  // Tap brackets: close in on chip 2 (#666 → ink on the lock), then release outward and fade.
  const tapIn = ramp(f, T - TAP.appear, T, EASE.in);
  const tapOut = ramp(f, T + TAP.release[0], T + TAP.release[1], EASE.out);
  const tapOpacity = ramp(f, T - TAP.appear, T - TAP.appear + 1, EASE.linear) * (1 - tapOut);
  const tapPad = pressed ? lerp(TAP.padLock, TAP.padRelease, tapOut) : lerp(TAP.padFrom, TAP.padLock, tapIn);

  const x0 = chipX(0);
  const x1 = chipX(1);
  const fillX = lerp(x0, x1, slide);
  const top = TOOLBAR.chipTop;
  const h = TOOLBAR.chipHeight;
  // The fill rides the pressed chip's nudge once it is mostly over it.
  const fillDy = press * ramp(slide, 0.5, 0.9, EASE.linear);
  const rise = -18 * ramp(f, SIGNATURE.collapse[0], SIGNATURE.collapse[0] + 4, EASE.in);
  const clipId = "sig-chip-fill";
  const dys: [number, number] = [0, press];

  return (
    <g opacity={1 - out} transform={`translate(0 ${rise})`}>
      <defs>
        <clipPath id={clipId}>
          <rect x={fillX} y={top + fillDy} width={CHIP_W} height={h} rx={TOOLBAR.radius} />
        </clipPath>
      </defs>

      {/* border-block: 1px var(--line-30) */}
      <path
        d={`M${COL.left} ${TOOLBAR.ruleTop}H${COL.right}M${COL.left} ${TOOLBAR.ruleBottom}H${COL.right}`}
        stroke={COLOR.line}
        strokeOpacity={OPACITY.faint}
        strokeWidth={STROKE.hair}
      />
      <SvgText x={COL.left} y={TOOLBAR.labelBaseline} size={TYPE.small} color={COLOR.line}>
        Order
      </SvgText>

      {/* Chip outlines (1px var(--line-50)). */}
      {([0, 1] as const).map((k) => (
        <rect
          key={k}
          x={chipX(k)}
          y={top + dys[k]}
          width={CHIP_W}
          height={h}
          rx={TOOLBAR.radius}
          fill="none"
          stroke={COLOR.line}
          strokeOpacity={OPACITY.soft}
          strokeWidth={STROKE.fine}
        />
      ))}
      {hover > 0 ? (
        <rect
          x={x1}
          y={top + press}
          width={CHIP_W}
          height={h}
          rx={TOOLBAR.radius}
          fill="none"
          stroke={COLOR.ink}
          strokeOpacity={hover}
          strokeWidth={STROKE.fine}
        />
      ) : null}
      {flash > 0 ? (
        <rect
          x={x1}
          y={top + press}
          width={CHIP_W}
          height={h}
          rx={TOOLBAR.radius}
          fill="none"
          stroke={COLOR.ink}
          strokeOpacity={flash}
          strokeWidth={STROKE.heavy}
        />
      ) : null}
      {tapOpacity > 0.01 ? (
        <CornerTicks
          x={x1 - tapPad}
          y={top + press - tapPad}
          w={CHIP_W + 2 * tapPad}
          h={h + 2 * tapPad}
          size={TAP.size}
          stroke={pressed ? COLOR.ink : COLOR.line}
          opacity={pressed ? tapOpacity : tapOpacity * OPACITY.strong}
          width={STROKE.ink}
        />
      ) : null}

      {/* Ink labels, the sliding ink fill, then paper labels clipped to the fill. */}
      <ChipContent k={0} color={COLOR.ink} dy={dys[0]} />
      <ChipContent k={1} color={COLOR.ink} dy={dys[1]} />
      <rect x={fillX} y={top + fillDy} width={CHIP_W} height={h} rx={TOOLBAR.radius} fill={COLOR.ink} />
      <g clipPath={`url(#${clipId})`}>
        <ChipContent k={0} color={COLOR.paper} dy={dys[0]} />
        <ChipContent k={1} color={COLOR.paper} dy={dys[1]} />
      </g>
    </g>
  );
};
