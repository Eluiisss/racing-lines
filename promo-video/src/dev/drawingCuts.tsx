/**
 * Dev entry for scene "drawingCuts" only: paper + HUD + this scene, on the full 360-frame clock.
 *   npx remotion still src/dev/drawingCuts.tsx Dev out/dev/drawingCuts-045.png --frame=45
 * Frames are ABSOLUTE (see SCENES in src/timeline.ts). Bundles only this scene's imports.
 */
import { registerRoot } from "remotion";
import { devRoot } from "./DevScene";
import { DrawingCuts } from "../scenes/DrawingCuts";

registerRoot(devRoot("drawingCuts", DrawingCuts));
