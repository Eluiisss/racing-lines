/**
 * Dev entry for scene "coldOpen" only: paper + HUD + this scene, on the full 360-frame clock.
 *   npx remotion still src/dev/coldOpen.tsx Dev out/dev/coldOpen-045.png --frame=45
 * Frames are ABSOLUTE (see SCENES in src/timeline.ts). Bundles only this scene's imports.
 */
import { registerRoot } from "remotion";
import { devRoot } from "./DevScene";
import { ColdOpen } from "../scenes/ColdOpen";

registerRoot(devRoot("coldOpen", ColdOpen));
