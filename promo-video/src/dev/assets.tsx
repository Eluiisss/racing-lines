/**
 * Dev entry for the prepared drawings in assets/svg (built by `npm run assets`). Not part of the reel.
 *
 *   npx remotion still src/dev/assets.tsx AssetsCheck out/dev/assets-check.png --log=error
 *   npx remotion still src/dev/assets.tsx AssetsCheck out/dev/assets-mid.png --props='{"progress":0.35}' --log=error
 *   npx remotion render src/dev/assets.tsx AssetsCheck out/dev/assets-seq --sequence --frames=0-59 --image-format=png --props='{"drawOn":true}' --log=error
 *   npx remotion still src/dev/assets.tsx AssetZoom out/dev/zoom.png --props='{"file":"svg/cars/p207-side.svg","region":[60,330,480,340]}' --log=error
 *   npx remotion render src/dev/assets.tsx AssetsLandmarks out/dev/landmarks --sequence --image-format=png --log=error
 *     (framing landmarks from assets/svg/manifest.json drawn over every car: wheels, ground, extremes, engine block)
 *
 * Side-by-side with the ORIGINAL Figma exports (AssetsCompare, AssetZoom with "compare": true) needs
 * temporary copies in assets/_compare/ — use `node scripts/compare-originals.mjs`, which copies them,
 * renders and deletes the folder again (`--keep` leaves it for manual AssetZoom renders, `--clean`
 * removes it).
 */
