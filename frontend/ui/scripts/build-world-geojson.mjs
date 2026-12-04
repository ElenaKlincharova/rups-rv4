import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { splitGeometryAtAntimeridian } from './split-antimeridian.mjs';

const require = createRequire(import.meta.url);
const topology = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'));
const { features } = feature(topology, topology.objects.countries);

const MAX_LAT = 85;
const clampLat = ([lng, lat]) => [lng, Math.max(-MAX_LAT, Math.min(MAX_LAT, lat))];


const signedArea = (ring) => {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[i + 1];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
};

const fixPolygon = (rings) =>
  rings.map((ring, index) => {
    const clamped = ring.map(clampLat);
    const isCounterClockwise = signedArea(clamped) > 0;
    const wantCounterClockwise = index === 0;
    return isCounterClockwise === wantCounterClockwise ? clamped : clamped.reverse();
  });

const fixGeometry = (geometry) =>
  geometry.type === 'Polygon'
    ? { type: 'Polygon', coordinates: fixPolygon(geometry.coordinates) }
    : { type: 'MultiPolygon', coordinates: geometry.coordinates.map(fixPolygon) };

const toFeature = (country, geometry, extra = {}) => ({
  type: 'Feature',
  properties: { country, ...extra },
  geometry,
});

const buildFeatures = (f) => {
  const country = f.properties.name;
  if (country === 'Antarctica') {
    return [toFeature(country, fixGeometry(f.geometry))];
  }
  return [toFeature(country, fixGeometry(splitGeometryAtAntimeridian(f.geometry)))];
};

const world = {
  type: 'FeatureCollection',
  features: features.flatMap(buildFeatures),
};

writeFileSync(new URL('../api/world.geo.json', import.meta.url), JSON.stringify(world));
console.log(`Wrote ${world.features.length} features`);