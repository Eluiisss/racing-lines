/**
 * The prepared drawings and their READ-ONLY sources (paths relative to the site root, `..`).
 * Shared by prepare-svgs.mjs (the pipeline) and compare-originals.mjs (visual QA).
 */

export const LOGO = { out: "jl-logo.svg", src: "src/assets/jl-logo.svg" };

/**
 * view: "side" → wheel landmarks are measured; "engine" → engine-block landmark; shareBox: files
 * with the same key get one common viewBox (union of their contents) so they register when overlaid.
 */
export const JOBS = [
  { out: "cars/beetle-front.svg", src: "public/drawings/volkswagen-beetle/volkswagen-beetle-front.svg", view: "front" },
  { out: "cars/beetle-side.svg", src: "public/drawings/volkswagen-beetle/volkswagen-beetle.svg", view: "side" },
  { out: "cars/ae86-side.svg", src: "public/drawings/toyota-a86-trueno/toyota-a86-trueno.svg", view: "side" },
  { out: "cars/p207-side.svg", src: "public/drawings/peugeot-207-super-2000/peugeot-207-super-2000.svg", view: "side" },
  { out: "cars/fordgt-side.svg", src: "public/drawings/ford-gt/ford-gt.svg", view: "side" },
  { out: "cars/fordgt-v6-cover.svg", src: "public/drawings/ford-gt/v6-engine.svg", view: "engine", shareBox: "v6" },
  { out: "cars/fordgt-v6-internals.svg", src: "public/drawings/ford-gt/v6-engine-no-cover.svg", view: "engine", shareBox: "v6" },
  { out: "cars/valkyrie-side.svg", src: "public/drawings/aston-martin-valkyrie/aston-martin-valkyrie.svg", view: "side" },
  { out: "cars/valkyrie-front.svg", src: "public/drawings/aston-martin-valkyrie/aston-martin-valkyrie-front.svg", view: "front" },
  { out: "cars/beetle-rear.svg", src: "public/drawings/volkswagen-beetle/volkswagen-beetle-rear.svg", view: "rear" },
  { out: "cars/p207-front.svg", src: "public/drawings/peugeot-207-super-2000/peugeot-207-super-2000-front.svg", view: "front" },
  { out: "cars/p207-rear.svg", src: "public/drawings/peugeot-207-super-2000/peugeot-207-super-2000-rear.svg", view: "rear" },
  { out: "cars/fordgt-front.svg", src: "public/drawings/ford-gt/ford-gt-front.svg", view: "front" },
  { out: "cars/fordgt-rear.svg", src: "public/drawings/ford-gt/ford-gt-rear.svg", view: "rear" },
  { out: "cars/valkyrie-rear.svg", src: "public/drawings/aston-martin-valkyrie/aston-martin-valkyrie-rear.svg", view: "rear" },
];
