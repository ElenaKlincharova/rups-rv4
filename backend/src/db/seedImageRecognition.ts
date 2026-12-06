import { existsSync, readFileSync } from "node:fs";
import { isInsideCountry } from "../countryShapes.js";
import { normalizeMixedAnswer } from "../mixedGameLogic.js";
import type { NewQuestion } from "./schema.js";

const FIRST_QUESTION_ID = 15001;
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

type ImageRecognitionQuestion = {
  slug: string;
  name: string;
  aliases: string[];
  prompt: string;
  hint: string;
  fact: string;
  answerMode: "map" | "text";
  location: { lng: number; lat: number };
  continent: NonNullable<NewQuestion["continent"]>;
  imageUrl: string;
  imageAlt: string;
  country: string | null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isLngLat = (
  value: unknown,
): value is { lng: number; lat: number } =>
  isRecord(value) &&
  typeof value.lng === "number" &&
  Number.isFinite(value.lng) &&
  Math.abs(value.lng) <= 180 &&
  typeof value.lat === "number" &&
  Number.isFinite(value.lat) &&
  Math.abs(value.lat) <= 90;

const parseImageRecognitionQuestions = (): ImageRecognitionQuestion[] => {
  const parsed: unknown = JSON.parse(
    readFileSync(
      new URL("../data/imageRecognition.json", import.meta.url),
      "utf8",
    ),
  );
  if (!Array.isArray(parsed)) {
    throw new TypeError("Image recognition data must be a JSON array.");
  }

  const slugs = new Set<string>();
  const questions = parsed.map((value, index): ImageRecognitionQuestion => {
    if (!isRecord(value)) {
      throw new TypeError(`Image-recognition question ${index + 1} must be an object.`);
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
      imageUrl,
      imageAlt,
      country,
    } = value;
    if (
      typeof slug !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      slugs.has(slug)
    ) {
      throw new TypeError(
        `Image-recognition question ${index + 1} has an invalid or duplicate slug.`,
      );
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
      throw new TypeError(
        `Image-recognition question "${slug}" needs a name, prompt, hint, and fact.`,
      );
    }

    if (
      !Array.isArray(value.aliases) ||
      !value.aliases.every((alias) => typeof alias === "string" && alias.trim())
    ) {
      throw new TypeError(
        `Image-recognition question "${slug}" needs an array of non-empty aliases.`,
      );
    }

    if (answerMode !== "map" && answerMode !== "text") {
      throw new TypeError(
        `Image-recognition question "${slug}" has an invalid answerMode.`,
      );
    }

    if (!isLngLat(location)) {
      throw new TypeError(
        `Image-recognition question "${slug}" has invalid coordinates.`,
      );
    }

    const continentValue =
      typeof continent === "string" ? CONTINENTS[continent] : undefined;
    if (!continentValue) {
      throw new TypeError(
        `Image-recognition question "${slug}" has an invalid continent.`,
      );
    }

    if (
      typeof imageUrl !== "string" ||
      !/^\/questions\/[a-z0-9-]+\.(?:jpg|jpeg|png|webp|svg)$/i.test(imageUrl) ||
      !existsSync(
        new URL(`../questions/${imageUrl.slice("/questions/".length)}`, import.meta.url),
      ) ||
      typeof imageAlt !== "string" ||
      !imageAlt.trim()
    ) {
      throw new TypeError(
        `Image-recognition question "${slug}" needs an existing local image and alt text.`,
      );
    }

    let countryName: string | null = null;
    if (country !== undefined) {
      if (typeof country !== "string" || !country.trim()) {
        throw new TypeError(
          `Image-recognition question "${slug}" has an invalid country.`,
        );
      }
      countryName = country;
      if (answerMode !== "map" || !isInsideCountry(location, countryName)) {
        throw new TypeError(
          `Image-recognition question "${slug}" has a country outside its map answer.`,
        );
      }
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
      imageUrl,
      imageAlt,
      country: countryName,
    };
  });

  const acceptedNames = new Map<string, string>();
  for (const question of questions) {
    for (const name of [question.name, ...question.aliases]) {
      const normalized = normalizeMixedAnswer(name);
      const existingSlug = acceptedNames.get(normalized);
      if (existingSlug && existingSlug !== question.slug) {
        throw new TypeError(
          `Image-recognition answer "${name}" conflicts with "${existingSlug}".`,
        );
      }
      acceptedNames.set(normalized, question.slug);
    }
  }

  return questions;
};

export const seedImageRecognitionQuestions: NewQuestion[] =
  parseImageRecognitionQuestions().map((question, index) => ({
    id: FIRST_QUESTION_ID + index,
    category: "image_recognition",
    prompt: question.prompt,
    hint: question.hint,
    fact: question.fact,
    answer: question.name,
    aliases: question.aliases,
    lng: question.location.lng,
    lat: question.location.lat,
    country: question.country,
    continent: question.continent,
    answerType:
      question.answerMode === "text"
        ? "text"
        : question.country
          ? "country"
          : "point",
    difficulty: 2,
    imageUrl: question.imageUrl,
    imageAlt: question.imageAlt,
  }));
