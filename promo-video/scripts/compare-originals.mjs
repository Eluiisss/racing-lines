#!/usr/bin/env node
/**
 * Visual QA: renders every prepared drawing next to its ORIGINAL Figma export (original · prepared ·
 * overlay) with the AssetsCompare composition in src/dev/assets.tsx.
 *
 *   node scripts/compare-originals.mjs           → out/dev/cmp/element-*.png, then removes assets/_compare
 *   node scripts/compare-originals.mjs --keep    → leaves assets/_compare for manual AssetZoom renders
 *                                                  ({"compare": true}); remove it with --clean afterwards
 *   node scripts/compare-originals.mjs --clean   → only removes assets/_compare
 *
 * The originals contain raster images / patterns / colours, so the copies must never stay in assets/:
 * the folder only exists while this script runs (unless --keep).
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JOBS, LOGO } from "./lib/jobs.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const SITE = path.resolve(ROOT, "..");
const TMP = path.join(ROOT, "assets", "_compare");
const args = new Set(process.argv.slice(2));

const clean = () => rmSync(TMP, { recursive: true, force: true });

if (args.has("--clean")) {
  clean();
  console.log("removed assets/_compare");
  process.exit(0);
}

mkdirSync(TMP, { recursive: true });
let status = 1;
try {
  for (const job of [LOGO, ...JOBS]) {
    copyFileSync(path.join(SITE, job.src), path.join(TMP, path.basename(job.out)));
  }
  const res = spawnSync(
    "npx",
    [
      "remotion",
      "render",
      "src/dev/assets.tsx",
      "AssetsCompare",
      "out/dev/cmp",
      "--sequence",
      "--image-format=png",
      "--concurrency=4",
      "--log=error",
    ],
    { cwd: ROOT, stdio: "inherit", shell: true },
  );
  status = res.status ?? 1;
  console.log(status === 0 ? "rendered out/dev/cmp/element-*.png" : "render failed");
} finally {
  if (!args.has("--keep")) clean();
}
process.exit(status);
