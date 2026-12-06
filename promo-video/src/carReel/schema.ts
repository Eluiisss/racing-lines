import { z } from "zod";

/**
 * The fields of a site car record (../src/content/cars/<slug>.json) that the per-car reel reads.
 * Validated in calculateMetadata, so a malformed or incomplete record fails loudly before render.
 */
export const carRecordSchema = z.object({
  slug: z.string().min(1),
  status: z.string(),
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.number().int(),
  country: z.string().optional(),
  designation: z.string().optional(),
  drawings: z
    .array(
      z.object({
        src: z.string(),
        view: z.enum(["side", "front", "rear"]),
        label: z.string(),
      }),
    )
    .min(1),
  specifications: z.object({
    dimensions: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
  }),
});

export type CarRecord = z.infer<typeof carRecordSchema>;

/** The prepared-SVG manifest entry for a side view (assets/svg/manifest.json, npm run assets). */
const point = z.tuple([z.number(), z.number()]);
export const sideManifestSchema = z.object({
  file: z.string(),
  source: z.string(),
  viewBox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  extremes: z.object({
    left: z.object({ point }),
    right: z.object({ point }),
  }),
  wheels: z
    .array(
      z.object({
        position: z.enum(["front", "rear"]),
        face: z.object({ cx: z.number(), cy: z.number(), r: z.number() }),
        ground: z.number(),
      }),
    )
    .default([]),
});

export type SideManifest = z.infer<typeof sideManifestSchema>;

/** Everything the reel needs, resolved from the slug by calculateMetadata. */
export type CarReelData = {
  slug: string;
  make: string;
  model: string;
  year: number;
  designation?: string;
  country?: string;
  hash: string;
  /** Extra frames on the front axle before the zoom-out (from the axleHold prop). */
  axleHoldFrames: number;
  /** Cars published before this one in the archive (oldest first): faint marks on the year scale. */
  earlier: { slug: string; year: number }[];
  /** Prepared side view, relative to assets/ (useDrawing). */
  side: {
    file: string;
    viewBox: [number, number, number, number];
    left: [number, number];
    right: [number, number];
    ground: number;
    front: { cx: number; cy: number; r: number } | null;
    rear: { cx: number; cy: number; r: number } | null;
  };
  /** specifications.dimensions values, looked up by label; absent when the record has none. */
  length?: string;
  wheelbase?: string;
};

/**
 * Composition props. Only `slug` is an input; `data` is filled in by calculateMetadata (it is in
 * the schema only so the component's props type includes it — don't set it by hand).
 */
export const carReelSchema = z.object({
  slug: z.string().min(1),
  /** "9x16" master (1080×1920) or "4x5" web cut (1080×1350): same layout, sheet frame fitted to the cut. */
  format: z.enum(["9x16", "4x5"]).optional(),
  /** Extra seconds on the front axle (tyre drawing) before the camera pulls out. Default 0. */
  axleHold: z.number().min(0).max(2).optional(),
  /**
   * Still-cover mode (Covers/CarReelCover): no "Side elevation" label (the frame shows the year), and the year
   * scale's baseline continues dashed to both edges as the profile grid's continuity rail.
   */
  cover: z.boolean().optional(),
  data: z.custom<CarReelData>().optional(),
});

export type CarReelProps = z.infer<typeof carReelSchema>;
