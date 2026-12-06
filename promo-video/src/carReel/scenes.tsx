import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { CENTER, COLOR, FONT_FAMILY, OPACITY, STROKE, TYPE, VIDEO, lineAlpha } from "../theme";
import { EASE, clamp01, lerp, ramp } from "../lib/ease";
import { kebab } from "../lib/archive";
import { DISPLAY_FONT_FAMILY, measureDisplayText, useChakraPetch } from "../lib/fonts";
import { CommitNode } from "../components/CommitNode";
import { YearCounter } from "../components/YearCounter";
import { CornerTicks, DimensionLine, DrawLine, RegMark, SvgText } from "../components/Primitives";
import { JLMark, type JLMarkTiming } from "../scenes/signature/JLMark";
import { PEN_FADE, PEN_FRACTIONS } from "../scenes/signature/layout";
import { BEAT, CORE, COUNT_FROM_YEAR, SCENE } from "./timing";
import { DrawingStage, Overlay, cameraAt } from "./stage";
import type { CarReelData } from "./schema";

/** Cascadia Mono advance (see theme.ts) — for centring monospace runs. */
const MONO_ADVANCE = 0.5859;

/* ------------------------------------------------------------------------------------------ */
/* 2 · Year (abs 50–155): the odometer rolls up to the car's year over a year scale; make and   */
/* country land underneath.                                                                       */
/* ------------------------------------------------------------------------------------------ */
const SCALE = { from: 1880, to: 2030, left: 140, right: 940, y: 1150 } as const;
const yearX = (year: number) => lerp(SCALE.left, SCALE.right, (year - SCALE.from) / (SCALE.to - SCALE.from));

