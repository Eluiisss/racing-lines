import React from "react";
import { interpolate } from "remotion";
import { ARCHIVE, commitHash, commitMessage } from "../../lib/archive";
import { COMMIT_TREE } from "../../timeline";
import { COLOR, OPACITY, STROKE } from "../../theme";
import { EASE, clamp01, ramp } from "../../lib/ease";
import { Arrowhead, DrawLine, SvgText } from "../../components/Primitives";
import { CommitNode } from "../../components/CommitNode";
import { CAP, CARD_CONTENT_LEFT, CARD_CONTENT_RIGHT, GRID, ROW, TYPE_ROW, fadeByY, onBeat, textWidth } from "./layout";

const N = COMMIT_TREE.nodeFrames;

/** Rail dimension line (year gap): x, and its clearance from each node centre. */
const DIM_X = 232;
const DIM_INSET = 40;
/** Projection lines (card top/bottom) flash across the sheet on the pop. */
const PROJ_FROM = 286;
const PROJ_TO = 1036;

/**
 * Depth by age (0 = HEAD, 1 = previous, 2 = two back). Every resting value stays inside the
 * palette: ink elements hand over from #2C2C2C to #666 (0.8 one back, 0.5 two back) instead of
 * fading #2C2C2C to an off-palette grey; #666 linework thins out but never rests below the 0.3
 * floor. Only the scroll-out fade under the header (fadeByY) and the hand-over crossfades pass
 * through lower values.
 */
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const lineK = (age: number) => interpolate(age, [0, 1, 2], [1, 0.9, 0.38], CLAMP);
/** Resting opacity of #666 linework drawn at `base` (0.3–0.8) for depth factor k. */
const lineOp = (base: number, k: number) => Math.max(OPACITY.faint, base * k);
/** #666 text recedes 1 → 0.8 → 0.5. */
const textK = (age: number) => interpolate(age, [0, 1, 2], [1, 0.8, 0.5], CLAMP);
/** Ink → #666 hand-over (0 = HEAD in #2C2C2C, 1 = receded in #666). */
const recedeK = (age: number) => clamp01(age);
/** #666 opacity a receded ink element rests at. */
const recededOp = (age: number) => interpolate(age, [1, 2], [0.8, 0.5], CLAMP);

/** Renders `children` in ink, in receded #666, or crossfades the two (palette colours only). */
const Recede: React.FC<{ age: number; children: (color: string, opacity: number) => React.ReactNode }> = ({ age, children }) => {
  const k = recedeK(age);
  if (k <= 0) {
    return <>{children(COLOR.ink, 1)}</>;
  }
  const receded = children(COLOR.line, recededOp(age));
  if (k >= 1) {
    return <>{receded}</>;
  }
  return (
    <>
      <g opacity={1 - k}>{children(COLOR.ink, 1)}</g>
      <g opacity={k}>{receded}</g>
    </>
  );
};

/** Path drawn on by stroke-dasharray (`length` must be the path's true length). */
const DrawPath: React.FC<{
  d: string;
  length: number;
  progress: number;
  stroke?: string;
  opacity?: number;
  width?: number;
}> = ({ d, length, progress, stroke = COLOR.line, opacity = OPACITY.soft, width = STROKE.hair }) => {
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
      strokeLinejoin="miter"
    />
  );
};

/** Commit message x (both lines): after the hash badge. */
const MSG_X = (hashW: number) => CARD_CONTENT_LEFT + hashW + 12;

const CHIP_PAD = 12;
const CHIP_ICON = 16;
const CHIP_GAP = 8;
export const chipWidth = (text: string) => CHIP_PAD + CHIP_ICON + CHIP_GAP + textWidth(text, TYPE_ROW.chip, 0.1) + CHIP_PAD - 2;

