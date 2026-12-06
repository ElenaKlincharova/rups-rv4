import { readFileSync } from "node:fs";
import { normalizeMixedAnswer } from "../mixedGameLogic.js";
import type { NewQuestion } from "./schema.js";

const FIRST_QUESTION_ID = 11001;
const CONTINENTS = [
  "europe",
  "asia",
  "africa",
  "north-america",
  "south-america",
  "oceania",
] as const;

type HistoricalLandmark = {
  slug: string;
  name: string;
  aliases: string[];
  prompt: string;
  hint: string;
  fact: string;
  answerMode: "map" | "text";
  location: { lng: number; lat: number };
  continent: (typeof CONTINENTS)[number];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isContinent = (
  value: unknown,
): value is HistoricalLandmark["continent"] =>
  CONTINENTS.some((continent) => continent === value);

const parseLandmarks = (): HistoricalLandmark[] => {
  const parsed: unknown = JSON.parse(
    readFileSync(new URL("../data/historicalLandmarks.json", import.meta.url), "utf8"),
  );
  if (!Array.isArray(parsed)) {
    throw new TypeError("Historical landmarks data must be a JSON array.");
  }

  const slugs = new Set<string>();
  const landmarks = parsed.map((value, index): HistoricalLandmark => {
    if (!isRecord(value)) {
      throw new TypeError(`Historical landmark ${index + 1} must be an object.`);
    }

    const { slug, name, prompt, hint, fact, answerMode, location, continent } = value;
    if (
      typeof slug !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      slugs.has(slug)
    ) {
      throw new TypeError(`Historical landmark ${index + 1} has an invalid or duplicate slug.`);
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
      throw new TypeError(`Historical landmark "${slug}" needs a name, prompt, hint, and fact.`);
    }

    if (!Array.isArray(value.aliases) || !value.aliases.every((alias) => typeof alias === "string" && alias.trim())) {
      throw new TypeError(`Historical landmark "${slug}" needs an array of non-empty aliases.`);
    }

    if (
      answerMode !== "map" &&
      answerMode !== "text"
    ) {
      throw new TypeError(`Historical landmark "${slug}" has an invalid answerMode.`);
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
      throw new TypeError(`Historical landmark "${slug}" has invalid coordinates.`);
    }

    if (!isContinent(continent)) {
      throw new TypeError(`Historical landmark "${slug}" has an invalid continent.`);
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
      continent,
    };
  });

  const acceptedNames = new Map<string, string>();
  for (const landmark of landmarks) {
    for (const name of [landmark.name, ...landmark.aliases]) {
      const normalized = normalizeMixedAnswer(name);
      const existingSlug = acceptedNames.get(normalized);
      if (existingSlug && existingSlug !== landmark.slug) {
        throw new TypeError(`Historical landmark answer "${name}" conflicts with "${existingSlug}".`);
      }
      acceptedNames.set(normalized, landmark.slug);
    }
  }

  return landmarks;
};

const historicalLandmarks = parseLandmarks();

export const seedHistoricalLandmarkQuestions: NewQuestion[] = historicalLandmarks.map(
  (landmark, index) => ({
    id: FIRST_QUESTION_ID + index,
    category: "historical_landmarks",
    prompt: landmark.prompt,
    hint: landmark.hint,
    fact: landmark.fact,
    answer: landmark.name,
    aliases: landmark.aliases,
    lng: landmark.location.lng,
    lat: landmark.location.lat,
    country: null,
    continent: landmark.continent,
    answerType: landmark.answerMode === "map" ? "point" : "text",
    difficulty: 2,
    imageUrl: null,
  }),
);