export const YearScene: React.FC<{ data: CarReelData; rail?: boolean }> = ({ data, rail = false }) => {
  const abs = useCurrentFrame() + SCENE.year.from;
  const fonts = useChakraPetch();
  const yearAt = (f: number) => lerp(COUNT_FROM_YEAR, data.year, ramp(f, BEAT.count[0], BEAT.count[1], EASE.out));
  const value = yearAt(abs);
  const rate = Math.abs(yearAt(abs + 0.5) - yearAt(abs - 0.5));
  const appear = ramp(abs, BEAT.yearIn[0], BEAT.yearIn[1], EASE.out);
  const landed = ramp(abs, BEAT.count[1], BEAT.count[1] + 6, EASE.out);
  const origin = ramp(abs, BEAT.origin[0], BEAT.origin[1], EASE.linear);
  const ticks = useMemo(() => {
    const parts: string[] = [];
    for (let y = SCALE.from; y <= SCALE.to; y += 10) {
      parts.push(`M${yearX(y)} ${SCALE.y}v${y % 50 === 0 ? 22 : 11}`);
    }
    return parts.join("");
  }, []);
  if (!fonts || appear <= 0) {
    return null;
  }
  const mx = yearX(value);
  return (
    <AbsoluteFill>
      <Overlay>
        <SvgText x={CENTER.x} y={600} size={TYPE.small} anchor="middle" color={COLOR.line} opacity={appear}>
          Model year
        </SvgText>
        <DrawLine x1={SCALE.left} y1={SCALE.y} x2={SCALE.right} y2={SCALE.y} progress={appear} stroke={COLOR.line} opacity={OPACITY.strong} width={STROKE.fine} />
        {/* Cover mode: the scale's baseline runs on, dashed, to both canvas edges — identical on every cover, so it
            reads as one line across the Instagram grid (each tile's neighbours are the next / previous post). */}
        {rail ? (
          <g stroke={COLOR.line} strokeOpacity={OPACITY.soft * appear} strokeWidth={STROKE.fine} strokeDasharray="10 7" fill="none">
            <path d={`M${SCALE.left} ${SCALE.y}H0`} />
            <path d={`M${SCALE.right} ${SCALE.y}H${VIDEO.width}`} />
          </g>
        ) : null}
        <path d={ticks} stroke={COLOR.line} strokeOpacity={OPACITY.soft * appear} strokeWidth={STROKE.hair} fill="none" />
        {[1900, 1950, 2000].map((y) => (
          <SvgText key={y} x={yearX(y)} y={SCALE.y + 52} size={TYPE.micro} anchor="middle" opacity={appear}>
            {String(y)}
          </SvgText>
        ))}
        {/* Earlier commits in the archive: small git-style nodes (ring + dot, r 8) on the scale; the dot pops once the marker passes. */}
        {data.earlier.map((c) => {
          const passed = ramp(value, c.year, c.year + 3, EASE.out);
          return (
            <g key={c.slug} opacity={appear}>
              <circle cx={yearX(c.year)} cy={SCALE.y} r={8} fill={COLOR.paper} stroke={COLOR.line} strokeOpacity={OPACITY.strong} strokeWidth={STROKE.fine} />
              {passed > 0 ? <circle cx={yearX(c.year)} cy={SCALE.y} r={3.5 * passed} fill={COLOR.line} fillOpacity={OPACITY.strong} /> : null}
            </g>
          );
        })}
        <path d={`M${mx} ${SCALE.y - 4}l-10 -18h20z`} fill={COLOR.ink} opacity={appear} />
        {origin > 0 ? (
          <SvgText x={CENTER.x} y={SCALE.y + 150} size={TYPE.label} anchor="middle" color={COLOR.ink} weight={600} typeOn={origin}>
            {[data.make, data.country].filter(Boolean).join(" · ")}
          </SvgText>
        ) : null}
        <DrawLine x1={mx} y1={SCALE.y - 26} x2={mx} y2={SCALE.y - 26 - 90 * landed} stroke={COLOR.ink} opacity={0.9} width={STROKE.hair} dash="4 6" />
      </Overlay>
      <div style={{ position: "absolute", left: 0, width: VIDEO.width, top: 620, display: "flex", justifyContent: "center", opacity: appear }}>
        <YearCounter value={value} rate={rate} size={TYPE.display} weight={600} style={{ fontFamily: DISPLAY_FONT_FAMILY, letterSpacing: "0.01em" }} />
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------------------------------ */
/* 3 · Elevation (abs 144–395): the side view draws on (camera pulling out from the front wheel), */
/* dimensions from specifications.dimensions, then the commit card underneath: node, name,      */
/* the year (smaller) with the designation, and the hash (the full commit was the intro).         */
/* ------------------------------------------------------------------------------------------ */
const CARD = { nodeY: 1112, nodeR: 18, titleBaseline: 1196, titleSize: 60, titleMax: 860, metaBaseline: 1256, metaSize: 26, subBaseline: 1304 } as const;

export const ElevationScene: React.FC<{ data: CarReelData }> = ({ data }) => {
  const abs = useCurrentFrame() + SCENE.elevation.from;
  const fonts = useChakraPetch();
  const title = `${data.make} ${data.model}`;
  const titleSize = useMemo(() => {
    if (!fonts) {
      return CARD.titleSize;
    }
    const w = measureDisplayText(title, CARD.titleSize, 500);
    return Math.min(CARD.titleSize, Math.floor((CARD.titleSize * CARD.titleMax) / w));
  }, [fonts, title]);
  if (!fonts) {
    return null;
  }

  const cam = cameraAt(abs, data);
  const { side } = data;
  const [, vy, , vh] = side.viewBox;
  const groundY = cam.toScreen([0, side.ground])[1];
  const topY = cam.toScreen([0, vy + vh * 0.02])[1];
  const [lx] = cam.toScreen(side.left);
  const [rx] = cam.toScreen(side.right);
  const marks = ramp(abs, BEAT.zoomOut[1] + data.axleHoldFrames - 6, BEAT.zoomOut[1] + data.axleHoldFrames + 8, EASE.out);
  const fig = ramp(abs, BEAT.zoomOut[1] + data.axleHoldFrames - 10, BEAT.zoomOut[1] + data.axleHoldFrames + 4, EASE.linear);
  const wheels = [side.front, side.rear].filter((w): w is NonNullable<typeof w> => w !== null);

  const [c0, c1] = BEAT.card;
  const ring = ramp(abs, c0, c0 + 6, EASE.out);
  const dot = ramp(abs, c0 + 4, c0 + 8, EASE.out);
  const titleIn = ramp(abs, c0 + 4, c1 - 4, EASE.linear);
  const metaIn = ramp(abs, c0 + 10, c1, EASE.linear);
  const visibleTitle = title.slice(0, Math.round(title.length * clamp01(titleIn)));
  const hashW = data.hash.length * MONO_ADVANCE * CARD.metaSize + 18;
  const metaLeft = CENTER.x - hashW / 2;
  const sub = [String(data.year), data.designation].filter(Boolean).join(" · ");
  const lengthOffset = -44;

  return (
    <AbsoluteFill>
      <DrawingStage data={data} abs={abs} />
      <Overlay>
        {fig > 0 ? (
          <SvgText x={CORE.left} y={topY + lengthOffset - (data.length ? 52 : 12)} size={TYPE.small} color={COLOR.ink} weight={600} typeOn={fig}>
            Fig. 01 — Side elevation
          </SvgText>
        ) : null}
        {wheels.map((w, i) => {
          const [x, y] = cam.toScreen([w.cx, w.cy]);
          return <RegMark key={i} x={x} y={y} r={12} progress={marks} stroke={COLOR.ink} />;
        })}
        {data.length ? (
          <DimensionLine
            x1={lx}
            y1={topY}
            x2={rx}
            y2={topY}
            offset={lengthOffset}
            label={`Length ${data.length}`}
            labelSize={TYPE.small}
            progress={ramp(abs, BEAT.dimLength[0], BEAT.dimLength[1], EASE.out)}
          />
        ) : null}
        {data.wheelbase && side.front && side.rear ? (
          <DimensionLine
            x1={cam.toScreen([side.front.cx, 0])[0]}
            y1={groundY}
            x2={cam.toScreen([side.rear.cx, 0])[0]}
            y2={groundY}
            offset={52}
            label={`Wheelbase ${data.wheelbase}`}
            labelSize={TYPE.small}
            progress={ramp(abs, BEAT.dimWheelbase[0], BEAT.dimWheelbase[1], EASE.out)}
          />
        ) : null}

        {/* Commit card under the drawing. */}
        <CommitNode x={CENTER.x} y={CARD.nodeY} r={CARD.nodeR} ring={ring} dot={dot} />
        {visibleTitle ? (
          <text x={CENTER.x} y={CARD.titleBaseline} fill={COLOR.ink} fontFamily={DISPLAY_FONT_FAMILY} fontSize={titleSize} fontWeight={500} textAnchor="middle">
            {visibleTitle}
          </text>
        ) : null}
        {metaIn > 0 ? (
          <g opacity={metaIn}>
            <rect x={metaLeft} y={CARD.metaBaseline - CARD.metaSize * 0.95} width={hashW} height={CARD.metaSize * 1.32} fill={lineAlpha(OPACITY.faint)} />
            <text x={metaLeft + hashW / 2} y={CARD.metaBaseline} fill={COLOR.ink} fontFamily={FONT_FAMILY} fontSize={CARD.metaSize} fontWeight={600} textAnchor="middle">
              {data.hash}
            </text>
            <SvgText x={CENTER.x} y={CARD.subBaseline} size={TYPE.small} anchor="middle" color={COLOR.line}>
              {sub}
            </SvgText>
          </g>
        ) : null}
      </Overlay>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------------------------------ */
/* 4 · Signature (abs 384–539): the JL mark signs itself at the centre (as in the brand reel),   */
/* framed by a thin crosshair, holds, then un-signs as an exact reverse of the signing and      */
/* leaves the empty sheet that frame 0 starts from.                                              */
/* ------------------------------------------------------------------------------------------ */
const S0 = BEAT.signStart;
const PEN_END = S0 + 14;
const JL_TIMING: JLMarkTiming = {
  pens: PEN_FRACTIONS.map(([a, b]) => [lerp(S0, PEN_END, a), lerp(S0, PEN_END, b)]),
  penFade: PEN_FADE,
  hatchSweep: [PEN_END - 1, PEN_END + 1],
  hatchDraw: 0.8,
  hatchFill: [PEN_END + 1, BEAT.signDone],
  outlineSettle: [BEAT.signDone - 0.5, BEAT.signDone],
};

/** Signing clock: runs forward, holds at the finished mark, then runs backwards (reverse video). */
export const signClock = (abs: number) => {
  if (abs <= BEAT.signDone) return abs;
  if (abs <= BEAT.unsignStart) return BEAT.signDone;
  return BEAT.signDone - (abs - BEAT.unsignStart);
};

const CROSS_GAP = 48;
/** JL mark width: 420 px, about a third smaller than the brand reel's 640 px end card. */
const MARK_W = 420;
const MARK_SCALE = MARK_W / 389;
const MARK_H = 161 * MARK_SCALE;
const MARK_BOX = { x: CENTER.x - MARK_W / 2, y: CENTER.y - MARK_H / 2, w: MARK_W, h: MARK_H } as const;

export const SignatureScene: React.FC = () => {
  const abs = useCurrentFrame() + SCENE.signature.from;
  const f = signClock(abs);
  const cross = ramp(f, S0 + 2, BEAT.signDone, EASE.out);
  const ticks = ramp(f, PEN_END - 1, PEN_END + 2, EASE.out);
  const box = MARK_BOX;
  const { width: W, height: H } = VIDEO;
  const y = CENTER.y;
  const x = CENTER.x;
  const left = box.x - CROSS_GAP;
  const right = box.x + box.w + CROSS_GAP;
  const top = box.y - CROSS_GAP;
  const bottom = box.y + box.h + CROSS_GAP;
  const arm = { stroke: COLOR.line, opacity: OPACITY.strong, width: STROKE.fine } as const;
  return (
    <Overlay>
      <DrawLine x1={left} y1={y} x2={0} y2={y} progress={cross} {...arm} />
      <DrawLine x1={right} y1={y} x2={W} y2={y} progress={cross} {...arm} />
      <DrawLine x1={x} y1={top} x2={x} y2={0} progress={cross} {...arm} />
      <DrawLine x1={x} y1={bottom} x2={x} y2={H} progress={cross} {...arm} />
      <CornerTicks x={box.x - 24} y={box.y - 24} w={box.w + 48} h={box.h + 48} size={18} progress={ticks} width={STROKE.fine} />
      <JLMark frame={f} timing={JL_TIMING} placement={{ x: box.x, y: box.y, scale: MARK_SCALE }} clipId="car-reel-jl" />
    </Overlay>
  );
};

/* ------------------------------------------------------------------------------------------ */
/* 1 · Intro (abs 0–61): the archive "checks out" the car. From the empty sheet a dashed commit */
/* rail runs edge to edge (the covers' rail), a node pops on it, and a terminal types           */
/* git checkout <hash>; git answers with the commit, cursor blinking.                           */
/* ------------------------------------------------------------------------------------------ */
const TERM = { x: 120, commandY: 900, answerY: 1046, size: 34, answerSize: 26, leading: 1.45 } as const;

/** Word-wraps terminal text to the safe width (same margin both sides): long commit subjects break onto 2–3 lines. */
const wrapTerminal = (text: string, size: number): string[] => {
  const max = Math.floor((VIDEO.width - 2 * TERM.x) / (MONO_ADVANCE * size));
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  return line ? [...lines, line] : lines;
};

/** The first `typed` characters spread over wrapped lines (the break counts as the space it replaced). */
const typedLines = (lines: string[], typed: number): string[] => {
  let left = typed;
  const out: string[] = [];
  for (const l of lines) {
    if (left <= 0) break;
    out.push(l.slice(0, left));
    left -= l.length + 1;
  }
  return out;
};

export const IntroScene: React.FC<{ data: CarReelData }> = ({ data }) => {
  const abs = useCurrentFrame() + SCENE.intro.from;
  const rail = ramp(abs, BEAT.railIn[0], BEAT.railIn[1], EASE.out);
  const node = ramp(abs, BEAT.nodeIn[0], BEAT.nodeIn[1], EASE.out);
  const command = `$ git checkout ${data.hash}`;
  const head = `HEAD is now at ${data.hash}`;
  const subject = `feat(${kebab(data.make)}): add ${data.model}`;
  const answer = `${head} ${subject}`;
  const commandLines = wrapTerminal(command, TERM.size);
  // Too long for one line: break where git would read it — the HEAD line, then the commit subject (wrapped if needed).
  const answerLines = wrapTerminal(answer, TERM.answerSize).length > 1 ? [head, ...wrapTerminal(subject, TERM.answerSize)] : [answer];
  const cTyped = Math.round(command.length * ramp(abs, BEAT.command[0], BEAT.command[1], EASE.linear));
  const aTyped = Math.round(answer.length * ramp(abs, BEAT.answer[0], BEAT.answer[1], EASE.linear));
  const cShown = typedLines(commandLines, cTyped);
  const aShown = typedLines(answerLines, aTyped);
  // A wrapped command pushes its first line up so its last line keeps its place above the rail.
  const commandTop = TERM.commandY - (commandLines.length - 1) * TERM.size * TERM.leading;
  const answering = abs >= BEAT.answer[0];
  // Cursor: rides the line being typed, blinks (6 on / 6 off) while idle.
  const typing = (abs >= BEAT.command[0] && abs < BEAT.command[1]) || (abs >= BEAT.answer[0] && abs < BEAT.answer[1]);
  const cursorOn = abs >= BEAT.command[0] && (typing || Math.floor(abs / 6) % 2 === 0);
  const shown = answering ? aShown : cShown;
  const curLine = shown[shown.length - 1] ?? "";
  const curSize = answering ? TERM.answerSize : TERM.size;
  const curY = (answering ? TERM.answerY : commandTop) + Math.max(0, shown.length - 1) * curSize * TERM.leading;
  const curX = TERM.x + curLine.length * MONO_ADVANCE * curSize + 4;
  return (
    <Overlay>
      {rail > 0 ? (
        <line
          x1={CENTER.x - CENTER.x * rail}
          y1={CENTER.y}
          x2={CENTER.x + CENTER.x * rail}
          y2={CENTER.y}
          stroke={COLOR.line}
          strokeOpacity={OPACITY.strong}
          strokeWidth={STROKE.line}
          strokeDasharray="10 7"
        />
      ) : null}
      <CommitNode x={CENTER.x} y={CENTER.y} r={22} ring={node} dot={ramp(abs, BEAT.nodeIn[1] - 2, BEAT.nodeIn[1] + 3, EASE.out)} />
      {cShown.map((l, i) => (
        <text key={`c${i}`} x={TERM.x} y={commandTop + i * TERM.size * TERM.leading} fill={COLOR.ink} fontFamily={FONT_FAMILY} fontSize={TERM.size} fontWeight={600}>
          {l}
        </text>
      ))}
      {aShown.map((l, i) => (
        <text key={`a${i}`} x={TERM.x} y={TERM.answerY + i * TERM.answerSize * TERM.leading} fill={COLOR.line} fontFamily={FONT_FAMILY} fontSize={TERM.answerSize}>
          {l}
        </text>
      ))}
      {cursorOn ? <rect x={curX} y={curY - curSize * 0.82} width={curSize * 0.55} height={curSize} fill={COLOR.ink} /> : null}
    </Overlay>
  );
};
