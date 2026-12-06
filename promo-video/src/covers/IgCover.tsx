import React, { useMemo } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { COLOR, OPACITY, STROKE, lineAlpha } from "../theme";
import { carBySlug, commitHash } from "../lib/archive";
import { useDrawing } from "../lib/drawing";
import { DISPLAY_FONT_FAMILY, measureDisplayText, useChakraPetch } from "../lib/fonts";
import { CornerTicks } from "../components/Primitives";
import { COVER_OVERRIDES } from "./overrides";
import type { IgCoverProps } from "./schema";
import { coverDrawing, useSvgSize } from "./drawings";
import { CAR, CENTER_X, CONTENT, COVER, RAIL_DASH, RAIL_Y, STACK, TOP_BAR } from "./layout";

const { width: W, height: H } = COVER;

/** Chakra Petch text (DESIGN.md's technical face), SVG, frame coordinates. */
const DisplayText: React.FC<{
  x: number;
  y: number;
  size: number;
  weight?: number;
  anchor?: "start" | "middle" | "end";
  color?: string;
  tracking?: number;
  children: string;
}> = ({ x, y, size, weight = 400, anchor = "start", color = COLOR.ink, tracking = 0, children }) => (
  <text
    x={x}
    y={y}
    fill={color}
    fontFamily={DISPLAY_FONT_FAMILY}
    fontSize={size}
    fontWeight={weight}
    textAnchor={anchor}
    style={{ letterSpacing: `${tracking}em`, fontVariantNumeric: "tabular-nums" }}
  >
    {children}
  </text>
);

/** Top-bar chip: #666666 at 30% fill, ink label (the draft's HEAD / hash tags). */
const Chip: React.FC<{ x: number; anchor: "start" | "end"; text: string }> = ({ x, anchor, text }) => {
  const { baseline, size } = TOP_BAR;
  const padX = 9;
  const w = measureDisplayText(text, size, 500, 0.02) + padX * 2;
  const left = anchor === "start" ? x : x - w;
  return (
    <g>
      <rect x={left} y={baseline - size * 0.98} width={w} height={size * 1.3} fill={lineAlpha(OPACITY.faint)} />
      <DisplayText x={left + w / 2} y={baseline} size={size} weight={500} anchor="middle" tracking={0.02}>
        {text}
      </DisplayText>
    </g>
  );
};

/**
 * GRID-CONTINUITY RAIL: full-bleed dashed rule (0 → 1080) at RAIL_Y, identical on every card.
 */
export const ContinuityRail: React.FC = () => (
  <line
    x1={0}
    y1={RAIL_Y}
    x2={COVER.width}
    y2={RAIL_Y}
    stroke={COLOR.line}
    strokeOpacity={OPACITY.strong}
    strokeWidth={STROKE.line}
    strokeDasharray={RAIL_DASH}
  />
);

/** The JL signature at rest (as the reel's end frame leaves it): solid #000 + the source hairline. */
const JLSignature: React.FC<{ cx: number; top: number; width: number }> = ({ cx, top, width }) => {
  const logo = useDrawing("svg/jl-logo.svg");
  if (!logo) {
    return null;
  }
  const s = width / logo.viewBox[2];
  return (
    <g transform={`translate(${cx - width / 2} ${top}) scale(${s})`} fill={COLOR.black} stroke={COLOR.black} strokeWidth={0.25}>
      {logo.mass.map((m, i) => (
        <path key={i} d={m.d} />
      ))}
    </g>
  );
};

/** Split "Make Model" into two balanced lines at a word break (used only when one line won't fit). */
const splitTitle = (title: string): [string, string] => {
  const words = title.split(" ");
  let best: [string, string] = [title, ""];
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const diff = Math.abs(a.length - b.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = [a, b];
    }
  }
  return best;
};

/**
 * Instagram post cover, 1080×1350, one per car (still, frame 0), after the 1600×2000 draft:
 * HEAD / hash chips over the dashed continuity rail, then a centred stack — JL mark, the year in a
 * grey box, "Make Model", a commit node — whose stem drops onto the car's front view, which fills
 * the content column and bleeds off the bottom edge. White paper, Chakra Petch, the four-colour
 * palette (DESIGN.md).
 */
