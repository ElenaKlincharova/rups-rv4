import { continent } from "./db/schema.js";

export type Continent = (typeof continent.enumValues)[number];

// Celina, ki jo igralec izbere pred igro. Brez celine (undefined ali null) igra izbira iz vsega sveta.
export const parseContinentFilter = (value: unknown): { ok: true; continent?: Continent } | { ok: false } => {
  if (value === undefined || value === null) return { ok: true };
  if (typeof value === "string" && (continent.enumValues as readonly string[]).includes(value)) {
    return { ok: true, continent: value as Continent };
  }
  return { ok: false };
};

export const continentFilterError = `Polje continent mora biti ena od vrednosti: ${continent.enumValues.join(", ")}`;
export const noQuestionsForContinentError = "Za izbrano celino v tem načinu igre še ni dovolj vprašanj";