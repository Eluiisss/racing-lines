import type { IgCoverProps } from "./schema";

/**
 * Per-car edits for the Instagram covers, kept in code so a re-render (npm run covers) always
 * reproduces the published card. Anything in IgCoverProps except `slug` can go here; explicit
 * props (Studio's props panel, `--props`) win over these.
 *
 * Example:
 *   "ford-gt-2017": { artWidth: 900, photo: "photos/ford-gt-2017.jpg", photoPosition: "50% 40%" },
 */
export const COVER_OVERRIDES: Record<string, Partial<Omit<IgCoverProps, "slug">>> = {};
