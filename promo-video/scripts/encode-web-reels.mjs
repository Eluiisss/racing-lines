/**
 * Web versions of the 4:5 car reels for the intro on each car page.
 *
 * Reads  ../public/videos/<slug>/reel-4x5.mp4  (1080×1350, from `npm run car-reels`, not in git)
 * Writes ../public/reels/<slug>.mp4            (720×900, H.264, no audio, fast start)
 *
 * Uses the ffmpeg that ships with Remotion (`npx remotion ffmpeg`), so nothing else to install.
 * Usage: npm run web-reels [-- <slug> ...]
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(root, "..", "public", "videos");
const OUT = join(root, "..", "public", "reels");

const only = process.argv.slice(2);
const slugs = readdirSync(SRC).filter(
  (slug) => existsSync(join(SRC, slug, "reel-4x5.mp4")) && (only.length === 0 || only.includes(slug)),
);
if (slugs.length === 0) {
  console.error("No reels found. Render them first with `npm run car-reels`.");
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const mb = (file) => (statSync(file).size / 1024 / 1024).toFixed(2);

for (const slug of slugs) {
  const input = join(SRC, slug, "reel-4x5.mp4");
  const output = join(OUT, `${slug}.mp4`);
  const args = [
    "remotion", "ffmpeg", "-y", "-v", "error",
    "-i", input,
    "-vf", "scale=720:900:flags=lanczos",
    "-c:v", "libx264", "-preset", "slow", "-tune", "animation", "-crf", "28",
    "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart",
    output,
  ];
  const run = spawnSync("npx", args, { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  if (run.status !== 0) {
    console.error(`✗ ${slug}`);
    process.exit(run.status ?? 1);
  }
  console.log(`✓ ${slug}: ${mb(input)} MB → ${mb(output)} MB`);
}
