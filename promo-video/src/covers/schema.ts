import { z } from "zod";
import { ARCHIVE } from "../lib/archive";

const slugs = ARCHIVE.map((c) => c.slug) as [string, ...string[]];

/**
 * Props of the IgCover composition. Only `slug` is required: every other field is an optional
 * override on top of what the card derives from ARCHIVE, editable in Remotion Studio's props panel
 * (npm run dev → Covers/IgCover), per car in src/covers/overrides.ts, or one-off with
 * `--props`. The rail (RAIL_Y) is deliberately NOT a prop.
 */
export const igCoverSchema = z.object({
  slug: z.enum(slugs),
  /** Title line (default: "Make Model", e.g. "Volkswagen Beetle"). */
  title: z.string().optional(),
  /** Year in the box (default: ARCHIVE year). */
  year: z.string().optional(),
  /** Top bar chips (default: "HEAD" and the site's 7-char commit hash for the slug). */
  headLabel: z.string().optional(),
  hash: z.string().optional(),
  /** Which of the site's drawings to show (default front; cars without one fall back to side). */
  view: z.enum(["front", "side", "rear"]).optional(),
  /** Rendered width of the drawing in px (default 912 = the content column). */
  artWidth: z.number().min(400).max(960).optional(),
  /** Nudge the car down (+) or up (-) in px; positive values crop more of its base. */
  offsetY: z.number().min(-300).max(300).optional(),
  /**
   * Optional real-photo "climax" inset, relative to assets/ (e.g. "photos/ford-gt-2017.jpg").
   * Rendered small, desaturated to B/W and framed beside the commit stem — never replaces the drawing.
   */
  photo: z.string().optional(),
  /** CSS object-position for the photo crop, e.g. "50% 60%". */
  photoPosition: z.string().optional(),
});

export type IgCoverProps = z.infer<typeof igCoverSchema>;