/** The site's `.card__badge`: ink chip, paper text, with the X-ray lens / three-view glyph. */
const Chip: React.FC<{ x: number; y: number; text: string; icon: "xray" | "views"; fill?: string }> = ({ x, y, text, icon, fill = COLOR.ink }) => {
  const h = ROW.chipHeight;
  const cy = y + h / 2;
  const ix = x + CHIP_PAD;
  return (
    <g>
      <rect x={x} y={y} width={chipWidth(text)} height={h} fill={fill} />
      {icon === "xray" ? (
        <g stroke={COLOR.paper} fill="none">
          <circle cx={ix + 8} cy={cy} r={7} strokeWidth={STROKE.fine} />
          <path d={`M${ix + 8} ${cy - 3.5}v7M${ix + 4.5} ${cy}h7`} strokeWidth={1.25} />
        </g>
      ) : (
        <g fill={COLOR.paper}>
          <rect x={ix} y={cy - 7} width={16} height={6} />
          <rect x={ix} y={cy + 1} width={7} height={6} />
          <rect x={ix + 9} y={cy + 1} width={7} height={6} />
        </g>
      )}
      <SvgText x={ix + CHIP_ICON + CHIP_GAP} y={cy + (TYPE_ROW.chip * CAP) / 2} size={TYPE_ROW.chip} color={COLOR.paper} weight={600} tracking="0.1em">
        {text}
      </SvgText>
    </g>
  );
};

/* ------------------------------------------------------------------------------------------ */

export type CommitRowProps = {
  index: number;
  /** Scene-local frame. */
  frame: number;
  /** Screen y of the node centre. */
  y: number;
};

/**
 * One commit, as on the site's timeline: rail (year + node) and card (hash badge, conventional
 * commit message, make · country, badges, MODEL, designation, tag), with the site's two-corner
 * registration ticks. Pops on COMMIT_TREE.nodeFrames[index]; recedes as newer commits land.
 */
