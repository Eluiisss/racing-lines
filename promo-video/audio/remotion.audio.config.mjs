/**
 * Remotion CLI config for AUDIO-ONLY verification renders of the soundtrack.
 * Same as remotion.config.ts minus the H.264/x264 settings (Remotion refuses an x264 preset with --codec=wav):
 *
 *   npx remotion render RacingLinesPromo out/audio/remotion-full.wav --codec=wav --config=audio/remotion.audio.config.mjs
 *   node audio/mixdown.mjs --compare=out/audio/remotion-full.wav
 *
 * (.mjs so the project's `tsc` — which has no `include` list — never picks it up.)
 */
import { Config } from "@remotion/cli/config";

Config.setRspack(true);
Config.setPublicDir("./assets");
Config.setChromiumFlags({ "disable-lcd-text": true });
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);
