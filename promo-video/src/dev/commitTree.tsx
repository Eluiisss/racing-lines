/**
 * Dev entry for scene "commitTree" only: paper + HUD + this scene, on the full 360-frame clock.
 *   npx remotion still src/dev/commitTree.tsx Dev out/dev/commitTree-045.png --frame=45
 * Frames are ABSOLUTE (see SCENES in src/timeline.ts). Bundles only this scene's imports.
 */
import { registerRoot } from "remotion";
import { devRoot } from "./DevScene";
import { CommitTree } from "../scenes/CommitTree";

registerRoot(devRoot("commitTree", CommitTree));