import React from "react";
import {
  AbsoluteFill,
  Composition,
  Img,
  cancelRender,
  continueRender,
  delayRender,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { COLOR, FONT_FAMILY, OPACITY, TRACKING, TYPE, lineAlpha } from "../theme";
import { useDrawing, type Box, type PreparedDrawing } from "../lib/drawing";
import { InkDrawing } from "../components/InkDrawing";

/* ----------------------------------------------------------------------------------------- */
/* AssetsCheck: every prepared drawing + the logo on one 1080×1920 sheet                       */
/* ----------------------------------------------------------------------------------------- */

const CELL_W = 480;
const CHECK_ROWS: { files: string[]; h: number }[] = [
  { files: ["svg/cars/beetle-front.svg", "svg/cars/valkyrie-front.svg"], h: 330 },
  { files: ["svg/cars/beetle-side.svg", "svg/cars/ae86-side.svg"], h: 190 },
  { files: ["svg/cars/p207-side.svg", "svg/cars/fordgt-side.svg"], h: 190 },
  { files: ["svg/cars/valkyrie-side.svg", "svg/jl-logo.svg"], h: 190 },
  { files: ["svg/cars/fordgt-v6-cover.svg", "svg/cars/fordgt-v6-internals.svg"], h: 330 },
];

const labelStyle: React.CSSProperties = {
  fontFamily: FONT_FAMILY,
  fontSize: TYPE.micro,
  letterSpacing: TRACKING.label,
  textTransform: "uppercase",
  color: COLOR.line,
  whiteSpace: "nowrap",
  textAlign: "center",
  lineHeight: 1.4,
};

const baseName = (file: string) => file.replace(/^.*\//, "").replace(/\.svg$/, "");

/** The logo is the designer's black signature: its tier-3 ink is #000. */
const tierStyleFor = (file: string) => (baseName(file) === "jl-logo" ? { 3: { stroke: COLOR.black } } : undefined);

const CheckCell: React.FC<{ file: string; h: number; progress: number; massOpacity: number }> = ({
  file,
  h,
  progress,
  massOpacity,
}) => {
  const drawing = useDrawing(file);
  if (!drawing) {
    return null;
  }
  const [, , vw, vh] = drawing.viewBox;
  const width = Math.min(CELL_W, (h * vw) / vh);
  const height = (width * vh) / vw;
  return (
    <div style={{ width: CELL_W, display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      <div style={{ width: CELL_W, height: h, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {/* Faint frame = the prepared viewBox (content crop + 2 % margin). */}
        <div style={{ position: "relative", width, height, outline: `1px solid ${lineAlpha(OPACITY.faint)}` }}>
          <InkDrawing
            drawing={drawing}
            width={width}
            progress={progress}
            massOpacity={massOpacity}
            tierStyle={tierStyleFor(file)}
          />
        </div>
      </div>
      <div style={labelStyle}>
        {baseName(file)}
        <br />
        {drawing.ink.length} ink · {drawing.mass.length} mass · {Math.round(vw)}×{Math.round(vh)}
      </div>
    </div>
  );
};

type CheckProps = { progress?: number; massOpacity?: number; drawOn?: boolean };

/**
 * Default: everything fully drawn (progress 1, masses on). `progress` freezes another state;
 * `drawOn: true` animates progress 0→1 across the 60 frames (plotter-order check).
 */
const AssetsCheck: React.FC<CheckProps> = ({ progress = 1, massOpacity = 1, drawOn = false }) => {
  const frame = useCurrentFrame();
  const p = drawOn ? Math.min(1, frame / 59) : progress;
  return (
    <AbsoluteFill
      style={{ backgroundColor: COLOR.paper, padding: "70px 40px", display: "flex", flexDirection: "column", gap: 34 }}
    >
      <div
        style={{
          fontFamily: FONT_FAMILY,
          fontSize: TYPE.label,
          letterSpacing: TRACKING.label,
          textTransform: "uppercase",
          color: COLOR.ink,
        }}
      >
        Prepared drawings · progress {p.toFixed(2)}
      </div>
      {CHECK_ROWS.map((row) => (
        <div key={row.files.join()} style={{ display: "flex", justifyContent: "space-between" }}>
          {row.files.map((f) => (
            <CheckCell key={f} file={f} h={row.h} progress={p} massOpacity={massOpacity} />
          ))}
        </div>
      ))}
    </AbsoluteFill>
  );
};

/* ----------------------------------------------------------------------------------------- */
/* Originals (dev QA only — temporary copies made by scripts/compare-originals.mjs)            */
/* ----------------------------------------------------------------------------------------- */

/** Source canvas size per prepared file (every source viewBox is "0 0 w h"). */
const ORIGINAL_SIZE: Record<string, [number, number]> = {
  "jl-logo": [389, 161],
  "beetle-front": [1280, 908],
  "beetle-side": [1871, 715],
  "ae86-side": [1854, 576],
  "p207-side": [1850, 658],
  "fordgt-side": [1881, 449],
  "fordgt-v6-cover": [1920, 1080],
  "fordgt-v6-internals": [1920, 1080],
  "valkyrie-side": [1900, 370],
  "valkyrie-front": [1607, 529],
};

const COMPARE_FILES = [
  "svg/cars/beetle-front.svg",
  "svg/cars/beetle-side.svg",
  "svg/cars/ae86-side.svg",
  "svg/cars/p207-side.svg",
  "svg/cars/fordgt-side.svg",
  "svg/cars/fordgt-v6-cover.svg",
  "svg/cars/fordgt-v6-internals.svg",
  "svg/cars/valkyrie-side.svg",
  "svg/cars/valkyrie-front.svg",
  "svg/jl-logo.svg",
];

/**
 * The original Figma export, placed so its user units land exactly where the prepared drawing's
 * do: the prepared viewBox is a crop of the source's own coordinate space (never shifted).
 * `view` = the visible window in source units, `scale` = px per unit.
 */
const Original: React.FC<{ file: string; view: Box; scale: number; opacity?: number }> = ({
  file,
  view,
  scale,
  opacity = 1,
}) => {
  const name = baseName(file);
  const [ow, oh] = ORIGINAL_SIZE[name];
  return (
    <Img
      src={staticFile(`_compare/${name}.svg`)}
      style={{
        position: "absolute",
        left: -view[0] * scale,
        top: -view[1] * scale,
        width: ow * scale,
        height: oh * scale,
        opacity,
        maxWidth: "none",
      }}
    />
  );
};

const PaneLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ ...labelStyle, fontSize: TYPE.label, textAlign: "left", color: COLOR.ink }}>{children}</div>
);

const COMPARE_W = 2400;
const COMPARE_H = 2280;
const PANE_H = 680;

/** One drawing per frame: original (cropped to the prepared viewBox) · prepared · overlay. */
const ComparePanes: React.FC<{ file: string; drawing: PreparedDrawing }> = ({ file, drawing }) => {
  const [vx, vy, vw, vh] = drawing.viewBox;
  const width = Math.min(COMPARE_W - 80, (PANE_H * vw) / vh);
  const height = (width * vh) / vw;
  const s = width / vw;
  const pane = (label: string, body: React.ReactNode) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <PaneLabel>{label}</PaneLabel>
      <div style={{ height: PANE_H, display: "flex", alignItems: "center" }}>
        <div
          style={{
            position: "relative",
            width,
            height,
            overflow: "hidden",
            outline: `1px solid ${lineAlpha(OPACITY.faint)}`,
          }}
        >
          {body}
        </div>
      </div>
    </div>
  );
  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.paper, padding: "24px 40px", gap: 24 }}>
      {pane(`${baseName(file)} · original (${drawing.ink.length} ink paths prepared)`, <Original file={file} view={[vx, vy, vw, vh]} scale={s} />)}
      {pane(
        "prepared · progress 1 · masses on",
        <InkDrawing drawing={drawing} width={width} progress={1} massOpacity={1} tierStyle={tierStyleFor(file)} />,
      )}
      {pane(
        "overlay · original 35 % + prepared ink",
        <>
          <Original file={file} view={[vx, vy, vw, vh]} scale={s} opacity={0.35} />
          <div style={{ position: "absolute", left: 0, top: 0 }}>
            <InkDrawing
              drawing={drawing}
              width={width}
              progress={1}
              tierStyle={{
                1: { stroke: COLOR.ink, opacity: 1, width: 1 },
                2: { stroke: COLOR.ink, opacity: 1, width: 1 },
                3: { stroke: COLOR.ink, opacity: 1, width: 1.5 },
              }}
            />
          </div>
        </>,
      )}
    </AbsoluteFill>
  );
};

