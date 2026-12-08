import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const drawingSrc = z
  .string()
  .regex(
    /^\/drawings\/[a-z0-9][a-z0-9/_-]*\.svg$/,
    "Use a lowercase SVG path under public/drawings, e.g. /drawings/model/front.svg",
  );

/**
 * How a statement was checked against the dossier's sources (see docs/content-review/).
 * verified: two or more independent sources agree, the manufacturer's among them where one exists.
 * corrected: we published something else before; `was` keeps the old value for transparency.
 * unverified: only one source, or the sources disagree and none settles it.
 */
const check = z.object({
  status: z.enum(["verified", "corrected", "unverified"]),
  /** Ids from the dossier's `sources`. */
  sources: z.array(z.string()).default([]),
  note: z.string().trim().min(1).optional(),
  was: z
    .object({
      value: z.string().trim().min(1),
      /** Id of the source the old value came from. */
      source: z.string().optional(),
    })
    .optional(),
});

const specification = z.object({
  label: z.string().trim().min(1),
  value: z.string().trim().min(1),
  check: check.optional(),
});

const history = z.discriminatedUnion("format", [
  z.object({
    format: z.literal("highlights"),
    entries: z
      .array(
        z.object({
          title: z.string().trim().min(1),
          detail: z.string().trim().min(1),
          year: z.number().int().min(1886).max(2100).optional(),
          check: check.optional(),
        }),
      )
      .min(1)
      .max(3),
  }),
  z.object({
    format: z.literal("public-statements"),
    entries: z
      .array(
        z.object({
          text: z.string().trim().min(1).max(500),
          attribution: z.string().trim().min(1),
          sourceUrl: z.url(),
        }),
      )
      .min(1),
  }),
]);

const cars = defineCollection({
  loader: glob({
    base: "./src/content/cars",
    pattern: "**/*.json",
  }),
  schema: z.object({
    slug,
    status: z.enum(["draft", "published"]).default("draft"),
    make: z.string().trim().min(1),
    model: z.string().trim().min(1),
    year: z.number().int().min(1886).max(2100),
    country: z.string().trim().min(1).optional(),
    /** Short variant label shown under the title, e.g. "AE86 · 3-door liftback". */
    designation: z.string().trim().min(1).optional(),
    /** Drives the propulsion breakdown on Home. */
    propulsion: z
      .enum(["naturally-aspirated", "turbocharged", "supercharged", "hybrid", "electric"])
      .optional(),
    introduction: z.string().trim().min(1).optional(),
    introductionCheck: check.optional(),
    /** Set once the dossier has been cross-checked; shown on the car page. */
    review: z.object({ date: z.iso.date(), notes: z.string().optional() }).optional(),
    drawings: z
      .array(
        z.object({
          src: drawingSrc,
          view: z.enum([
            "front-three-quarter",
            "rear-three-quarter",
            "front",
            "rear",
            "side",
            "top",
            "interior",
            "detail",
            "other",
          ]),
          label: z.string().trim().min(1),
          caption: z.string().trim().min(1).optional(),
        }),
      )
      .max(6)
      .default([]),
    /**
     * Optional X-ray cutaway: two pixel-aligned drawings of the same view, without and with
     * bodywork. Renders the interactive inspection section on the car page and flags the
     * car with an "X-ray" badge in the commit tree.
     */
    cutaway: z
      .object({
        title: z.string().trim().min(1),
        engine: drawingSrc,
        body: drawingSrc,
      })
      .optional(),
    specifications: z.object({
      powertrain: z.array(specification).default([]),
      chassis: z.array(specification).default([]),
      dimensions: z.array(specification).default([]),
    }),
    history,
    relatedCars: z.array(slug).default([]),
    sources: z
      .array(
        z.object({
          /** Short key used by `check.sources`, e.g. "ford-spec". */
          id: z.string().regex(/^[a-z0-9-]+$/).optional(),
          kind: z.enum(["manufacturer", "press", "race-archive", "reference", "database"]).optional(),
          title: z.string().trim().min(1),
          url: z.url(),
          note: z.string().trim().min(1).optional(),
        }),
      )
      .default([]),
  }).superRefine((car, ctx) => {
    // Every source a check cites must exist in the dossier.
    const ids = new Set(car.sources.map((s) => s.id).filter(Boolean));
    const checks = [
      car.introductionCheck,
      ...Object.values(car.specifications).flat().map((r) => r.check),
      ...(car.history.format === "highlights" ? car.history.entries.map((e) => e.check) : []),
    ];
    for (const c of checks) {
      for (const id of [...(c?.sources ?? []), ...(c?.was?.source ? [c.was.source] : [])]) {
        if (!ids.has(id)) ctx.addIssue({ code: "custom", message: `Unknown source id "${id}" in ${car.slug}` });
      }
    }
  }),
});

export const collections = { cars };
