/**
 * Labels for where a car's facts come from. How each fact was checked lives in the
 * dossier's `check` fields and in docs/content-review/, not on the page.
 */
import type { CarData } from "./archive";

export type Source = CarData["sources"][number];

export const SOURCE_KINDS: Record<NonNullable<Source["kind"]>, string> = {
  manufacturer: "Manufacturer",
  press: "Motoring press",
  "race-archive": "Race archive",
  reference: "Reference",
  database: "Spec database",
};
