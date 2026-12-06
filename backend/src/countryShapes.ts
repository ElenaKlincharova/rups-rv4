// @ts-ignore Node.js types are not installed in this project.
import { readFileSync } from "node:fs";
import type { LngLat } from "./scoring.js";

type Ring = number[][];
type Polygon = Ring[];

interface GeoData {
  features: {
    properties: {
      name?: string;
      country?: string;
    };
    geometry:
      | { type: "Polygon"; coordinates: Polygon }
      | { type: "MultiPolygon"; coordinates: Polygon[] };
  }[];
}

const geoData: GeoData = JSON.parse(
  readFileSync(new URL("./data/world.geo.json", import.meta.url), "utf8"),
);

// Poenotimo zapise imen držav, tako da razlike v velikih in malih črkah, presledkih in diakritičnih znakih ne bodo onemogočile iskanja države
const normalizeCountryName = (country: string) =>
  country
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const shapes = new Map<string, Polygon[]>();

for (const { properties, geometry } of geoData.features) {
  const rawCountry = properties.name ?? properties.country;

  if (!rawCountry) {
    continue;
  }

  const country = rawCountry.includes("Cyprus")
    ? "Cyprus"
    : rawCountry;

  const key = normalizeCountryName(country);
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates]
      : geometry.coordinates;

  shapes.set(key, [...(shapes.get(key) ?? []), ...polygons]);
}

const countryPolygons = (country: string) => {
  const polygons = shapes.get(normalizeCountryName(country));

  if (!polygons) {
    throw new Error(
      `Država ${country} nima obrisa v world.geo.json`,
    );
  }

  return polygons;
};

export const hasCountryShape = (country: string) =>
  shapes.has(normalizeCountryName(country));

const isInsideRing = ({ lng, lat }: LngLat, ring: Ring) => {
  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [lngA, latA] = ring[i];
    const [lngB, latB] = ring[j];

    if (
      latA > lat !== latB > lat &&
      lng < ((lngB - lngA) * (lat - latA)) / (latB - latA) + lngA
    ) {
      inside = !inside;
    }
  }

  return inside;
};

export const isInsideCountry = (point: LngLat, country: string) =>
  countryPolygons(country).some(
    ([outer, ...holes]) =>
      isInsideRing(point, outer) &&
      !holes.some((hole) => isInsideRing(point, hole)),
  );

export const countryBorderPoints = (country: string): LngLat[] =>
  countryPolygons(country).flatMap((polygon) =>
    polygon.flatMap((ring) =>
      ring.map(([lng, lat]) => ({ lng, lat })),
    ),
  );

const distanceKm = (a: LngLat, b: LngLat) => {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;

  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) *
      Math.cos(rad(b.lat)) *
      Math.sin(dLng / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

// Vzorce vsakega odseka meje zajememo v razmikih približno 2 km
// S tem se izognemo merjenju zgolj do redko razporejenih točk v formatu GeoJSON, ki so lahko med seboj oddaljene več deset kilometrov
export const nearestCountryBoundaryDistance = (point: LngLat, country: string): number => {
  let nearest = Infinity;
  for (const polygon of countryPolygons(country)) {
    for (const ring of polygon) {
      for (let i = 1; i < ring.length; i++) {
        const [lngA, latA] = ring[i - 1];
        const [lngB, latB] = ring[i];
        const segmentLength = distanceKm({ lng: lngA, lat: latA }, { lng: lngB, lat: latB });
        const steps = Math.max(1, Math.ceil(segmentLength / 2));
        for (let step = 0; step <= steps; step++) {
          const t = step / steps;
          const candidate = { lng: lngA + (lngB - lngA) * t, lat: latA + (latB - latA) * t };
          nearest = Math.min(nearest, distanceKm(point, candidate));
        }
      }
    }
  }
  return nearest;
};
