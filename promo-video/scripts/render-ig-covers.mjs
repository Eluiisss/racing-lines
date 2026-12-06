#!/usr/bin/env node
/**
 * npm run covers — renders the Instagram post cover (composition Covers/IgCover, 1080×1350) once
 * per car in ARCHIVE (src/lib/archive.ts) to output/ig-covers/<slug>.png.
 *
 *   node scripts/render-ig-covers.mjs                       every car
 *   node scripts/render-ig-covers.mjs ford-gt-2017 …        only these slugs
 *   npm run covers -- ford-gt-2017
 *
 * Each card only receives its `slug`; per-car edits live in src/covers/overrides.ts so a re-render
 * always reproduces the published card.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const archivePath = path.join(root, "src/lib/archive.ts");
const outDir = path.join(root, "output/ig-covers");

/** ARCHIVE slugs, in archive order. Node ≥ 22.18 / 24 imports the .ts directly; older Nodes fall back to a parse. */
const loadSlugs = async () => {
  try {
    const { ARCHIVE } = await import(new URL(`file:///${archivePath.replace(/\\/g, "/")}`).href);
    return ARCHIVE.map((c) => c.slug);
  } catch {
    const src = readFileSync(archivePath, "utf8");
    const body = src.slice(src.indexOf("export const ARCHIVE"));
    return [...body.matchAll(/^\s{4}slug:\s*"([^"]+)"/gm)].map((m) => m[1]);
  }
};

const all = await loadSlugs();
if (all.length === 0) {
  console.error(`No slugs found in ${archivePath}`);
  process.exit(1);
}
const wanted = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const unknown = wanted.filter((s) => !all.includes(s));
if (unknown.length > 0) {
  console.error(`Unknown slug(s): ${unknown.join(", ")}\nKnown: ${all.join(", ")}`);
  process.exit(1);
}
const slugs = wanted.length > 0 ? wanted : all;

mkdirSync(outDir, { recursive: true });
// --props takes a JSON file path: avoids shell-quoting JSON on Windows.
const propsDir = path.join(os.tmpdir(), `rl-ig-covers-${process.pid}`);
mkdirSync(propsDir, { recursive: true });

const require = createRequire(import.meta.url);
const cli = path.join(path.dirname(require.resolve("@remotion/cli/package.json")), "remotion-cli.js");

let failed = 0;
for (const slug of slugs) {
  const propsFile = path.join(propsDir, `${slug}.json`);
  writeFileSync(propsFile, JSON.stringify({ slug }));
  const out = path.join(outDir, `${slug}.png`);
  console.log(`→ ${path.relative(root, out)}`);
  const res = spawnSync(
    process.execPath,
    [cli, "still", "IgCover", out, `--props=${propsFile}`, "--frame=0", "--image-format=png", "--log=error"],
    { cwd: root, stdio: "inherit" },
  );
  if (res.status !== 0) {
    failed++;
    console.error(`✗ ${slug} (exit ${res.status})`);
  }
}
rmSync(propsDir, { recursive: true, force: true });

console.log(`${slugs.length - failed}/${slugs.length} covers in ${path.relative(root, outDir)}`);
process.exit(failed > 0 ? 1 : 0);
