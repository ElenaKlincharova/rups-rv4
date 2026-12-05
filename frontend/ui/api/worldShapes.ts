import type { Geometry, Position } from 'geojson';
import worldGeoData from './world.geo.json';
import type { LngLat } from './types';

type Ring = Position[];
type Polygon = Ring[];

const polygonCache = new Map<string, Polygon[]>();

const countryPolygons = (country: string): Polygon[] => {
  const cached = polygonCache.get(country);
  if (cached) return cached;

  const polygons: Polygon[] = [];
  for (const feature of worldGeoData.features) {
    if (feature.properties?.country !== country) continue;
    const geometry = feature.geometry as Geometry;
    if (geometry.type === 'Polygon') polygons.push(geometry.coordinates as Polygon);
    else if (geometry.type === 'MultiPolygon') polygons.push(...(geometry.coordinates as Polygon[]));
  }

  if (polygons.length === 0) {
    throw new Error(`Country "${country}" not found in world.geo.json`);
  }
  polygonCache.set(country, polygons);
  return polygons;
};

const isInsideRing = (point: LngLat, ring: Ring): boolean => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [lngA, latA] = ring[i];
    const [lngB, latB] = ring[j];
    if ((latA > point.lat) !== (latB > point.lat) && point.lng < ((lngB - lngA) * (point.lat - latA)) / (latB - latA) + lngA) {
      inside = !inside;
    }
  }
  return inside;
};

export const isInsideWorldCountry = (point: LngLat, country: string): boolean =>
  countryPolygons(country).some(
    ([outer, ...holes]) => isInsideRing(point, outer) && !holes.some((hole) => isInsideRing(point, hole)),
  );

export const distanceKm = (a: LngLat, b: LngLat): number => {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

export const nearestWorldBoundaryDistance = (point: LngLat, country: string): number => {
  let nearest = Infinity;
  for (const polygon of countryPolygons(country)) {
    for (const ring of polygon) {
      for (let i = 1; i < ring.length; i++) {
        const [lngA, latA] = ring[i - 1];
        const [lngB, latB] = ring[i];
        const length = distanceKm({ lng: lngA, lat: latA }, { lng: lngB, lat: latB });
        const steps = Math.max(1, Math.ceil(length / 25));
        for (let step = 0; step <= steps; step++) {
          const t = step / steps;
          nearest = Math.min(nearest, distanceKm(point, { lng: lngA + (lngB - lngA) * t, lat: latA + (latB - latA) * t }));
        }
      }
    }
  }
  return nearest;
};
