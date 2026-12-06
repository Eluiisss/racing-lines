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
npm run covers   # → output/ig-covers/<slug>.png  (one Instagram cover per car; `-- <slug…>` for some)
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
| `src/covers/` | `IgCover` (Covers/IgCover, 1080×1350 still per `slug`), layout constants (`RAIL_Y`), props schema, site-drawing imports, per-car overrides |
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

## Instagram covers

`Covers/IgCover` is one parametrized still (1080×1350, 1 frame) driven by a `slug` prop; `npm run covers`
renders it once per car in `ARCHIVE` to `output/ig-covers/<slug>.png`. Layout follows the cover draft:
HEAD and commit-hash chips over a dashed rule, then a centred stack (JL mark, year in a grey box,
"Make Model", commit node) whose stem drops onto the car's front view, which spans the content column
and bleeds off the bottom edge.

- **Type and drawings follow DESIGN.md:** Chakra Petch (`assets/fonts/chakra-petch`, loaded by
  `src/lib/fonts.ts`; the reel keeps the site's monospace stack), and the site's own drawings imported
  read-only from `../public/drawings` (`src/covers/drawings.ts`). Front view by default; the AE86 has
  only a side view.
- **Grid-continuity rail:** the dashed rule is drawn full-bleed (x 0 → 1080) at `RAIL_Y`
  (`src/covers/layout.ts`), pixel-identical on every card. Instagram's profile grid shows the centred
  ~1013×1350 window, so it runs edge-to-edge across neighbouring tiles. Never change `RAIL_Y` once
  covers are published.
- **Safe column:** everything car-specific stays inside x 84–1020 (the grid keeps x 34–1046).
- **Edits:** every field besides `slug` is an optional override (title, year, chip labels, view, drawing
  width, vertical offset, B/W photo inset). Tweak them live in Studio's props panel, then keep them in
  `src/covers/overrides.ts` so `npm run covers` reproduces the card.
- **Photo climax:** `photo: "photos/<file>.jpg"` (under `assets/`) adds a small desaturated, framed
  reference photo beside the commit stem. Off by default; the drawing-only card is complete on its own.

## Design rules

- Strict monochrome: `#FFFFFF` paper, `#000000` logo, `#666666` linework at 30–80 % opacity, `#2C2C2C` ink.
  No gradients, no raster images. `npm run palette-audit -- <frames…>` checks rendered frames pixel by pixel.
- Type: the site's `ui-monospace` stack. On Windows 11 it resolves to Cascadia Mono, which the
  layouts are calibrated for; on other machines it falls back to Consolas/Menlo and a few text
  alignments shift slightly.
- Chrome on Windows anti-aliases text with ClearType colour fringes; `remotion.config.ts` passes
  `--disable-lcd-text` so every pixel stays neutral grey.