export const IgCover: React.FC<IgCoverProps> = (input) => {
  const props = { ...COVER_OVERRIDES[input.slug], ...input };
  const car = carBySlug(props.slug);
  const drawing = coverDrawing(car.slug, props.view);
  const fontsReady = useChakraPetch();
  const svgSize = useSvgSize(drawing.src);

  const title = props.title ?? `${car.make} ${car.model}`;
  const year = props.year ?? String(car.year);

  // Car: the drawing fitted to artWidth (shrunk if it would climb above CAR.minTop), anchored to
  // the bottom edge. The site's SVGs are Figma frames, so the viewBox is the art's bounds.
  const place = useMemo(() => {
    if (!svgSize) {
      return null;
    }
    const bottom = H + CAR.bottomBleed + (props.offsetY ?? 0);
    const s = Math.min((props.artWidth ?? CAR.artWidth) / svgSize.width, (bottom - CAR.minTop) / svgSize.height);
    const width = svgSize.width * s;
    const height = svgSize.height * s;
    return { left: CENTER_X - width / 2, top: bottom - height, width, height };
  }, [svgSize, props.artWidth, props.offsetY]);

  // Title: one line at the preferred size, shrinking to the minimum; beyond that, two lines.
  const titleLayout = useMemo(() => {
    if (!fontsReady) {
      return null;
    }
    const width = measureDisplayText(title, STACK.titleSize, 500);
    const fitSize = Math.floor((STACK.titleSize * STACK.titleMaxWidth) / width);
    if (fitSize >= STACK.titleSize) {
      return { lines: [title], size: STACK.titleSize };
    }
    if (fitSize >= STACK.titleMinSize) {
      return { lines: [title], size: fitSize };
    }
    const lines = splitTitle(title);
    const longest = Math.max(...lines.map((l) => measureDisplayText(l, STACK.titleSize, 500)));
    return { lines, size: Math.min(STACK.titleSize, Math.floor((STACK.titleSize * STACK.titleMaxWidth) / longest)) };
  }, [fontsReady, title]);

  if (!fontsReady || !titleLayout) {
    return <AbsoluteFill style={{ backgroundColor: COLOR.paper }} />;
  }

  const yearW = measureDisplayText(year, STACK.yearSize, 500) + STACK.yearPadX * 2;
  // A two-line title pushes the node and stem down by one line.
  const extra = (titleLayout.lines.length - 1) * STACK.titleLineGap;
  const nodeY = STACK.nodeY + extra;
  const stemTop = nodeY + STACK.nodeR;
  const stemBottom = place ? place.top - STACK.stemGap : stemTop;

  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.paper }}>
      {/* The car first, so the stem and node sit over any linework they touch. */}
      {place ? (
        <Img
          src={drawing.src}
          style={{ position: "absolute", left: place.left, top: place.top, width: place.width, height: place.height }}
        />
      ) : null}

      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {/* Top bar + rail. */}
        <Chip x={TOP_BAR.left} anchor="start" text={props.headLabel ?? "HEAD"} />
        <Chip x={TOP_BAR.right} anchor="end" text={props.hash ?? commitHash(car.slug)} />
        <ContinuityRail />

        {/* Stack: JL mark → year box → title → commit node. */}
        <JLSignature cx={CENTER_X} top={STACK.logoTop} width={STACK.logoWidth} />
        <rect
          x={CENTER_X - yearW / 2}
          y={STACK.yearBoxTop}
          width={yearW}
          height={STACK.yearBoxHeight}
          fill={lineAlpha(OPACITY.faint)}
        />
        <DisplayText
          x={CENTER_X}
          y={STACK.yearBoxTop + STACK.yearBoxHeight / 2 + STACK.yearSize * 0.35}
          size={STACK.yearSize}
          weight={500}
          anchor="middle"
        >
          {year}
        </DisplayText>
        {titleLayout.lines.map((line, i) => (
          <DisplayText key={i} x={CENTER_X} y={STACK.titleBaseline + i * STACK.titleLineGap} size={titleLayout.size} weight={500} anchor="middle">
            {line}
          </DisplayText>
        ))}

        {stemBottom > stemTop ? (
          <line x1={CENTER_X} y1={stemTop} x2={CENTER_X} y2={stemBottom} stroke={COLOR.ink} strokeWidth={STROKE.fine} />
        ) : null}
        <circle cx={CENTER_X} cy={nodeY} r={STACK.haloR} fill={lineAlpha(OPACITY.faint)} />
        <circle cx={CENTER_X} cy={nodeY} r={STACK.nodeR} fill={COLOR.paper} />
        <circle
          cx={CENTER_X}
          cy={nodeY}
          r={STACK.nodeR}
          fill={lineAlpha(OPACITY.faint)}
          stroke={COLOR.ink}
          strokeWidth={STROKE.fine}
        />
      </svg>

      {props.photo && place ? (
        <PhotoInset src={props.photo} position={props.photoPosition} top={nodeY + 48} bottom={place.top - 32} />
      ) : null}
    </AbsoluteFill>
  );
};

const PHOTO = { width: 300, height: 200 } as const;

/** Optional real-photo climax: small B/W inset, framed, to the right of the commit stem. */
const PhotoInset: React.FC<{ src: string; position?: string; top: number; bottom: number }> = ({ src, position, top, bottom }) => {
  const h = Math.min(PHOTO.height, Math.max(120, bottom - top));
  const w = (PHOTO.width * h) / PHOTO.height;
  const x = CONTENT.right - w;
  const y = top;
  return (
    <>
      <Img
        src={staticFile(src)}
        style={{
          position: "absolute",
          left: x,
          top: y,
          width: w,
          height: h,
          objectFit: "cover",
          objectPosition: position ?? "50% 50%",
          filter: "grayscale(1) contrast(1.08)",
        }}
      />
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <rect x={x} y={y} width={w} height={h} fill="none" stroke={lineAlpha(OPACITY.strong)} strokeWidth={STROKE.hair} />
        <CornerTicks x={x - 8} y={y - 8} w={w + 16} h={h + 16} size={18} width={STROKE.fine} />
      </svg>
    </>
  );
};
