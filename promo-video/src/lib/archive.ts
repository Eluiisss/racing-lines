/**
 * The live archive, oldest first, as published in ../src/content/cars/*.json.
 * Only facts that exist in those records are used on screen.
 */

export type ArchiveCar = {
  slug: string;
  make: string;
  model: string;
  year: number;
  country: string;
  countryCode: string;
  designation: string;
  /** Number of line-drawing views on the car's page (side / front / rear). */
  views: number;
  /** Car page has the interactive X-ray engine cutaway. */
  xray: boolean;
  propulsion: string;
  engine: string;
  power: string;
  layout: string;
  transmission?: string;
  topSpeed?: string;
  revLimit?: string;
  length?: string;
  width?: string;
  height?: string;
  wheelbase?: string;
};

export const ARCHIVE: ArchiveCar[] = [
  {
    slug: "volkswagen-beetle-1963",
    make: "Volkswagen",
    model: "Beetle",
    year: 1963,
    country: "Germany",
    countryCode: "DE",
    designation: "Type 1 · 1200",
    views: 2,
    xray: false,
    propulsion: "Naturally aspirated",
    engine: "1,192 cc air-cooled flat-four",
    power: "34 PS at 3,600 rpm",
    layout: "Rear-engine, rear-wheel drive",
    transmission: "4-speed manual",
    topSpeed: "115 km/h",
    length: "4,070 mm",
    width: "1,540 mm",
    height: "1,500 mm",
    wheelbase: "2,400 mm",
  },
  {
    slug: "toyota-sprinter-trueno-ae86",
    make: "Toyota",
    model: "Sprinter Trueno",
    year: 1983,
    country: "Japan",
    countryCode: "JP",
    designation: "AE86 · GT-APEX 3-door",
    views: 1,
    xray: false,
    propulsion: "Naturally aspirated",
    engine: "4A-GE 1,587 cc inline-4, DOHC 16-valve",
    power: "130 PS at 6,600 rpm",
    layout: "Front-engine, rear-wheel drive",
    transmission: "5-speed manual",
    length: "4,205 mm",
    width: "1,625 mm",
    height: "1,335 mm",
    wheelbase: "2,400 mm",
  },
  {
    slug: "peugeot-207-super-2000",
    make: "Peugeot",
    model: "207 Super 2000",
    year: 2007,
    country: "France",
    countryCode: "FR",
    designation: "Group S2000 rally car",
    views: 3,
    xray: false,
    propulsion: "Naturally aspirated",
    engine: "2.0-litre inline-4, 16 valves",
    power: "280 hp",
    layout: "Front-engine, four-wheel drive",
    transmission: "6-speed sequential",
  },
  {
    slug: "ford-gt-2017",
    make: "Ford",
    model: "GT",
    year: 2017,
    country: "United States",
    countryCode: "US",
    designation: "Second generation",
    views: 3,
    xray: true,
    propulsion: "Turbocharged",
    engine: "3.5-litre twin-turbo EcoBoost V6",
    power: "647 hp at 6,250 rpm",
    layout: "Mid-engine, rear-wheel drive",
    transmission: "7-speed dual-clutch",
    topSpeed: "347 km/h",
    length: "4,763 mm",
    width: "2,004 mm",
    height: "1,110 mm",
    wheelbase: "2,710 mm",
  },
  {
    slug: "aston-martin-valkyrie-amr-pro",
    make: "Aston Martin",
    model: "Valkyrie AMR Pro",
    year: 2021,
    country: "United Kingdom",
    countryCode: "GB",
    designation: "Track-only",
    views: 3,
    xray: false,
    propulsion: "Naturally aspirated",
    engine: "Cosworth 6.5-litre V12",
    power: "Approx. 1,000 bhp",
    layout: "Mid-engine, rear-wheel drive",
    revLimit: "11,000 rpm",
  },
];

export const carBySlug = (slug: string): ArchiveCar => {
  const car = ARCHIVE.find((c) => c.slug === slug);
  if (!car) {
    throw new Error(`Unknown car slug: ${slug}`);
  }
  return car;
};

export const kebab = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Same 7-char "commit hash" as the site (FNV-1a over the slug). e.g. ford-gt-2017 → 2bcd119 */
export const commitHash = (slug: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 7);
};

/** Same conventional-commit message as the site's timeline cards. */
export const commitMessage = (car: ArchiveCar) => `feat(${kebab(car.make)}): add ${car.model}`;

export const ARCHIVE_SPAN = { from: 1963, to: 2021 } as const;
