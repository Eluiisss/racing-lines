/**
 * Dev entry for scene "signature" only: paper + HUD + this scene, on the full 360-frame clock.
 *   npx remotion still src/dev/signature.tsx Dev out/dev/signature-045.png --frame=45
 * Frames are ABSOLUTE (see SCENES in src/timeline.ts). Bundles only this scene's imports.
 */
import { registerRoot } from "remotion";
import { devRoot } from "./DevScene";
import { Signature } from "../scenes/Signature";

registerRoot(devRoot("signature", Signature));
