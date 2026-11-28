/**
 * Remotion CLI config for the Racing Lines preview reel.
 * All configuration options: https://remotion.dev/docs/config
 *
 * Note: when using the Node.js APIs this file doesn't apply; pass options directly instead.
 */

import { Config } from "@remotion/cli/config";

Config.setRspack(true);

// Runtime assets (animation-ready SVGs + synthesized audio) live in ./assets, not ./public,
// so nothing here can be confused with the live site's /public folder.
Config.setPublicDir("./assets");

// Strict monochrome: Chrome on Windows anti-aliases text with ClearType (LCD) subpixels, which
// leaves blue/orange fringes on every glyph. Force greyscale text anti-aliasing.
Config.setChromiumFlags({ "disable-lcd-text": true });

// PNG frames keep 1–2px line art crisp before the H.264 pass (JPEG rings around hairlines).
Config.setVideoImageFormat("png");
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);

// Instagram Reel delivery: H.264 / yuv420p / AAC.
Config.setCodec("h264");
Config.setPixelFormat("yuv420p");
Config.setCrf(16);
Config.setX264Preset("slow");
Config.setAudioBitrate("320k");