const CompareFrame: React.FC<{ file: string }> = ({ file }) => {
  const drawing = useDrawing(file);
  return drawing ? <ComparePanes file={file} drawing={drawing} /> : null;
};

const AssetsCompare: React.FC = () => {
  const frame = useCurrentFrame();
  const file = COMPARE_FILES[Math.min(frame, COMPARE_FILES.length - 1)];
  return <CompareFrame key={file} file={file} />;
};

/* ----------------------------------------------------------------------------------------- */
/* AssetsLandmarks: the framing landmarks from assets/svg/manifest.json drawn over each file   */
/* ----------------------------------------------------------------------------------------- */

type Side = { point: [number, number]; spans: [number, number][] };
type Wheel = {
  position: string;
  hub: [number, number];
  hubR: number;
  hubFrom: string;
  face: { cx: number; cy: number; r: number };
  faceRings: number[];
  tyre: { cx: number; cy: number; rx: number; ry: number };
  ground: number;
};
type ManifestEntry = {
  file: string;
  extremes?: { bbox: Box; left: Side; right: Side; top: Side; bottom: Side };
  wheels?: Wheel[];
  engineBlock?: Box;
};

const useManifest = (): ManifestEntry[] | null => {
  const [data, setData] = React.useState<ManifestEntry[] | null>(null);
  const [handle] = React.useState(() => delayRender("Loading svg/manifest.json"));
  React.useEffect(() => {
    fetch(staticFile("svg/manifest.json"))
      .then((r) => r.json())
      .then((json: ManifestEntry[]) => {
        setData(json);
        continueRender(handle);
      })
      .catch((err) => cancelRender(err));
  }, [handle]);
  return data;
};

const LANDMARK_FILES = COMPARE_FILES.filter((f) => !f.endsWith("jl-logo.svg"));

