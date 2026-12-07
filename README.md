# Racing Lines

A public automotive museum for original vehicle drawings and factual, rights-conscious car records. The initial implementation is a static Astro site with React available for interactive components; visitor accounts and social features are out of scope for this first milestone.

## Requirements

- Node.js `22.23.4` or newer (the version in `.node-version` is the project baseline)
- npm `9.6.5` or newer

## Local development

```sh
npm install
npm run dev
```

Useful commands:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Astro development server |
| `npm run check` | Run Astro and TypeScript diagnostics |
| `npm run build` | Create the static production site in `dist/` |
| `npm run preview` | Preview the production build locally |

Car records are JSON files validated by the Astro content collection. Follow [the car content guide](./docs/car-content.md) to add records and original SVG drawings.

## Public deployment on Cloudflare Workers

Step-by-step guide (Spanish): [docs/despliegue-cloudflare.md](./docs/despliegue-cloudflare.md).

The site is served as Cloudflare Workers static assets, configured in [`wrangler.jsonc`](./wrangler.jsonc). There is no Worker script, so every request is a static asset request, which the free plan does not bill or cap. The site uses Astro's static output and does not need the Cloudflare SSR adapter.

| Command | Purpose |
| --- | --- |
| `npm run cf:preview` | Build, then serve `dist/` locally through Wrangler (same routing and headers as production) |
| `npm run deploy` | Build, then upload `dist/` to Cloudflare |

First deploy from this machine:

1. Run `npx wrangler login` and authorise Wrangler in the browser with your Cloudflare account.
2. Run `npm run deploy`. Wrangler prints the public `https://racing-lines.<subdomain>.workers.dev` address.
3. Optional: attach a custom domain in the Cloudflare dashboard (Workers & Pages → racing-lines → Settings → Domains & Routes).

Deploying on every push instead: in the dashboard, connect the GitHub repository to the `racing-lines` Worker (Settings → Builds), with build command `npm run build`, deploy command `npx wrangler deploy` and `NODE_VERSION` set to `22.23.4` or newer.

What gets served:

- `public/_headers` sets cache rules: hashed `/_astro/*` bundles are cached for a year, reels and drawings for a day.
- `public/.assetsignore` keeps `public/videos/` (the 9:16 Instagram reels rendered by promo-video) out of the upload; the site only uses `public/reels/`.
- Limits to keep in mind on the free plan: 25 MiB per file and 20,000 files per deployment. Move large video to R2 if a file ever gets near that size.

Future accounts, comments, posts, or other social features will need a separate backend, storage, and moderation design.

## Design handoff

The [Home Figma design](https://www.figma.com/design/ziA7SeVeTvfIynGGz4wDec/Racing-Lines?node-id=602-2272) is the reference draft for Home; the implementation adapts it rather than matching it 1:1. The written brief is [DESIGN.md](./DESIGN.md).

## Brand logos

Drop a monochrome SVG at `public/brands/<make-in-kebab-case>.svg` (for example `public/brands/aston-martin.svg`) and it replaces the typographic brand plate on cards, the model index and car pages automatically. Only use logo files you are cleared to use.

## Logo and fonts

The JL logo lives in `src/assets/jl-logo.svg`. The header inlines it, and `/favicon.svg` is generated from the same file at build time, so replacing that one file updates both.

The site currently uses the system monospace stack (`--font` in `src/styles/global.css`). To bring back Chakra Petch, add it under `fonts` in `astro.config.mjs` with `fontProviders.google()` and render `<Font>` in the layout; on a network that re-signs TLS traffic, build with `NODE_OPTIONS=--use-system-ca`.
