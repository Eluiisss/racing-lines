/**
 * Loads the live beat sheet + cue sheet (src/timeline.ts) from plain Node, so the offline mixdown
 * and the synth's consistency checks use exactly the numbers the composition renders with.
 *
 * timeline.ts has no imports, so it can be transpiled in isolation: we use the project's own
 * `typescript` devDependency (no new packages) and fall back to Node's native type stripping
 * (Node >= 22.18 / 23.6) if TypeScript is unavailable.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(here, "..", "..");
export const TIMELINE_FILE = path.join(PROJECT_ROOT, "src", "timeline.ts");
export const ASSETS_DIR = path.join(PROJECT_ROOT, "assets");

let cached = null;

export const loadTimeline = async () => {
  if (cached) return cached;
  const source = fs.readFileSync(TIMELINE_FILE, "utf8");
  try {
    const require = createRequire(path.join(PROJECT_ROOT, "package.json"));
    const ts = require("typescript");
    const js = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    cached = await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
  } catch {
    cached = await import(pathToFileURL(TIMELINE_FILE).href);
  }
  return cached;
};
