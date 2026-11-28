# Racing Lines — preview reel

A 12-second vertical preview (1080×1920, 30 fps, 360 frames, H.264) for the Racing Lines
digital automotive museum, built with [Remotion](https://www.remotion.dev). It lives next to the
Astro site and only reads from it: nothing in the site's `src/` or `public/` is modified.

**Output:** `output/racing-lines-promo.mp4`

## Commands

```sh
npm install
npm run assets   # scripts/prepare-svgs.mjs → assets/svg/   (logo + car line art, animation-ready)
npm run audio    # audio/synth.mjs          → assets/audio/ (procedurally synthesized sound design)
npm run dev      # Remotion Studio
npm run render   # → output/racing-lines-promo.mp4
```

`assets/` is the Remotion public dir (`remotion.config.ts`), so `staticFile("svg/…")` and
`staticFile("audio/…")` resolve there.

The sound design lives in two places: the synthesis source (oscillators + noise, no samples) is
in `audio/`, and the WAV clips it renders go to `assets/audio/` so Remotion can serve them —
the brief asks for both `promo-video/audio/` and `promo-video/assets/`.

## Structure

| Path | What |
| --- | --- |
| `src/timeline.ts` | Beat sheet and sound cue sheet — the single source of timing truth |
| `src/theme.ts` | Design tokens mirrored from the site (`../src/styles/global.css`) |
| `src/RacingLinesPromo.tsx` | Main composition: paper grid → 4 scenes → sheet HUD → soundtrack |
| `src/scenes/*.tsx` | `ColdOpen`, `CommitTree`, `DrawingCuts`, `Signature` (also registered as connected compositions) |
| `src/components/` | Drafting primitives, ink-drawing renderer, odometer, commit node, paper, HUD |
| `src/lib/` | Easing, archive data (same commit hashes as the site), prepared-SVG loader |
| `src/audio/Soundtrack.tsx` | Places every clip from the cue sheet on the timeline |
| `src/dev/*.tsx` | Per-scene dev entries (render one scene in context without bundling the others) |
| `scripts/` | SVG preparation/validation, contact sheets, monochrome palette audit |
| `audio/` | Sound synthesis source, offline mixdown and analysis |
| `assets/svg/`, `assets/audio/` | Generated, animation-ready assets |

## Beat sheet

| Time | Scene |
| --- | --- |
| 0.0–3.0 s | Cold open: grid grows from the centre, crosshair converges and latches, first ink lines (unresolved) |
| 3.0–6.0 s | Commit tree: nodes pop chronologically as the year counter rolls 1886 → 2021, camera pans down |
| 6.0–9.5 s | Quick cuts: four blurred drawings drawing on (Beetle, AE86, Ford GT X-ray, Valkyrie) with their engines firing |
| 9.5–12.0 s | Order toggle → collapse to the current year → the JL signature draws itself, held on white |

## Design rules

- Strict monochrome: `#FFFFFF` paper, `#000000` logo, `#666666` linework at 30–80 % opacity, `#2C2C2C` ink.
  No gradients, no raster images. `npm run palette-audit -- <frames…>` checks rendered frames pixel by pixel.
- Type: the site's `ui-monospace` stack. On Windows 11 it resolves to Cascadia Mono, which the
  layouts are calibrated for; on other machines it falls back to Consolas/Menlo and a few text
  alignments shift slightly.
- Chrome on Windows anti-aliases text with ClearType colour fringes; `remotion.config.ts` passes
  `--disable-lcd-text` so every pixel stays neutral grey.