/** Landmark overlay in viewBox units; widths are given in screen px and converted with `u`. */
const LandmarkOverlay: React.FC<{ entry: ManifestEntry; u: number }> = ({ entry, u }) => {
  const ink = COLOR.ink;
  const x = entry.extremes;
  return (
    <g fill="none" stroke={ink} strokeWidth={2 * u}>
      {x ? (
        <>
          {/* Ink bbox */}
          <rect x={x.bbox[0]} y={x.bbox[1]} width={x.bbox[2]} height={x.bbox[3]} strokeDasharray={`${10 * u} ${8 * u}`} strokeWidth={1.5 * u} />
          {/* Left / right extremes: span bar + width dimension line at the span centres */}
          {[x.left, x.right].map((s, i) => (
            <g key={i}>
              {s.spans.map((sp, k) => (
                <line key={k} x1={s.point[0]} y1={sp[0]} x2={s.point[0]} y2={sp[1]} strokeWidth={6 * u} />
              ))}
              <circle cx={s.point[0]} cy={s.point[1]} r={7 * u} fill={ink} />
            </g>
          ))}
          <line x1={x.left.point[0]} y1={x.left.point[1]} x2={x.right.point[0]} y2={x.right.point[1]} strokeDasharray={`${4 * u} ${4 * u}`} />
        </>
      ) : null}
      {(entry.wheels ?? []).map((w) => (
        <g key={w.position}>
          <ellipse cx={w.tyre.cx} cy={w.tyre.cy} rx={w.tyre.rx} ry={w.tyre.ry} strokeDasharray={`${2 * u} ${6 * u}`} strokeWidth={3 * u} />
          <circle cx={w.face.cx} cy={w.face.cy} r={w.face.r} strokeDasharray={`${14 * u} ${8 * u}`} />
          <line x1={w.face.cx - w.face.r * 1.15} y1={w.face.cy} x2={w.face.cx + w.face.r * 1.15} y2={w.face.cy} strokeWidth={1.5 * u} />
          <line x1={w.face.cx} y1={w.face.cy - w.face.r * 1.15} x2={w.face.cx} y2={w.face.cy + w.face.r * 1.15} strokeWidth={1.5 * u} />
          <circle cx={w.hub[0]} cy={w.hub[1]} r={w.hubR} strokeWidth={3 * u} />
          <circle cx={w.hub[0]} cy={w.hub[1]} r={4 * u} fill={ink} />
          <line x1={w.tyre.cx - w.tyre.rx} y1={w.ground} x2={w.tyre.cx + w.tyre.rx} y2={w.ground} strokeWidth={3 * u} />
        </g>
      ))}
      {entry.engineBlock ? (
        <rect
          x={entry.engineBlock[0]}
          y={entry.engineBlock[1]}
          width={entry.engineBlock[2]}
          height={entry.engineBlock[3]}
          strokeWidth={3 * u}
          strokeDasharray={`${16 * u} ${8 * u}`}
        />
      ) : null}
    </g>
  );
};

const LandmarkFrame: React.FC<{ file: string; manifest: ManifestEntry[] }> = ({ file, manifest }) => {
  const drawing = useDrawing(file);
  const entry = manifest.find((e) => `svg/${e.file}` === file);
  if (!drawing || !entry) {
    return null;
  }
  const [vx, vy, vw, vh] = drawing.viewBox;
  const width = Math.min(COMPARE_W - 80, (COMPARE_H - 140 * 2) * (vw / vh));
  const u = vw / width;
  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.paper, padding: "40px", gap: 20 }}>
      <PaneLabel>{`${baseName(file)} · landmarks (manifest.json)`}</PaneLabel>
      <div style={{ position: "relative", width }}>
        <InkDrawing drawing={drawing} width={width} progress={1} massOpacity={0.35} tierStyle={{ 3: { stroke: COLOR.line, opacity: 0.8 } }} />
        <svg
          width={width}
          height={(width * vh) / vw}
          viewBox={`${vx} ${vy} ${vw} ${vh}`}
          style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
        >
          <LandmarkOverlay entry={entry} u={u} />
        </svg>
      </div>
    </AbsoluteFill>
  );
};