export const CommitRow: React.FC<CommitRowProps> = ({ index, frame: f, y }) => {
  const car = ARCHIVE[index];
  const n = N[index];
  if (f < n - 3) {
    return null;
  }
  const x = GRID.trunkX;
  const r = ROW.nodeR;

  // Age = commits that landed after this one (fractional while each newer one pops).
  const age = N.slice(index + 1).reduce((acc, later) => acc + onBeat(f, later, later + 5), 0);
  const line = lineK(age);
  const textOp = textK(age);

  // Node: ring sweeps in over the 3 frames before the pop; the dot pops ON the beat and settles
  // to the site's resting 0.45 once a newer commit is HEAD.
  const ring = ramp(f, n - 3, n, EASE.out);
  const dotIn = onBeat(f, n, n + 3);
  const dot = dotIn * (1 - 0.55 * Math.min(1, age));
  const ripple = onBeat(f, n, n + 10);

  // Reveals (frames after the pop).
  const pYear = onBeat(f, n, n + 3);
  const pConn = onBeat(f, n, n + 3);
  const pProj = onBeat(f, n, n + 4);
  const projFade = 1 - ramp(f, n + 5, n + 12, EASE.linear);
  const pFrame = ramp(f, n + 1, n + 9, EASE.out);
  const pTicks = ramp(f, n + 7, n + 10, EASE.out);
  const pTitle = ramp(f, n + 1, n + 6, EASE.linear);
  const pLabel = ramp(f, n + 2, n + 6, EASE.linear);
  const pSep = ramp(f, n + 3, n + 9, EASE.out);
  const pHash = ramp(f, n + 2, n + 5, EASE.linear);
  const pMsg1 = ramp(f, n + 3, n + 7, EASE.linear);
  const pMsg2 = ramp(f, n + 5, n + 9, EASE.linear);
  const pDesc = ramp(f, n + 4, n + 8, EASE.linear);
  const pTag = ramp(f, n + 6, n + 9, EASE.linear);
  const pChips = ramp(f, n + 5, n + 9, EASE.out);

  // Card geometry: the frame draws from the connector both ways round and meets on the right edge.
  const L = GRID.cardLeft;
  const R = GRID.right;
  const W = R - L;
  const top = y + ROW.cardTop;
  const bottom = y + ROW.cardBottom;
  const meet = y + ROW.cardTop + ROW.cardBottom;
  const half = W + ROW.cardBottom - ROW.cardTop;
  const up = `M${L} ${y}V${top}H${R}V${meet}`;
  const down = `M${L} ${y}V${bottom}H${R}V${meet}`;
  const tick = 18;

  // Short per-line fade right under the header edge (the tree is also hard-clipped there).
  const fNode = fadeByY(y - r);
  const fMeta = fadeByY(y + ROW.hashTop);
  const fMeta2 = fadeByY(y + ROW.meta2Baseline - TYPE_ROW.meta * CAP);
  const fLabel = fadeByY(y + ROW.labelBaseline - TYPE_ROW.label * CAP);
  const fTitle = fadeByY(y + ROW.titleBaseline - TYPE_ROW.title * CAP);
  const fDesc = fadeByY(y + ROW.descBaseline - TYPE_ROW.desc * CAP);

  const hash = commitHash(car.slug);
  // Conventional commit wrapped after the type/scope: `feat(make):` / `add Model`.
  const message = commitMessage(car);
  const split = message.indexOf(": ");
  const msgHead = split >= 0 ? message.slice(0, split + 1) : message;
  const msgBody = split >= 0 ? message.slice(split + 2) : "";
  const hashW = textWidth(hash, TYPE_ROW.meta, 0) + 14;
  const label = `${car.make} · ${car.countryCode}`;
  const labelW = textWidth(label, TYPE_ROW.label, 0.08);
  const chips: { text: string; icon: "xray" | "views" }[] = [];
  if (car.xray) chips.push({ text: "X-ray", icon: "xray" });
  if (car.views > 1) chips.push({ text: `${car.views} views`, icon: "views" });
  const chipY = y + ROW.labelBaseline - (TYPE_ROW.label * CAP) / 2 - ROW.chipHeight / 2;
  const chipX = CARD_CONTENT_LEFT + labelW + 16;
  const chipXs = chips.map((_, i) => chips.slice(0, i).reduce((acc, c) => acc + chipWidth(c.text) + 8, chipX));
  const chipEnd = chips.reduce((acc, c) => acc + chipWidth(c.text) + 8, chipX) - 8;
  const yearW = textWidth(String(car.year), TYPE_ROW.year, 0);
  const yearSlide = (1 - pYear) * (yearW + 18);
  const clipYear = `ct-year-${index}`;
  const clipChips = `ct-chips-${index}`;

  // Year gap to the previous commit, dimensioned on the rail (derived from ARCHIVE years).
  const prev = index > 0 ? ARCHIVE[index - 1] : undefined;
  const yPrev = y - ROW.pitch;
  const dimTop = yPrev + DIM_INSET;
  const dimBottom = y - DIM_INSET;
  const dimMid = (yPrev + y) / 2;
  const pDim = onBeat(f, n + 1, n + 7);
  const pDimLabel = ramp(f, n + 3, n + 7, EASE.linear);
  const fDim = fadeByY(dimMid - 12);

  return (
    <g>
      <defs>
        <clipPath id={clipYear}>
          <rect x={GRID.left - 24} y={y - 60} width={GRID.trunkX - r - 2 - (GRID.left - 24)} height={110} />
        </clipPath>
        <clipPath id={clipChips}>
          <rect x={chipX - 2} y={chipY - 2} width={Math.max(0, (chipEnd - chipX + 4) * pChips)} height={ROW.chipHeight + 4} />
        </clipPath>
      </defs>

      {/* Projection lines: the row's top and bottom edges flash across the sheet on the pop. */}
      {pProj > 0 && projFade > 0 ? (
        <g opacity={projFade}>
          <DrawLine x1={PROJ_FROM} y1={top} x2={PROJ_TO} y2={top} progress={pProj} stroke={COLOR.line} opacity={OPACITY.soft} width={STROKE.hair} />
          <DrawLine x1={PROJ_FROM} y1={bottom} x2={PROJ_TO} y2={bottom} progress={pProj} stroke={COLOR.line} opacity={OPACITY.soft} width={STROKE.hair} />
        </g>
      ) : null}

      {/* Card frame + the site's two registration corners. */}
      <DrawPath d={up} length={half} progress={pFrame} opacity={lineOp(OPACITY.soft, line)} />
      <DrawPath d={down} length={half} progress={pFrame} opacity={lineOp(OPACITY.soft, line)} />
      {pTicks > 0 ? (
        <Recede age={age}>
          {(c, o) => (
            <path
              d={`M${L} ${top + tick * pTicks}V${top}H${L + tick * pTicks}M${R - tick * pTicks} ${bottom}H${R}V${bottom - tick * pTicks}`}
              fill="none"
              stroke={c}
              strokeOpacity={o}
              strokeWidth={STROKE.line}
              strokeLinecap="square"
            />
          )}
        </Recede>
      ) : null}

      {/* Dashed node → card connector. */}
      {pConn > 0 ? (
        <line
          x1={x + r + 4}
          y1={y}
          x2={x + r + 4 + (L - x - r - 4) * pConn}
          y2={y}
          stroke={COLOR.line}
          strokeOpacity={lineOp(OPACITY.soft, line)}
          strokeWidth={STROKE.fine}
          strokeDasharray="5 4"
          opacity={fNode}
        />
      ) : null}

      {/* Meta: hash badge + conventional-commit message, two lines (phone-legible on HEAD). */}
      <g opacity={fMeta}>
        <DrawPath
          d={`M${CARD_CONTENT_LEFT} ${y + ROW.hashTop}h${hashW}v${ROW.hashHeight}h${-hashW}Z`}
          length={2 * (hashW + ROW.hashHeight)}
          progress={pHash}
          opacity={lineOp(OPACITY.soft, line)}
        />
        <Recede age={age}>
          {(c, o) => (
            <>
              <SvgText
                x={CARD_CONTENT_LEFT + 7}
                y={y + ROW.metaBaseline}
                size={TYPE_ROW.meta}
                color={c}
                weight={600}
                upper={false}
                tracking="0em"
                typeOn={pHash}
                opacity={o}
              >
                {hash}
              </SvgText>
              <SvgText
                x={MSG_X(hashW)}
                y={y + ROW.metaBaseline}
                size={TYPE_ROW.meta}
                color={c}
                weight={500}
                upper={false}
                tracking="-0.02em"
                typeOn={pMsg1}
                opacity={o}
              >
                {msgHead}
              </SvgText>
            </>
          )}
        </Recede>
      </g>
      {msgBody ? (
        <g opacity={fMeta2}>
          <Recede age={age}>
            {(c, o) => (
              <SvgText
                x={MSG_X(hashW)}
                y={y + ROW.meta2Baseline}
                size={TYPE_ROW.meta}
                color={c}
                weight={500}
                upper={false}
                tracking="-0.02em"
                typeOn={pMsg2}
                opacity={o}
              >
                {msgBody}
              </SvgText>
            )}
          </Recede>
        </g>
      ) : null}
      <g opacity={fadeByY(y + ROW.separatorY)}>
        <DrawPath
          d={`M${CARD_CONTENT_LEFT} ${y + ROW.separatorY}H${CARD_CONTENT_RIGHT}`}
          length={CARD_CONTENT_RIGHT - CARD_CONTENT_LEFT}
          progress={pSep}
          opacity={OPACITY.faint}
        />
      </g>

      {/* make · country code, then the badges. */}
      <g opacity={fLabel}>
        <SvgText x={CARD_CONTENT_LEFT} y={y + ROW.labelBaseline} size={TYPE_ROW.label} color={COLOR.line} typeOn={pLabel} opacity={textOp}>
          {label}
        </SvgText>
        {pChips > 0 ? (
          <g clipPath={`url(#${clipChips})`}>
            <Recede age={age}>
              {(c, o) => (
                <g opacity={o}>
                  {chips.map((ch, i) => (
                    <Chip key={ch.text} x={chipXs[i]} y={chipY} text={ch.text} icon={ch.icon} fill={c} />
                  ))}
                </g>
              )}
            </Recede>
          </g>
        ) : null}
      </g>

      {/* Model name: the row's headline. */}
      <g opacity={fTitle}>
        <Recede age={age}>
          {(c, o) => (
            <SvgText
              x={CARD_CONTENT_LEFT}
              y={y + ROW.titleBaseline}
              size={TYPE_ROW.title}
              color={c}
              weight={600}
              tracking="-0.01em"
              typeOn={pTitle}
              opacity={o}
            >
              {car.model}
            </SvgText>
          )}
        </Recede>
      </g>

      {/* Designation + tag. */}
      <g opacity={fDesc * textOp}>
        <SvgText x={CARD_CONTENT_LEFT} y={y + ROW.descBaseline} size={TYPE_ROW.desc} color={COLOR.line} upper={false} tracking="0.02em" typeOn={pDesc}>
          {car.designation}
        </SvgText>
        <SvgText x={CARD_CONTENT_RIGHT} y={y + ROW.descBaseline} size={TYPE_ROW.tag} color={COLOR.line} anchor="end" typeOn={pTag}>
          {`Tag ${car.year}`}
        </SvgText>
      </g>

      {/* Rail: the year slides out of the node, right-aligned. */}
      <g clipPath={`url(#${clipYear})`} opacity={fTitle}>
        <g transform={`translate(${yearSlide} 0)`}>
          <Recede age={age}>
            {(c, o) => (
              <SvgText x={GRID.yearRight} y={y + ROW.titleBaseline} size={TYPE_ROW.year} color={c} weight={600} anchor="end" tracking="0em" opacity={o}>
                {String(car.year)}
              </SvgText>
            )}
          </Recede>
        </g>
      </g>

      {/* Rail: year-gap dimension between this commit and the previous one. */}
      {prev && pDim > 0 ? (
        <g opacity={fDim}>
          <DrawLine x1={DIM_X} y1={dimTop} x2={DIM_X} y2={dimBottom} progress={pDim} from="center" stroke={COLOR.line} opacity={lineOp(OPACITY.strong, line)} width={STROKE.hair} />
          {pDim >= 0.98 ? (
            <>
              <Arrowhead x={DIM_X} y={dimTop} angle={-90} size={11} color={COLOR.line} opacity={lineOp(OPACITY.strong, line)} />
              <Arrowhead x={DIM_X} y={dimBottom} angle={90} size={11} color={COLOR.line} opacity={lineOp(OPACITY.strong, line)} />
            </>
          ) : null}
          <SvgText
            x={DIM_X - 12}
            y={dimMid + (TYPE_ROW.dim * CAP) / 2}
            size={TYPE_ROW.dim}
            color={COLOR.line}
            anchor="end"
            typeOn={pDimLabel}
            opacity={textOp}
          >
            {`+${car.year - prev.year} yr`}
          </SvgText>
        </g>
      ) : null}

      {/* Node (stays ink: it sits on the trunk) + the pop ripple. */}
      {ripple > 0 && ripple < 1 ? (
        <circle
          cx={x}
          cy={y}
          r={r + 34 * ripple}
          fill="none"
          stroke={COLOR.line}
          strokeOpacity={OPACITY.strong * (1 - ripple)}
          strokeWidth={STROKE.fine}
          opacity={fNode}
        />
      ) : null}
      <g opacity={fNode}>
        <CommitNode x={x} y={y} r={r} ring={ring} dot={dot} xray={car.xray} />
      </g>
    </g>
  );
};
