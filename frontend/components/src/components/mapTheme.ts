import type { Map as MapGL } from 'maplibre-gl';
import type { Theme } from '../theme';

type Sky = Parameters<MapGL['setSky']>[0];
type MapPaintProperty = Parameters<MapGL['setPaintProperty']>[1];
type MapPaintValue = Parameters<MapGL['setPaintProperty']>[2];

type MapBaseTheme = {
  land: string;
  line: string;
  rasterBrightnessMax: number;
  rasterSaturation: number;
  sky: Sky;
};

export type MapPalette = {
  water: string;
  countryOpacity: number;
  highlightOpacity: number;
  outline: string;
  outlineOpacity: number;
  highlightOutline: string;
  highlightOutlineOpacity: number;
  base?: MapBaseTheme;
};

const LIGHT_MAP: MapPalette = {
  water: '#b9ddf0bf',
  countryOpacity: 0.38,
  highlightOpacity: 0.73,
  outline: '#f5f5f5',
  outlineOpacity: 0.85,
  highlightOutline: '#f5f5f5',
  highlightOutlineOpacity: 0.95,
};

const DARK_MAP: MapPalette = {
  water: '#141925',
  countryOpacity: 0.42,
  highlightOpacity: 0.72,
  outline: '#8f90a0',
  outlineOpacity: 0.5,
  highlightOutline: '#e3e1ec',
  highlightOutlineOpacity: 0.9,
  base: {
    land: '#1a1b23',
    line: '#444654',
    rasterBrightnessMax: 0.3,
    rasterSaturation: -0.5,
    sky: {
      'sky-color': '#0b1119',
      'horizon-color': '#2d4a70',
      'fog-color': '#0b1119',
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
    },
  },
};

export const getMapPalette = (theme: Theme): MapPalette => (theme === 'dark' ? DARK_MAP : LIGHT_MAP);

const OWN_LAYERS = new Set(['data-layer', 'country-outlines', 'highlight-fill', 'highlight-line']);
const WATER_LAYER = 'water';

type SavedPaint = {
  layerId: string;
  property: MapPaintProperty;
  value: MapPaintValue;
};

type Saved = { paint: Map<string, SavedPaint>; sky?: Sky };
const savedByMap = new WeakMap<MapGL, Saved>();

const savedFor = (map: MapGL): Saved => {
  let saved = savedByMap.get(map);
  if (!saved) {
    saved = { paint: new Map() };
    savedByMap.set(map, saved);
  }
  return saved;
};

const setOwnPaint = (map: MapGL, layer: string, property: MapPaintProperty, value: MapPaintValue) => {
  if (map.getLayer(layer)) {
    map.setPaintProperty(layer, property, value);
  }
};


export const applyMapTheme = (map: MapGL, theme: Theme) => {
  let style: ReturnType<MapGL['getStyle']> | undefined;
  try {
    style = map.getStyle();
  } catch {
    return;
  }
  if (!style) return;

  const palette = getMapPalette(theme);
  const saved = savedFor(map);

  const paintBase = (id: string, property: MapPaintProperty, value: MapPaintValue) => {
    const key = `${id}\u0000${property}`;
    if (!saved.paint.has(key)) {
      saved.paint.set(key, {
        layerId: id,
        property,
        value: map.getPaintProperty(id, property) as MapPaintValue,
      });
    }
    map.setPaintProperty(id, property, value);
  };

  for (const { layerId, property, value } of saved.paint.values()) {
    if (map.getLayer(layerId)) {
      map.setPaintProperty(layerId, property, value ?? undefined);
    }
  }
  saved.paint.clear();

  const { base } = palette;
  if (base) {
    for (const layer of style.layers) {
      if (OWN_LAYERS.has(layer.id) || layer.id === WATER_LAYER) continue;
      if (layer.layout?.visibility === 'none') continue;

      if (layer.type === 'background') {
        paintBase(layer.id, 'background-color', base.land);
      } else if (layer.type === 'fill') {
        paintBase(layer.id, 'fill-color', base.land);
      } else if (layer.type === 'line') {
        paintBase(layer.id, 'line-color', /^waterway/.test(layer.id) ? palette.water : base.line);
      } else if (layer.type === 'raster') {
        paintBase(layer.id, 'raster-brightness-max', base.rasterBrightnessMax);
        paintBase(layer.id, 'raster-saturation', base.rasterSaturation);
      }
    }
  }

  setOwnPaint(map, WATER_LAYER, 'fill-color', palette.water);
  setOwnPaint(map, 'data-layer', 'fill-opacity', palette.countryOpacity);
  setOwnPaint(map, 'country-outlines', 'line-color', palette.outline);
  setOwnPaint(map, 'country-outlines', 'line-opacity', palette.outlineOpacity);
  setOwnPaint(map, 'highlight-fill', 'fill-opacity', palette.highlightOpacity);
  setOwnPaint(map, 'highlight-line', 'line-color', palette.highlightOutline);
  setOwnPaint(map, 'highlight-line', 'line-opacity', palette.highlightOutlineOpacity);

  try {
    saved.sky ??= map.getSky();
    const sky = base?.sky ?? saved.sky;
    if (sky) {
      map.setSky({ ...sky, 'atmosphere-blend': 0 });
    }
  } catch {
  }
};
