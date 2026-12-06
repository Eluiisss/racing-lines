/**
 * Instagram cover geometry (1080×1350 portrait post), scaled from the 1600×2000 draft
 * (× 0.675). Every value here is shared by every card: nothing is computed per car, so the
 * rail, the HEAD/hash chips, the JL mark, the year, the title and the commit node sit at the same
 * height on every tile of the profile grid.
 *
 * Instagram's profile grid shows a 4:5 upload at 3:4 — the full 1350px height and a centred
 * ~1013px-wide window (≈34px trimmed off each side).
 */

export const COVER = {
  width: 1080,
  height: 1350,
  fps: 30,
} as const;

/** Visible window in the profile grid: a centred 1013px column, full height. */
export const GRID_SAFE = {
  width: 1013,
  left: (COVER.width - 1013) / 2, // 33.5
  right: (COVER.width + 1013) / 2, // 1046.5
} as const;

/** Content column: the drawing spans it edge to edge (the draft's car: x 126–1475 of 1600). */
export const CONTENT = {
  left: 84,
  right: 996,
  width: 912,
} as const;

export const CENTER_X = COVER.width / 2;

/**
 * GRID-CONTINUITY RAIL: the draft's dashed rule under the HEAD / hash chips, drawn full-bleed
 * (x = 0 → 1080) at this Y on every card, so it reads as one line running across the whole
 * profile grid — the horizontal counterpart of the site's vertical commit tree (whose trunk is the
 * stem dropping from the commit node to the car).
 *
 * NEVER derive this per car or make it a prop: changing it breaks the chain with every cover
 * already published.
 */
export const RAIL_Y = 88;
/** Dash pattern of the rail, anchored at x = 0 so every card draws the same dashes. */
export const RAIL_DASH = "10 7";

/** Top bar: HEAD chip (left) and commit-hash chip (right), sitting above the rail. */
export const TOP_BAR = {
  /** Chip text baseline and size. */
  baseline: 64,
  size: 24,
  /** Chip insets from the canvas edges (inside GRID_SAFE). */
  left: 60,
  right: COVER.width - 60,
} as const;

/** The centred stack: JL mark → year box → title → commit node. */
export const STACK = {
  logoTop: 218,
  logoWidth: 104,
  /** Year box (filled #666666 at 30%) and its text. */
  yearBoxTop: 282,
  yearBoxHeight: 66,
  yearSize: 56,
  yearPadX: 46,
  /** Title "Make Model": baseline, preferred size, smallest size before wrapping to 2 lines. */
  titleBaseline: 430,
  titleSize: 60,
  titleMinSize: 46,
  titleLineGap: 66,
  titleMaxWidth: CONTENT.width - 32,
  /** Commit node under the title (filled ring + halo), the stem drops from it to the car. */
  nodeY: 482,
  nodeR: 15,
  haloR: 21,
  /** Gap between the stem's end and the top of the car. */
  stemGap: 16,
} as const;

/**
 * The car: the site's front-view drawing (src/covers/drawings.ts) fitted to the content width and
 * anchored to the bottom edge, bleeding off it by a hair like the draft (tyres just cropped).
 */
export const CAR = {
  artWidth: CONTENT.width,
  bottomBleed: 14,
  /** Tall views shrink so the car never climbs above this line. */
  minTop: 560,
} as const;
