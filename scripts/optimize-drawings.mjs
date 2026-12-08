/**
 * Lighter drawings: runs SVGO over public/drawings/**.svg with settings that keep the
 * drawing as it is (no ID renaming, no path merging), and checks each result by
 * rasterising before and after and comparing pixels.
 *
 * Usage:
 *   node scripts/optimize-drawings.mjs          dry run: report sizes and pixel differences
 *   node scripts/optimize-drawings.mjs --write  overwrite the files that pass the check
 *
 * Re-run after exporting new drawings from Figma.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import sharp from "sharp";
import { optimize } from "svgo";

const ROOT = join(import.meta.dirname, "..", "public", "drawings");
const WRITE = process.argv.includes("--write");
/** A pixel counts as changed when any channel moves by more than this (0–255). */
const TOLERANCE = 24;
/** Maximum share of changed pixels for a file to pass. */
const MAX_CHANGED = 0.001;

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith(".svg") ? [join(dir, e.name)] : [],
  );

const config = {
  multipass: true,
  floatPrecision: 2,
  plugins: [
    {
      name: "preset-default",
      params: {
        overrides: {
          // IDs stay as exported: two drawings can be inlined in one page (X-ray), and
          // short renamed IDs ("a", "b") would collide there.
          cleanupIds: false,
          // Merging paths can change how Figma's stroke masks apply.
          mergePaths: false,
        },
      },
    },
  ],
};

const raster = (svg) =>
  sharp(Buffer.from(svg), { density: 72 })
    .flatten({ background: "#ffffff" })
    .resize({ width: 1200, fit: "inside" })
    .raw()
    .toBuffer({ resolveWithObject: true });

let before = 0;
let after = 0;
for (const file of walk(ROOT)) {
  const name = relative(ROOT, file).split("\\").join("/");
  const source = readFileSync(file, "utf8");
  const { data: out } = optimize(source, { path: file, ...config });

  const [a, b] = await Promise.all([raster(source), raster(out)]);
  let changed = 0;
  const px = a.info.width * a.info.height;
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) changed = px;
  else
    for (let i = 0; i < a.data.length; i += a.info.channels) {
      for (let c = 0; c < a.info.channels; c++) {
        if (Math.abs(a.data[i + c] - b.data[i + c]) > TOLERANCE) {
          changed++;
          break;
        }
      }
    }
  const share = changed / px;
  const ok = share <= MAX_CHANGED;
  const kb = (s) => Math.round(Buffer.byteLength(s) / 1024);
  before += Buffer.byteLength(source);
  after += ok ? Buffer.byteLength(out) : Buffer.byteLength(source);
  console.log(
    `${ok ? "✓" : "✗"} ${name.padEnd(56)} ${String(kb(source)).padStart(4)} → ${String(kb(out)).padStart(4)} KB  changed ${(share * 100).toFixed(3)}%`,
  );
  if (ok && WRITE) writeFileSync(file, out);
}
console.log(
  `\n${WRITE ? "Written" : "Dry run"}: ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB` +
    (WRITE ? "" : "  (pass --write to apply)"),
);
