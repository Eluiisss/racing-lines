#!/usr/bin/env node
/**
 * npm run covers — renders each car's Instagram post cover: the car reel at frame BEAT.cover (end of the
 * year scene, src/carReel/timing.ts), in cover mode (no "Side elevation" label, scale baseline continued
 * dashed to both edges as the grid's continuity rail). Output, per car, in output/ig-covers/:
 *
 *   <slug>.png         1080×1350 (Covers/CarReelCover)      — feed post cover, and the web dossier's poster
 *   <slug>-9x16.png    1080×1920 (Covers/CarReelCover9x16)  — Reel cover (the grid shows its centred 3:4)
 *
 *   node scripts/render-ig-covers.mjs                       every published car (../src/content/cars)
 *   node scripts/render-ig-covers.mjs ford-gt-2017 …        only these slugs
 *   npm run covers -- ford-gt-2017
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const carsDir = path.resolve(root, "../src/content/cars");
const outDir = path.join(root, "output/ig-covers");

/** Published car records, same source as the reel (calculateMetadata reads these JSONs). */
const all = readdirSync(carsDir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(path.join(carsDir, f), "utf8")))
  .filter((r) => r.status === "published")
  .map((r) => r.slug);

/** The cover frame lives in the reel's timing (BEAT.cover), so the cover always follows the video. */
const coverFrame = Number(readFileSync(path.join(root, "src/carReel/timing.ts"), "utf8").match(/^\s*cover:\s*(\d+),/m)?.[1]);
if (!Number.isInteger(coverFrame)) {
  console.error("Could not read BEAT.cover from src/carReel/timing.ts");
  process.exit(1);
}

const wanted = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const unknown = wanted.filter((s) => !all.includes(s));
if (unknown.length > 0) {
  console.error(`Unknown or unpublished slug(s): ${unknown.join(", ")}\nKnown: ${all.join(", ")}`);
  process.exit(1);
}
const slugs = wanted.length > 0 ? wanted : all;

mkdirSync(outDir, { recursive: true });
// --props takes a JSON file path: avoids shell-quoting JSON on Windows.
const propsDir = path.join(os.tmpdir(), `rl-ig-covers-${process.pid}`);
mkdirSync(propsDir, { recursive: true });

const require = createRequire(import.meta.url);
const cli = path.join(path.dirname(require.resolve("@remotion/cli/package.json")), "remotion-cli.js");

const VARIANTS = [
  { id: "CarReelCover", suffix: "", props: { format: "4x5" } },
  { id: "CarReelCover9x16", suffix: "-9x16", props: {} },
];

let failed = 0;
for (const slug of slugs) {
  for (const v of VARIANTS) {
    const propsFile = path.join(propsDir, `${slug}${v.suffix}.json`);
    writeFileSync(propsFile, JSON.stringify({ slug, ...v.props }));
    const out = path.join(outDir, `${slug}${v.suffix}.png`);
    console.log(`→ ${path.relative(root, out)}`);
    const res = spawnSync(
      process.execPath,
      [cli, "still", v.id, out, `--props=${propsFile}`, `--frame=${coverFrame}`, "--image-format=png", "--log=error"],
      { cwd: root, stdio: "inherit" },
    );
    if (res.status !== 0) {
      failed++;
      console.error(`✗ ${slug}${v.suffix} (exit ${res.status})`);
    }
  }
}
rmSync(propsDir, { recursive: true, force: true });

console.log(`${slugs.length * VARIANTS.length - failed}/${slugs.length * VARIANTS.length} covers in ${path.relative(root, outDir)}`);
process.exit(failed > 0 ? 1 : 0);
