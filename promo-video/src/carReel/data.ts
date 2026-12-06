import { commitHash } from "../lib/archive";
import manifest from "../../assets/svg/manifest.json";
import { carRecordSchema, sideManifestSchema, type CarReelData, type CarRecord } from "./schema";

/**
 * The site's car records, read straight from ../src/content/cars (READ-ONLY, no copies): the
 * bundler includes every *.json there, so a new car is picked up without touching this file.
 * (calculateMetadata runs inside the browser bundle in Studio and render alike, so `fs` is not
 * available there — this is the bundled equivalent, same precedent as src/covers/drawings.ts.)
 */
const records = require.context("../../../src/content/cars", false, /\.json$/);

const parseRecord = (key: string): CarRecord => {
  const parsed = carRecordSchema.safeParse(records(key));
  if (!parsed.success) {
    throw new Error(`Invalid car record ${key}: ${parsed.error.message}`);
  }
  return parsed.data;
};

/** Published records, oldest first (the archive's own order). */
export const carRecords = (): CarRecord[] =>
  records
    .keys()
    .map(parseRecord)
    .filter((r) => r.status === "published")
    .sort((a, b) => a.year - b.year || a.make.localeCompare(b.make));

export const carRecord = (slug: string): CarRecord => {
  const record = carRecords().find((r) => r.slug === slug);
  if (!record) {
    const known = carRecords().map((r) => r.slug);
    throw new Error(`No published car record for "${slug}". Known: ${known.join(", ")}`);
  }
  return record;
};

/** Studio's default slug: the archive's first (oldest) car — derived, never hard-coded. */
export const defaultCarSlug = (): string => carRecords()[0]?.slug ?? "";

export type CarView = "side" | "front" | "rear";

/**
 * The record's drawing for a view, falling back to the side view every car has (the pattern of
 * coverDrawing() in src/covers/drawings.ts). The reel itself only needs "side".
 */
export const carDrawing = (record: CarRecord, view: CarView = "side") => {
  const side = record.drawings.find((d) => d.view === "side");
  if (!side) {
    throw new Error(`${record.slug} has no side drawing`);
  }
  const wanted = record.drawings.find((d) => d.view === view);
  return wanted ?? side;
};

/** A specifications.dimensions value by label (an array, not a fixed object). */
export const dimension = (record: CarRecord, label: string): string | undefined =>
  record.specifications.dimensions.find((d) => d.label.toLowerCase() === label.toLowerCase())?.value;

/** Resolve everything the reel draws for one slug, validated. */
export const resolveCarReel = (slug: string): CarReelData => {
  const record = carRecord(slug);
  const drawing = carDrawing(record, "side");
  // The prepared (InkDrawing-ready) side view is the manifest entry made from the record's drawing.
  const entry = (manifest as unknown[]).find(
    (e) => typeof e === "object" && e !== null && (e as { source?: string }).source === `public${drawing.src}`,
  );
  if (!entry) {
    throw new Error(`No prepared SVG for ${drawing.src} in assets/svg/manifest.json (run npm run assets)`);
  }
  const side = sideManifestSchema.parse(entry);
  const front = side.wheels.find((w) => w.position === "front");
  const rear = side.wheels.find((w) => w.position === "rear");
  const ground = front?.ground ?? rear?.ground ?? Math.max(side.extremes.left.point[1], side.extremes.right.point[1]);

  return {
    slug: record.slug,
    make: record.make,
    model: record.model,
    year: record.year,
    designation: record.designation,
    country: record.country,
    hash: commitHash(record.slug),
    axleHoldFrames: 0,
    earlier: (() => {
      const all = carRecords();
      return all.slice(0, all.findIndex((r) => r.slug === record.slug)).map((r) => ({ slug: r.slug, year: r.year }));
    })(),
    side: {
      file: `svg/${side.file}`,
      viewBox: side.viewBox,
      left: side.extremes.left.point,
      right: side.extremes.right.point,
      ground,
      front: front ? front.face : null,
      rear: rear ? rear.face : null,
    },
    length: dimension(record, "Length"),
    wheelbase: dimension(record, "Wheelbase"),
  };
};