const AssetsLandmarks: React.FC = () => {
  const frame = useCurrentFrame();
  const manifest = useManifest();
  const file = LANDMARK_FILES[Math.min(frame, LANDMARK_FILES.length - 1)];
  return manifest ? <LandmarkFrame key={file} file={file} manifest={manifest} /> : null;
};

/* ----------------------------------------------------------------------------------------- */
/* AssetZoom: one region (viewBox units) of a prepared drawing, large                          */
/* ----------------------------------------------------------------------------------------- */

type ZoomProps = {
  file: string;
  region: Box;
  progress?: number;
  massOpacity?: number;
  /** Original on top, prepared below (needs assets/_compare/, see the header). */
  compare?: boolean;
};

const ZOOM_W = 2000;
const ZOOM_H = 1200;

const ZoomPane: React.FC<{
  drawing: PreparedDrawing;
  file: string;
  region: Box;
  w: number;
  h: number;
  progress: number;
  massOpacity: number;
  original: boolean;
}> = ({ drawing, file, region, w, h, progress, massOpacity, original }) => {
  const s = Math.min(w / region[2], h / region[3]);
  return (
    <div style={{ position: "relative", width: w, height: h, overflow: "hidden" }}>
      {original ? (
        <Original file={file} view={region} scale={s} />
      ) : (
        <div
          style={{
            position: "absolute",
            left: (drawing.viewBox[0] - region[0]) * s,
            top: (drawing.viewBox[1] - region[1]) * s,
          }}
        >
          {/* Stroke widths stay in screen pixels, so detail stays legible at any zoom. */}
          <InkDrawing
            drawing={drawing}
            width={drawing.viewBox[2] * s}
            progress={progress}
            massOpacity={massOpacity}
            tierStyle={tierStyleFor(file)}
          />
        </div>
      )}
    </div>
  );
};

const AssetZoom: React.FC<ZoomProps> = ({ file, region, progress = 1, massOpacity = 1, compare = false }) => {
  const drawing = useDrawing(file);
  if (!drawing) {
    return null;
  }
  // Compare: wide regions stack original over prepared, squarish ones sit side by side.
  const sideBySide = compare && region[2] / region[3] < 1.6;
  const w = sideBySide ? ZOOM_W / 2 - 4 : ZOOM_W;
  const h = compare && !sideBySide ? ZOOM_H / 2 - 4 : ZOOM_H;
  return (
    <AbsoluteFill style={{ backgroundColor: COLOR.paper, gap: 8, flexDirection: sideBySide ? "row" : "column" }}>
      {compare ? <ZoomPane {...{ drawing, file, region, progress, massOpacity }} w={w} h={h} original /> : null}
      <ZoomPane {...{ drawing, file, region, progress, massOpacity }} w={w} h={h} original={false} />
    </AbsoluteFill>
  );
};

const Root: React.FC = () => (
  <>
    <Composition
      id="AssetsCheck"
      component={AssetsCheck}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={60}
      defaultProps={{ progress: 1, massOpacity: 1, drawOn: false } as CheckProps}
    />
    <Composition
      id="AssetsCompare"
      component={AssetsCompare}
      width={COMPARE_W}
      height={COMPARE_H}
      fps={30}
      durationInFrames={COMPARE_FILES.length}
    />
    <Composition
      id="AssetsLandmarks"
      component={AssetsLandmarks}
      width={COMPARE_W}
      height={COMPARE_H}
      fps={30}
      durationInFrames={LANDMARK_FILES.length}
    />
    <Composition
      id="AssetZoom"
      component={AssetZoom}
      width={ZOOM_W}
      height={ZOOM_H}
      fps={30}
      durationInFrames={1}
      defaultProps={{ file: "svg/cars/p207-side.svg", region: [60, 330, 480, 340] } as ZoomProps}
    />
  </>
);

registerRoot(Root);
