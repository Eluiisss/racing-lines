#!/usr/bin/env node
/**
 * npm run car-reels — renders the per-car reel (composition CarReels/CarReel, 18 s, no audio)
 * into the SITE's static folder, ../public/videos/<slug>/:
 *
 *   reel-9x16.mp4   1080×1920 master (Reels / Stories)
 *   reel-4x5.mp4    1080×1350 (web dossier): the master's centred band, with the sheet frame (dossier /
 *                   hash / sheet labels) fitted inside the 4:5 frame — composition CarReel4x5
 *   poster.png      the car's Instagram cover (output/ig-covers/<slug>.png, re-rendered each time):
 *                   reel-4x5.mp4 frozen at BEAT.cover (end of the year scene), for <video poster>
 *
 *   node scripts/render-car-reels.mjs                 the default slug list below
 *   node scripts/render-car-reels.mjs ford-gt-2017    any slug(s) with a record in ../src/content/cars
 *   npm run car-reels -- ford-gt-2017
 *   npm run car-reels -- ford-gt-2017 --axle-hold=0   (seconds on the front tyre before the zoom-out; default 1.2)
 *
 * The composition only receives `slug`; it reads the car record itself (calculateMetadata).
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Published cars in archive order; pass slugs on the command line to render only some. */
const DEFAULT_SLUGS = [
  "volkswagen-beetle-1963",
  "toyota-sprinter-trueno-ae86",
  "peugeot-207-super-2000",
  "ford-gt-2017",
  "aston-martin-valkyrie-amr-pro",
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.resolve(root, "..");
const carsDir = path.join(repo, "src/content/cars");
const videosDir = path.join(repo, "public/videos");

const wanted = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const holdArg = process.argv.find((a) => a.startsWith("--axle-hold="));
const extra = holdArg ? { axleHold: Number(holdArg.split("=")[1]) } : {};
const slugs = wanted.length > 0 ? wanted : DEFAULT_SLUGS;
const missing = slugs.filter((s) => !existsSync(path.join(carsDir, `${s}.json`)));
if (missing.length > 0) {
  console.error(`No car record for: ${missing.join(", ")} (expected in ${path.relative(root, carsDir)})`);
  process.exit(1);
}

const require = createRequire(import.meta.url);
const cli = path.join(path.dirname(require.resolve("@remotion/cli/package.json")), "remotion-cli.js");
const run = (args, label) => {
  const res = spawnSync(process.execPath, [cli, ...args], { cwd: root, stdio: "inherit" });
  if (res.status !== 0) {
    throw new Error(`${label} failed (exit ${res.status})`);
  }
};

// --props takes a JSON file path: avoids shell-quoting JSON on Windows.
const propsDir = path.join(os.tmpdir(), `rl-car-reels-${process.pid}`);
mkdirSync(propsDir, { recursive: true });

let failed = 0;
for (const slug of slugs) {
  const outDir = path.join(videosDir, slug);
  mkdirSync(outDir, { recursive: true });
  const master = path.join(outDir, "reel-9x16.mp4");
  const web = path.join(outDir, "reel-4x5.mp4");
  const poster = path.join(outDir, "poster.png");
  const propsFile = path.join(propsDir, `${slug}.json`);
  writeFileSync(propsFile, JSON.stringify({ slug, ...extra }));
  try {
    console.log(`→ ${path.relative(repo, master)}`);
    run(["render", "CarReel", master, `--props=${propsFile}`, "--muted", "--codec=h264", "--log=error"], "render");

    console.log(`→ ${path.relative(repo, web)}`);
    writeFileSync(propsFile, JSON.stringify({ slug, format: "4x5", ...extra }));
    run(["render", "CarReel4x5", web, `--props=${propsFile}`, "--muted", "--codec=h264", "--log=error"], "render 4:5");

    // Always re-render: the cover is a frame of this reel, so it must follow any change to it.
    const cover = path.join(root, "output/ig-covers", `${slug}.png`);
    {
      const res = spawnSync(process.execPath, [path.join(root, "scripts/render-ig-covers.mjs"), slug], { cwd: root, stdio: "inherit" });
      if (res.status !== 0) {
        throw new Error(`cover render failed (exit ${res.status})`);
      }
    }
    copyFileSync(cover, poster);
    console.log(`→ ${path.relative(repo, poster)}`);
  } catch (err) {
    failed++;
    console.error(`✗ ${slug}: ${err.message}`);
  }
}
rmSync(propsDir, { recursive: true, force: true });

console.log(`${slugs.length - failed}/${slugs.length} car reels in ${path.relative(repo, videosDir)}`);
process.exit(failed > 0 ? 1 : 0);
