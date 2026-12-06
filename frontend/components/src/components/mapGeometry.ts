import type { Feature, FeatureCollection, GeoJsonProperties, Geometry, Position } from 'geojson';

export type Bounds = { west: number; south: number; east: number; north: number };

export const SMALL_PIECE_MAX_SPAN_DEG = 1.2;
const ISLAND_GROUP_MAX_SPAN_DEG = 40;
const MIN_FOCUS_SPAN_DEG = 0.3;
const MAX_LAT = 85;


const COUNTRY_NAME_ALIASES: Record<string, string | null> = {
  'Republic of Serbia': 'Serbia',
  'North Macedonia': 'Macedonia',
  'Bosnia and Herzegovina': 'Bosnia and Herz.',
  'Northern Cyprus': 'Turkish Republic of Northern Cyprus',
  Czechia: 'Czech Republic',
  'Cyprus No Mans Area': null,
};

export const resolveCountryNames = (names: string[], available: Set<string>): string[] => {
  const resolved = new Set<string>();
  for (const name of names) {
    if (available.has(name)) {
      resolved.add(name);
      continue;
    }
    const alias = COUNTRY_NAME_ALIASES[name];
    if (alias && available.has(alias)) resolved.add(alias);
  }
  return [...resolved];
};

export const nearestLng = (lng: number, reference: number): number =>
  lng + 360 * Math.round((reference - lng) / 360);

export const wrapLng = (lng: number): number => ((((lng + 180) % 360) + 360) % 360) - 180;

const ringArea = (ring: Position[]): number =>
  Math.abs(
    ring.reduce((sum, [lng, lat], index) => {
      const [nextLng, nextLat] = ring[(index + 1) % ring.length];
      return sum + lng * nextLat - nextLng * lat;
    }, 0),
  ) / 2;

const ringBounds = (ring: Position[]): Bounds => {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const [lng, lat] of ring) {
    if (lng < west) west = lng;
    if (lng > east) east = lng;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  return { west, south, east, north };
};

const shiftBounds = (bounds: Bounds, degrees: number): Bounds => ({
  ...bounds,
  west: bounds.west + degrees,
  east: bounds.east + degrees,
});

const centerLng = (bounds: Bounds) => (bounds.west + bounds.east) / 2;

const alignBounds = (bounds: Bounds, referenceLng: number): Bounds =>
  shiftBounds(bounds, 360 * Math.round((referenceLng - centerLng(bounds)) / 360));

const unionBounds = (a: Bounds | null, b: Bounds): Bounds =>
  a
    ? {
        west: Math.min(a.west, b.west),
        south: Math.min(a.south, b.south),
        east: Math.max(a.east, b.east),
        north: Math.max(a.north, b.north),
      }
    : b;

const polygonsOf = (geometry: Geometry): Position[][][] => {
  if (geometry.type === 'Polygon') return [geometry.coordinates];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates;
  return [];
};

type Piece = { bounds: Bounds; area: number };

const piecesOf = (feature: Feature<Geometry, GeoJsonProperties>): Piece[] =>
  polygonsOf(feature.geometry).map((polygon) => ({
    bounds: ringBounds(polygon[0]),
    area: ringArea(polygon[0]),
  }));

export const featureFocusBounds = (feature: Feature<Geometry, GeoJsonProperties>): Bounds | null => {
  const pieces = piecesOf(feature);
  if (pieces.length === 0) return null;

  const main = pieces.reduce((largest, piece) => (piece.area > largest.area ? piece : largest));
  const reference = centerLng(main.bounds);
  const aligned = pieces.map((piece) => ({ ...piece, bounds: alignBounds(piece.bounds, reference) }));
  const totalArea = aligned.reduce((sum, piece) => sum + piece.area, 0) || 1;

  if (main.area / totalArea < 0.5) {
    const all = aligned.reduce<Bounds | null>((acc, piece) => unionBounds(acc, piece.bounds), null);
    if (all && all.east - all.west <= ISLAND_GROUP_MAX_SPAN_DEG && all.north - all.south <= ISLAND_GROUP_MAX_SPAN_DEG) {
      return all;
    }
  }

  const mainBounds = alignBounds(main.bounds, reference);
  const width = mainBounds.east - mainBounds.west;
  const height = mainBounds.north - mainBounds.south;
  const padX = Math.max(width * 0.25, 2);
  const padY = Math.max(height * 0.25, 2);
  const near: Bounds = {
    west: mainBounds.west - padX,
    east: mainBounds.east + padX,
    south: mainBounds.south - padY,
    north: mainBounds.north + padY,
  };

  let result: Bounds | null = null;
  for (const piece of aligned) {
    const lng = centerLng(piece.bounds);
    const lat = (piece.bounds.south + piece.bounds.north) / 2;
    if (lng >= near.west && lng <= near.east && lat >= near.south && lat <= near.north) {
      result = unionBounds(result, piece.bounds);
    }
  }
  return result ?? mainBounds;
};

export const combinedFocusBounds = (
  features: Feature<Geometry, GeoJsonProperties>[],
): Bounds | null => {
  let result: Bounds | null = null;
  for (const feature of features) {
    const bounds = featureFocusBounds(feature);
    if (!bounds) continue;
    result = unionBounds(result, result ? alignBounds(bounds, centerLng(result)) : bounds);
  }
  return result;
};

export const padBounds = (bounds: Bounds, ratio: number): Bounds => {
  const width = Math.max(bounds.east - bounds.west, MIN_FOCUS_SPAN_DEG / (1 + ratio * 2));
  const height = Math.max(bounds.north - bounds.south, MIN_FOCUS_SPAN_DEG / (1 + ratio * 2));
  const lng = centerLng(bounds);
  const lat = (bounds.north + bounds.south) / 2;
  const halfW = (width * (1 + ratio * 2)) / 2;
  const halfH = (height * (1 + ratio * 2)) / 2;
  return {
    west: lng - halfW,
    east: lng + halfW,
    south: Math.max(-MAX_LAT, lat - halfH),
    north: Math.min(MAX_LAT, lat + halfH),
  };
};

export const isPolarBounds = (bounds: Bounds): boolean =>
  bounds.east - bounds.west >= 270 && (bounds.south <= -75 || bounds.north >= 75);

export type SmallPiece = {
  country: string;
  lng: number;
  lat: number;
  west: number;
  south: number;
  east: number;
  north: number;
};

export const buildSmallPieces = (geojson: FeatureCollection<Geometry, GeoJsonProperties>): SmallPiece[] => {
  const result: SmallPiece[] = [];
  for (const feature of geojson.features) {
    const country = feature.properties?.country;
    if (typeof country !== 'string') continue;
    for (const polygon of polygonsOf(feature.geometry)) {
      const b = ringBounds(polygon[0]);
      if (b.east - b.west > SMALL_PIECE_MAX_SPAN_DEG || b.north - b.south > SMALL_PIECE_MAX_SPAN_DEG) continue;
      result.push({
        country,
        lng: (b.west + b.east) / 2,
        lat: (b.south + b.north) / 2,
        ...b,
      });
    }
  }
  return result;
};

export const isOnVisibleSide = (centerLngDeg: number, centerLatDeg: number, lng: number, lat: number): boolean => {
  const rad = Math.PI / 180;
  const dot =
    Math.sin(centerLatDeg * rad) * Math.sin(lat * rad) +
    Math.cos(centerLatDeg * rad) * Math.cos(lat * rad) * Math.cos((lng - centerLngDeg) * rad);
  return dot > 0.05;
};
