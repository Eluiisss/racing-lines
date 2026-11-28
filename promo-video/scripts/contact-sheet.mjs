#!/usr/bin/env node
/**
 * Tile PNG frames into one downscaled contact sheet (Remotion's bundled ffmpeg has no `tile` filter).
 *
 *   node scripts/contact-sheet.mjs <out.png> <cols> <scale> <frame1.png> [frame2.png ...]
 *   node scripts/contact-sheet.mjs out/dev/sheet.png 6 0.25 out/dev/seq/*.png
 *
 * `scale` is applied with a box filter (0.25 → 270×480 cells for 1080×1920 frames).
 * Cells are separated by a 6px gutter; order follows the argument order.
 */
import fs from "node:fs";
import { PNG } from "pngjs";

const [, , outPath, colsArg, scaleArg, ...files] = process.argv;
if (!outPath || !colsArg || !scaleArg || files.length === 0) {
  console.error("usage: contact-sheet.mjs <out.png> <cols> <scale> <frames...>");
  process.exit(1);
}
const cols = Number(colsArg);
const scale = Number(scaleArg);
const GUTTER = 6;

const images = files.map((f) => PNG.sync.read(fs.readFileSync(f)));
const cw = Math.round(images[0].width * scale);
const ch = Math.round(images[0].height * scale);
const rows = Math.ceil(images.length / cols);
const sheet = new PNG({ width: cols * cw + (cols + 1) * GUTTER, height: rows * ch + (rows + 1) * GUTTER });
// Mid-grey gutter so white frames stay distinguishable.
for (let i = 0; i < sheet.data.length; i += 4) {
  sheet.data[i] = sheet.data[i + 1] = sheet.data[i + 2] = 160;
  sheet.data[i + 3] = 255;
}

images.forEach((img, n) => {
  const ox = GUTTER + (n % cols) * (cw + GUTTER);
  const oy = GUTTER + Math.floor(n / cols) * (ch + GUTTER);
  const fx = img.width / cw;
  const fy = img.height / ch;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      // Box filter over the source footprint.
      const x0 = Math.floor(x * fx);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * fx));
      const y0 = Math.floor(y * fy);
      const y1 = Math.max(y0 + 1, Math.floor((y + 1) * fy));
      let r = 0;
      let g = 0;
      let b = 0;
      let c = 0;
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) {
          const i = (sy * img.width + sx) * 4;
          const a = img.data[i + 3] / 255;
          // Composite over white (transparent scene renders).
          r += img.data[i] * a + 255 * (1 - a);
          g += img.data[i + 1] * a + 255 * (1 - a);
          b += img.data[i + 2] * a + 255 * (1 - a);
          c++;
        }
      }
      const o = ((oy + y) * sheet.width + (ox + x)) * 4;
      sheet.data[o] = r / c;
      sheet.data[o + 1] = g / c;
      sheet.data[o + 2] = b / c;
      sheet.data[o + 3] = 255;
    }
  }
});

fs.writeFileSync(outPath, PNG.sync.write(sheet));
console.log(`wrote ${outPath} (${sheet.width}×${sheet.height}, ${images.length} frames)`);
