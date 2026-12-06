import { readFileSync } from "node:fs";

export interface LngLat {
  lng: number;
  lat: number;
}

export type ShapeType = "river" | "mountain";

export interface QuestionShape {
  questionId: number;
  type: ShapeType;
  coordinates: [number, number][];
}

const EARTH_RADIUS_KM = 6371;

const shapes = JSON.parse(
  readFileSync(
    new URL("./data/question-shapes.json", import.meta.url),
    "utf8",
  ),
) as QuestionShape[];

const shapesByQuestionId = new Map(
  shapes.map((shape) => [shape.questionId, shape]),
);

// Vrne geografsko obliko za posamezno vprašanje
export const getQuestionShape = (
  questionId: number,
): QuestionShape | undefined => shapesByQuestionId.get(questionId);

// Pretvori stopinje v radiane
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

// Normalizira razliko zemljepisne dolžine zaradi prehoda čez 180. poldnevnik
const normalizeLongitudeDifference = (difference: number) =>
  ((difference + 540) % 360) - 180;

// Izračuna razdaljo od točke do najbližje točke na odseku
const distanceToSegmentKm = (
  point: LngLat,
  start: LngLat,
  end: LngLat,
): number => {
  const latitudeRadians = toRadians(point.lat);
  const longitudeScale = Math.cos(latitudeRadians);

  const project = (coordinate: LngLat) => ({
    x:
      toRadians(
        normalizeLongitudeDifference(coordinate.lng - point.lng),
      ) *
      EARTH_RADIUS_KM *
      longitudeScale,
    y: toRadians(coordinate.lat - point.lat) * EARTH_RADIUS_KM,
  });

  const projectedStart = project(start);
  const projectedEnd = project(end);

  const segmentX = projectedEnd.x - projectedStart.x;
  const segmentY = projectedEnd.y - projectedStart.y;

  const segmentLengthSquared =
    segmentX * segmentX + segmentY * segmentY;

  if (segmentLengthSquared === 0) {
    return Math.hypot(projectedStart.x, projectedStart.y);
  }

  // Poiščemo najbližjo točko na odseku
  const projection =
    -(
      projectedStart.x * segmentX +
      projectedStart.y * segmentY
    ) / segmentLengthSquared;

  const t = Math.max(0, Math.min(1, projection));

  const nearestX = projectedStart.x + t * segmentX;
  const nearestY = projectedStart.y + t * segmentY;

  return Math.hypot(nearestX, nearestY);
};

// Izračuna najkrajšo razdaljo od odgovora do oblike, ki je lahko tudi ena točka
export const nearestDistanceToShapeKm = (
  answer: LngLat,
  coordinates: [number, number][],
): number => {
  if (coordinates.length === 0) {
    throw new Error("Geografska oblika mora vsebovati vsaj eno koordinato");
  }

  if (coordinates.length === 1) {
    const [lng, lat] = coordinates[0];
    return distanceToSegmentKm(answer, { lng, lat }, { lng, lat });
  }

  let minimumDistance = Number.POSITIVE_INFINITY;

  for (let index = 0; index < coordinates.length - 1; index++) {
    const start: LngLat = {
      lng: coordinates[index][0],
      lat: coordinates[index][1],
    };

    const end: LngLat = {
      lng: coordinates[index + 1][0],
      lat: coordinates[index + 1][1],
    };

    const distance = distanceToSegmentKm(answer, start, end);

    minimumDistance = Math.min(minimumDistance, distance);
  }

  return minimumDistance;
};