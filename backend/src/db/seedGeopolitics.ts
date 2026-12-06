import { readFileSync } from "node:fs";
import { isInsideCountry } from "../countryShapes.js";
import { normalizeMixedAnswer } from "../mixedGameLogic.js";
import type { NewQuestion } from "./schema.js";

const FIRST_QUESTION_ID = 12001;
const CONTINENTS = [
  "europe",
  "asia",
  "africa",
  "north-america",
  "south-america",
  "oceania",
] as const;

type GeopoliticsQuestion = {
  slug: string;
  name: string;
  aliases: string[];
  prompt: string;
  hint: string;
  fact: string;
  answerMode: "map" | "text";
  location: { lng: number; lat: number };
  country: string;
  continent: (typeof CONTINENTS)[number];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isContinent = (
  value: unknown,
): value is GeopoliticsQuestion["continent"] =>
  CONTINENTS.some((continent) => continent === value);

const parseGeopolitics = (): GeopoliticsQuestion[] => {
  const parsed: unknown = JSON.parse(
    readFileSync(new URL("../data/geopolitics.json", import.meta.url), "utf8"),
  );
  if (!Array.isArray(parsed)) {
    throw new TypeError("Geopolitics data must be a JSON array.");
  }

  const slugs = new Set<string>();
  const questions = parsed.map((value, index): GeopoliticsQuestion => {
    if (!isRecord(value)) {
      throw new TypeError(`Geopolitics question ${index + 1} must be an object.`);
    }

    const {
      slug,
      name,
      prompt,
      hint,
      fact,
      answerMode,
      location,
      country,
      continent,
    } = value;
    if (
      typeof slug !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      slugs.has(slug)
    ) {
      throw new TypeError(`Geopolitics question ${index + 1} has an invalid or duplicate slug.`);
    }
    slugs.add(slug);

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof prompt !== "string" ||
      !prompt.trim() ||
      typeof hint !== "string" ||
      !hint.trim() ||
      typeof fact !== "string" ||
      !fact.trim()
    ) {
      throw new TypeError(`Geopolitics question "${slug}" needs a name, prompt, hint, and fact.`);
    }

    if (
      !Array.isArray(value.aliases) ||
      !value.aliases.every((alias) => typeof alias === "string" && alias.trim())
    ) {
      throw new TypeError(`Geopolitics question "${slug}" needs an array of non-empty aliases.`);
    }

    if (answerMode !== "map" && answerMode !== "text") {
      throw new TypeError(`Geopolitics question "${slug}" has an invalid answerMode.`);
    }

    if (
      !isRecord(location) ||
      typeof location.lng !== "number" ||
      !Number.isFinite(location.lng) ||
      Math.abs(location.lng) > 180 ||
      typeof location.lat !== "number" ||
      !Number.isFinite(location.lat) ||
      Math.abs(location.lat) > 90
    ) {
      throw new TypeError(`Geopolitics question "${slug}" has invalid coordinates.`);
    }

    if (typeof country !== "string" || !country.trim()) {
      throw new TypeError(`Geopolitics question "${slug}" needs a GeoJSON country name.`);
    }
    if (!isContinent(continent)) {
      throw new TypeError(`Geopolitics question "${slug}" has an invalid continent.`);
    }

    const acceptedNames = new Set([normalizeMixedAnswer(name)]);
    const aliases = value.aliases.filter((alias): alias is string => {
      const normalized = normalizeMixedAnswer(alias);
      if (!normalized || acceptedNames.has(normalized)) {
        return false;
      }
      acceptedNames.add(normalized);
      return true;
    });

    const record: GeopoliticsQuestion = {
      slug,
      name,
      aliases,
      prompt,
      hint,
      fact,
      answerMode,
      location: { lng: location.lng, lat: location.lat },
      country,
      continent,
    };

    if (!isInsideCountry(record.location, country)) {
      throw new TypeError(
        `Geopolitics question "${slug}" has a location outside "${country}".`,
      );
    }

    return record;
  });

  const acceptedNames = new Map<string, string>();
  for (const question of questions) {
    for (const name of [question.name, ...question.aliases]) {
      const normalized = normalizeMixedAnswer(name);
      const existingSlug = acceptedNames.get(normalized);
      if (existingSlug && existingSlug !== question.slug) {
        throw new TypeError(`Geopolitics answer "${name}" conflicts with "${existingSlug}".`);
      }
      acceptedNames.set(normalized, question.slug);
    }
  }

  return questions;
};

export const seedGeopoliticsQuestions: NewQuestion[] = parseGeopolitics().map(
  (question, index) => ({
    id: FIRST_QUESTION_ID + index,
    category: "geopolitics",
    prompt: question.prompt,
    hint: question.hint,
    fact: question.fact,
    answer: question.name,
    aliases: question.aliases,
    lng: question.location.lng,
    lat: question.location.lat,
    country: question.country,
    continent: question.continent,
    answerType: question.answerMode === "map" ? "country" : "text",
    difficulty: 2,
    imageUrl: null,
  }),
);
