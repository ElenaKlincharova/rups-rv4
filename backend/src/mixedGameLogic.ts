import type { Correctness, LngLat } from "./scoring.js";
import { isInsideCountry, nearestCountryBoundaryDistance } from "./countryShapes.js";
import { nearestDistanceToShapeKm } from "./featureShapes.js";

const LANDMARK_FULL_CREDIT_DISTANCE_KM = 60;
const LANDMARK_PARTIAL_CREDIT_DISTANCE_KM = 240;
const LANDMARK_DISTANCE_FALLOFF_KM = 600;
const COUNTRY_PARTIAL_DISTANCE_KM = 250;
const COUNTRY_DISTANCE_FALLOFF_KM = 600;
const SHAPE_PARTIAL_TOLERANCE_FACTOR = 4;
const SHAPE_DISTANCE_FALLOFF_KM = 600;
const MAX_POINTS = 1000;

export const normalizeMixedAnswer = (answer: string) =>
  answer
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

export const scoreHistoricalLandmarkLocation = (answer: LngLat, correct: LngLat) => {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDifference = radians(correct.lat - answer.lat);
  const longitudeDifference = radians(correct.lng - answer.lng);
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(radians(answer.lat)) *
      Math.cos(radians(correct.lat)) *
      Math.sin(longitudeDifference / 2) ** 2;
  const clampedHaversine = Math.min(1, haversine);
  const distanceKm =
    6371 *
    2 *
    Math.atan2(Math.sqrt(clampedHaversine), Math.sqrt(1 - clampedHaversine));
  const correctness: Correctness =
    distanceKm <= LANDMARK_FULL_CREDIT_DISTANCE_KM
      ? "yes"
      : distanceKm <= LANDMARK_PARTIAL_CREDIT_DISTANCE_KM
        ? "partially"
        : "no";
  const points =
    distanceKm <= LANDMARK_FULL_CREDIT_DISTANCE_KM
      ? MAX_POINTS
      : Math.round(
          MAX_POINTS *
            Math.exp(
              -(distanceKm - LANDMARK_FULL_CREDIT_DISTANCE_KM) /
                LANDMARK_DISTANCE_FALLOFF_KM,
            ),
        );

  return { distanceKm, correctness, points };
};

export const scoreGeopoliticsCountry = (answer: LngLat, country: string) => {
  if (isInsideCountry(answer, country)) {
    return { distanceKm: 0, correctness: "yes" as const, points: MAX_POINTS };
  }

  const distanceKm = nearestCountryBoundaryDistance(answer, country);
  const correctness: Correctness =
    distanceKm <= COUNTRY_PARTIAL_DISTANCE_KM ? "partially" : "no";
  const points = Math.round(
    MAX_POINTS * Math.exp(-distanceKm / COUNTRY_DISTANCE_FALLOFF_KM),
  );
  return { distanceKm, correctness, points };
};

export const scoreMixedShapeAnswer = (
  answer: LngLat,
  shape: { coordinates: [number, number][]; toleranceKm: number },
) => {
  const distanceKm = nearestDistanceToShapeKm(answer, shape.coordinates);
  const correctness: Correctness =
    distanceKm <= shape.toleranceKm
      ? "yes"
      : distanceKm <= shape.toleranceKm * SHAPE_PARTIAL_TOLERANCE_FACTOR
        ? "partially"
        : "no";
  const points =
    distanceKm <= shape.toleranceKm
      ? MAX_POINTS
      : Math.round(
          MAX_POINTS *
            Math.exp(
              -(distanceKm - shape.toleranceKm) / SHAPE_DISTANCE_FALLOFF_KM,
            ),
        );
  return { distanceKm, correctness, points };
};

export const scoreMapFeatureAnswer = (
  answer: LngLat,
  shape: {
    coordinates: [number, number][];
    toleranceKm: number;
    countries?: string[];
  },
) => {
  if (shape.countries?.some((country) => isInsideCountry(answer, country))) {
    return { distanceKm: 0, correctness: "yes" as const, points: MAX_POINTS };
  }

  return scoreMixedShapeAnswer(answer, shape);
};
