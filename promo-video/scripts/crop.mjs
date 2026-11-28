#!/usr/bin/env node
/**
 * Crop (and optionally scale) a PNG region — for close inspection of rendered frames.
 *
 *   node scripts/crop.mjs <in.png> <out.png> <x> <y> <w> <h> [scale=1]
 *   node scripts/crop.mjs out/review/frames/frame-196.png out/review/crop.png 0 900 1080 400 1
 */
import fs from "node:fs";
import { PNG } from "pngjs";

const [, , inPath, outPath, xs, ys, ws, hs, scaleArg] = process.argv;
if (!inPath || !outPath || hs === undefined) {
  console.error("usage: crop.mjs <in.png> <out.png> <x> <y> <w> <h> [scale]");
  process.exit(1);
}
const src = PNG.sync.read(fs.readFileSync(inPath));
const x0 = Math.max(0, Number(xs));
const y0 = Math.max(0, Number(ys));
const w = Math.min(Number(ws), src.width - x0);
const h = Math.min(Number(hs), src.height - y0);
const scale = scaleArg ? Number(scaleArg) : 1;
const ow = Math.max(1, Math.round(w * scale));
const oh = Math.max(1, Math.round(h * scale));
const out = new PNG({ width: ow, height: oh });
for (let y = 0; y < oh; y++) {
  for (let x = 0; x < ow; x++) {
    // Nearest-neighbour when enlarging (keeps pixels honest), box when shrinking.
    const sx0 = x0 + Math.floor(x / scale);
    const sy0 = y0 + Math.floor(y / scale);
    const sx1 = scale >= 1 ? sx0 + 1 : Math.min(x0 + w, x0 + Math.floor((x + 1) / scale));
    const sy1 = scale >= 1 ? sy0 + 1 : Math.min(y0 + h, y0 + Math.floor((y + 1) / scale));
    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    for (let sy = sy0; sy < Math.max(sy1, sy0 + 1); sy++) {
      for (let sx = sx0; sx < Math.max(sx1, sx0 + 1); sx++) {
        const i = (sy * src.width + sx) * 4;
        r += src.data[i];
        g += src.data[i + 1];
        b += src.data[i + 2];
        n++;
      }
    }
    const o = (y * ow + x) * 4;
    out.data[o] = r / n;
    out.data[o + 1] = g / n;
    out.data[o + 2] = b / n;
    out.data[o + 3] = 255;
  }
}
fs.writeFileSync(outPath, PNG.sync.write(out));
console.log(`wrote ${outPath} (${ow}×${oh})`);
