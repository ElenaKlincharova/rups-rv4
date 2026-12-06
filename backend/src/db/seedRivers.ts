import { readFileSync } from "node:fs";
import { hasCountryShape } from "../countryShapes.js";
import { normalizeMixedAnswer } from "../mixedGameLogic.js";
import type { NewQuestion, QuestionShape } from "./schema.js";

const FIRST_QUESTION_ID = 13001;
const CONTINENTS: Record<string, NewQuestion["continent"]> = {
  Evropa: "europe",
  Afrika: "africa",
  "Južna Amerika": "south-america",
  "Severna Amerika": "north-america",
  Azija: "asia",
  Oceanija: "oceania",
  europe: "europe",
  africa: "africa",
  "south-america": "south-america",
  "north-america": "north-america",
  asia: "asia",
  oceania: "oceania",
};

type RiverQuestion = {
  slug: string;
  name: string;
  aliases: string[];
  prompt: string;
  hint: string;
  fact: string;
  answerMode: "map" | "text";
  location: { lng: number; lat: number };
  continent: NonNullable<NewQuestion["continent"]>;
  shape: QuestionShape;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isValidCountryList = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every(
    (country) =>
      typeof country === "string" &&
      Boolean(country.trim()) &&
      hasCountryShape(country),
  );

const parseRivers = (): RiverQuestion[] => {
  const parsed: unknown = JSON.parse(
    readFileSync(new URL("../data/rivers.json", import.meta.url), "utf8"),
  );
  if (!Array.isArray(parsed)) {
    throw new TypeError("Rivers data must be a JSON array.");
  }

  const slugs = new Set<string>();
  const rivers = parsed.map((value, index): RiverQuestion => {
    if (!isRecord(value)) {
      throw new TypeError(`River question ${index + 1} must be an object.`);
    }

    const {
      slug,
      name,
      prompt,
      hint,
      fact,
      answerMode,
      location,
      continent,
      toleranceKm,
    } = value;
    if (
      typeof slug !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      slugs.has(slug)
    ) {
      throw new TypeError(`River question ${index + 1} has an invalid or duplicate slug.`);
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
      throw new TypeError(`River question "${slug}" needs a name, prompt, hint, and fact.`);
    }

    if (
      !Array.isArray(value.aliases) ||
      !value.aliases.every((alias) => typeof alias === "string" && alias.trim())
    ) {
      throw new TypeError(`River question "${slug}" needs an array of non-empty aliases.`);
    }

    if (answerMode !== "map" && answerMode !== "text") {
      throw new TypeError(`River question "${slug}" has an invalid answerMode.`);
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
      throw new TypeError(`River question "${slug}" has invalid representative coordinates.`);
    }

    const continentValue =
      typeof continent === "string" ? CONTINENTS[continent] : undefined;
    if (!continentValue) {
      throw new TypeError(`River question "${slug}" has an invalid continent.`);
    }

    const countries = value.countries;
    if (!isValidCountryList(countries)) {
      throw new TypeError(`River question "${slug}" needs valid countries from world.geo.json.`);
    }

    if (
      !isRecord(value.shape) ||
      value.shape.type !== "river" ||
      !Array.isArray(value.shape.coordinates) ||
      value.shape.coordinates.length < 2
    ) {
      throw new TypeError(`River question "${slug}" needs a river line with at least two coordinates.`);
    }

    const coordinates = value.shape.coordinates.map((point, index): [number, number] => {
      if (
        !Array.isArray(point) ||
        point.length !== 2 ||
        typeof point[0] !== "number" ||
        !Number.isFinite(point[0]) ||
        Math.abs(point[0]) > 180 ||
        typeof point[1] !== "number" ||
        !Number.isFinite(point[1]) ||
        Math.abs(point[1]) > 90
      ) {
        throw new TypeError(`River question "${slug}" has an invalid coordinate at index ${index}.`);
      }
      return [point[0], point[1]];
    });

    if (
      typeof toleranceKm !== "number" ||
      !Number.isFinite(toleranceKm) ||
      toleranceKm <= 0
    ) {
      throw new TypeError(`River question "${slug}" has an invalid toleranceKm.`);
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

    return {
      slug,
      name,
      aliases,
      prompt,
      hint,
      fact,
      answerMode,
      location: { lng: location.lng, lat: location.lat },
      continent: continentValue,
      shape: {
        type: "river",
        coordinates,
        toleranceKm,
        countries,
      },
    };
  });

  const acceptedNames = new Map<string, string>();
  for (const river of rivers) {
    for (const name of [river.name, ...river.aliases]) {
      const normalized = normalizeMixedAnswer(name);
      const existingSlug = acceptedNames.get(normalized);
      if (existingSlug && existingSlug !== river.slug) {
        throw new TypeError(`River answer "${name}" conflicts with "${existingSlug}".`);
      }
      acceptedNames.set(normalized, river.slug);
    }
  }

  return rivers;
};

export const seedRiverQuestions: NewQuestion[] = parseRivers().map(
  (river, index) => ({
    id: FIRST_QUESTION_ID + index,
    category: "rivers",
    prompt: river.prompt,
    hint: river.hint,
    fact: river.fact,
    answer: river.name,
    aliases: river.aliases,
    lng: river.location.lng,
    lat: river.location.lat,
    country: null,
    continent: river.continent,
    answerType: river.answerMode === "map" ? "point" : "text",
    shape: river.shape,
    difficulty: 2,
    imageUrl: null,
  }),
);
