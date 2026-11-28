#!/usr/bin/env node
/**
 * Monochrome audit for rendered frames. Every pixel must be a neutral grey (R = G = B within a
 * tolerance; anti-aliasing between the four palette colours is still neutral). Also reports
 * whether anything is darker than #000-blend territory is used outside the logo, etc.
 *
 *   node scripts/palette-audit.mjs [--tol=3] frame1.png [frame2.png ...]
 *
 * Exit code 1 if any frame contains a chromatic pixel (max |R-G|,|G-B|,|R-B| > tol).
 */
import fs from "node:fs";
import { PNG } from "pngjs";

const args = process.argv.slice(2);
const tolArg = args.find((a) => a.startsWith("--tol="));
const tol = tolArg ? Number(tolArg.split("=")[1]) : 3;
const files = args.filter((a) => !a.startsWith("--"));
if (files.length === 0) {
  console.error("usage: palette-audit.mjs [--tol=3] <frames...>");
  process.exit(1);
}

let failed = 0;
for (const f of files) {
  const img = PNG.sync.read(fs.readFileSync(f));
  let worst = 0;
  let worstAt = null;
  let chromatic = 0;
  let darkest = 255;
  const hist = new Array(8).fill(0);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      const a = img.data[i + 3] / 255;
      const r = img.data[i] * a + 255 * (1 - a);
      const g = img.data[i + 1] * a + 255 * (1 - a);
      const b = img.data[i + 2] * a + 255 * (1 - a);
      const c = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
      if (c > tol) chromatic++;
      if (c > worst) {
        worst = c;
        worstAt = [x, y, Math.round(r), Math.round(g), Math.round(b)];
      }
      const l = (r + g + b) / 3;
      darkest = Math.min(darkest, l);
      hist[Math.min(7, Math.floor(l / 32))]++;
    }
  }
  const total = img.width * img.height;
  const ok = chromatic === 0;
  if (!ok) failed++;
  const pct = hist.map((h) => ((h / total) * 100).toFixed(1)).join(" ");
  console.log(
    `${ok ? "OK  " : "FAIL"} ${f}  maxChroma=${worst.toFixed(1)}${worstAt ? ` @${worstAt[0]},${worstAt[1]} rgb(${worstAt[2]},${worstAt[3]},${worstAt[4]})` : ""}  chromaticPx=${chromatic}  darkest=${darkest.toFixed(0)}  lumaHist%[0..255/32]=${pct}`,
  );
}
process.exit(failed ? 1 : 0);
