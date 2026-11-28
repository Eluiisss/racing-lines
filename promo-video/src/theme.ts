/**
 * Racing Lines design tokens, mirrored from the live site (../src/styles/global.css, ../DESIGN.md).
 *
 * Strict monochrome. Only these four colours may appear on screen:
 *   #FFFFFF paper · #000000 logo/depth · #666666 technical strokes (30–80% opacity) · #2C2C2C ink/foreground
 * No other hues, no gradients, no photographic imagery.
 */

export const VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 360,
} as const;

export const COLOR = {
  paper: "#FFFFFF",
  black: "#000000",
  line: "#666666",
  ink: "#2C2C2C",
} as const;

/** Steady-state opacities for #666666 linework. Stay inside the 0.3–0.8 band (fades may pass through lower values). */
export const OPACITY = {
  faint: 0.3,
  soft: 0.5,
  firm: 0.65,
  strong: 0.8,
} as const;

/** #666666 at a given opacity, for SVG `stroke`/`fill` or CSS colours. */
export const lineAlpha = (opacity: number) => `rgba(102, 102, 102, ${opacity})`;

/**
 * Exactly the site's `--font` stack (global.css). On Windows 11 with Windows Terminal installed it
 * resolves to Cascadia Mono (advance 0.5859em), which the scene layouts are calibrated for;
 * elsewhere it falls back to Consolas/Menlo and some text alignment shifts by a few px.
 */
export const FONT_FAMILY =
  'ui-monospace, "SF Mono", "Cascadia Mono", "Segoe UI Mono", Menlo, Consolas, monospace';

/** Type scale for a 1080px-wide frame. `micro`/`small` are texture; key text is `support` (44px) and up. */
export const TYPE = {
  micro: 22,
  small: 26,
  label: 30,
  body: 36,
  support: 44,
  title: 64,
  headline: 88,
  display: 220,
} as const;

/** Letter-spacing used by the site's `.label` class. */
export const TRACKING = {
  label: "0.08em",
  wide: "0.12em",
  tight: "-0.01em",
} as const;

/** Stroke weights in frame pixels (1080-wide). */
export const STROKE = {
  hair: 1.25,
  fine: 1.75,
  line: 2.25,
  ink: 3,
  heavy: 4,
} as const;

/** Keep key content inside this box (Reels UI covers the top ~200px, the bottom ~280px and a right-hand icon column). */
export const SAFE = {
  left: 80,
  right: 1000,
  top: 210,
  bottom: 1640,
} as const;

export const CENTER = { x: 540, y: 960 } as const;

/** Inset of the drawing-sheet border drawn by <SheetHUD>. */
export const SHEET_INSET = 44;
