import { isInsideCountry, nearestCountryBoundaryDistance } from "./countryShapes.js";
import { nearestDistanceToShapeKm } from "./featureShapes.js";

export interface LngLat {
  lng: number;
  lat: number;
}

export type Correctness = "yes" | "partially" | "no";

export const MAX_POINTS = 1000;

// Pragovi za ugibanje točne lokacije (npr. mesta)
const LOCATION_FULL_POINTS_DISTANCE = 50;
const LOCATION_FALLOFF_DISTANCE = 3000;

// Pragovi za oddaljenost od meje pravilne države
const COUNTRY_YES_DISTANCE = 100;
const COUNTRY_PARTIAL_DISTANCE = 500;
const COUNTRY_FALLOFF_DISTANCE = 1500;

const distanceInKilometers = (first: LngLat, second: LngLat) => {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDifference = radians(second.lat - first.lat);
  const longitudeDifference = radians(second.lng - first.lng);

  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(radians(first.lat)) *
      Math.cos(radians(second.lat)) *
      Math.sin(longitudeDifference / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
};

// Točke za ugibanje točne lokacije po razdalji
export const pointsForDistance = (distanceKm: number) =>
  distanceKm <= LOCATION_FULL_POINTS_DISTANCE
    ? MAX_POINTS
    : Math.round(
        MAX_POINTS *
          Math.exp(
            -(distanceKm - LOCATION_FULL_POINTS_DISTANCE) /
              LOCATION_FALLOFF_DISTANCE,
          ),
      );

// Točke za ugibanje države glede na oddaljenost od njene meje
const pointsForCountryDistance = (distanceKm: number) =>
  Math.round(
    MAX_POINTS * Math.exp(-distanceKm / COUNTRY_FALLOFF_DISTANCE),
  );

const correctnessForLocationDistance = (
  distanceKm: number,
): Correctness =>
  distanceKm <= 100
    ? "yes"
    : distanceKm <= 1000
      ? "partially"
      : "no";

const correctnessForCountryDistance = (
  distanceKm: number,
): Correctness =>
  distanceKm <= COUNTRY_YES_DISTANCE
    ? "yes"
    : distanceKm <= COUNTRY_PARTIAL_DISTANCE
      ? "partially"
      : "no";

const resultForLocationDistance = (distanceKm: number) => ({
  distanceKm,
  correctness: correctnessForLocationDistance(distanceKm),
  points: pointsForDistance(distanceKm),
});

const resultForCountryDistance = (distanceKm: number) => ({
  distanceKm,
  correctness: correctnessForCountryDistance(distanceKm),
  points: pointsForCountryDistance(distanceKm),
});

export const scoreAnswer = (
  answer: LngLat,
  correctAnswer: LngLat,
) =>
  resultForLocationDistance(
    distanceInKilometers(answer, correctAnswer),
  );

// Točke za odgovor glede na oddaljenost od linije reke ali gorovja
export const scoreShapeAnswer = (
  answer: LngLat,
  coordinates: [number, number][],
) =>
  resultForLocationDistance(
    nearestDistanceToShapeKm(answer, coordinates),
  );

export const scoreCountryAnswer = (
  answer: LngLat,
  _correctAnswer: LngLat,
  country: string,
) => {
  if (isInsideCountry(answer, country)) {
    return {
      distanceKm: 0,
      correctness: "yes" as const,
      points: MAX_POINTS,
    };
  }

  return resultForCountryDistance(
    nearestCountryBoundaryDistance(answer, country),
  );
};
