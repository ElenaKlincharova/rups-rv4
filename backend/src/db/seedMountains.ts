import { readFileSync } from "node:fs";
import { hasCountryShape } from "../countryShapes.js";
import { normalizeMixedAnswer } from "../mixedGameLogic.js";
import type { NewQuestion, QuestionShape } from "./schema.js";

const FIRST_QUESTION_ID = 14001;
const CONTINENTS: Record<string, NonNullable<NewQuestion["continent"]>> = {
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

type MountainQuestion = {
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

const parseMountains = (): MountainQuestion[] => {
  const parsed: unknown = JSON.parse(
    readFileSync(new URL("../data/mountains.json", import.meta.url), "utf8"),
  );
  if (!Array.isArray(parsed)) {
    throw new TypeError("Mountains data must be a JSON array.");
  }

  const slugs = new Set<string>();
  const mountains = parsed.map((value, index): MountainQuestion => {
    if (!isRecord(value)) {
      throw new TypeError(`Mountain question ${index + 1} must be an object.`);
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
      throw new TypeError(`Mountain question ${index + 1} has an invalid or duplicate slug.`);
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
      throw new TypeError(`Mountain question "${slug}" needs a name, prompt, hint, and fact.`);
    }

    if (
      !Array.isArray(value.aliases) ||
      !value.aliases.every((alias) => typeof alias === "string" && alias.trim())
    ) {
      throw new TypeError(`Mountain question "${slug}" needs an array of non-empty aliases.`);
    }

    if (answerMode !== "map" && answerMode !== "text") {
      throw new TypeError(`Mountain question "${slug}" has an invalid answerMode.`);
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
      throw new TypeError(`Mountain question "${slug}" has invalid representative coordinates.`);
    }

    const continentValue =
      typeof continent === "string" ? CONTINENTS[continent] : undefined;
    if (!continentValue) {
      throw new TypeError(`Mountain question "${slug}" has an invalid continent.`);
    }

    if (
      !isRecord(value.shape) ||
      value.shape.type !== "mountain" ||
      !Array.isArray(value.shape.coordinates) ||
      value.shape.coordinates.length < 1
    ) {
      throw new TypeError(`Mountain question "${slug}" needs at least one mountain coordinate.`);
    }

    const coordinates = value.shape.coordinates.map((point, coordinateIndex): [number, number] => {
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
        throw new TypeError(
          `Mountain question "${slug}" has an invalid coordinate at index ${coordinateIndex}.`,
        );
      }
      return [point[0], point[1]];
    });

    const countries = value.countries;
    if (
      (coordinates.length > 1 || countries !== undefined) &&
      !isValidCountryList(countries)
    ) {
      throw new TypeError(
        `Mountain range "${slug}" needs valid countries from world.geo.json.`,
      );
    }

    if (
      typeof toleranceKm !== "number" ||
      !Number.isFinite(toleranceKm) ||
      toleranceKm <= 0
    ) {
      throw new TypeError(`Mountain question "${slug}" has an invalid toleranceKm.`);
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

    const shape: QuestionShape = {
      type: "mountain",
      coordinates,
      toleranceKm,
    };
    if (countries !== undefined) {
      shape.countries = countries;
    }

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
      shape,
    };
  });

  const acceptedNames = new Map<string, string>();
  for (const mountain of mountains) {
    for (const name of [mountain.name, ...mountain.aliases]) {
      const normalized = normalizeMixedAnswer(name);
      const existingSlug = acceptedNames.get(normalized);
      if (existingSlug && existingSlug !== mountain.slug) {
        throw new TypeError(`Mountain answer "${name}" conflicts with "${existingSlug}".`);
      }
      acceptedNames.set(normalized, mountain.slug);
    }
  }

  return mountains;
};

export const seedMountainQuestions: NewQuestion[] = parseMountains().map(
  (mountain, index) => ({
    id: FIRST_QUESTION_ID + index,
    category: "mountains",
    prompt: mountain.prompt,
    hint: mountain.hint,
    fact: mountain.fact,
    answer: mountain.name,
    aliases: mountain.aliases,
    lng: mountain.location.lng,
    lat: mountain.location.lat,
    country: null,
    continent: mountain.continent,
    answerType: mountain.answerMode === "map" ? "point" : "text",
    shape: mountain.shape,
    difficulty: 2,
    imageUrl: null,
  }),
);
