import React, { useEffect, useMemo, useRef, useImperativeHandle } from 'react';
import {
  Map as MapGL,
  NavigationControl,
  Marker,
  Popup,
  type Point,
  type LayerSpecification,
  LngLat,
  type ExpressionSpecification,
} from 'maplibre-gl';
import styles from './EuropeMap.module.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Feature, FeatureCollection, GeoJsonProperties, Geometry, LineString, Position } from 'geojson';
import { useTheme } from '../theme';
import { applyMapTheme } from './mapTheme';
import {
  buildSmallPieces,
  combinedFocusBounds,
  isOnVisibleSide,
  isPolarBounds,
  nearestLng,
  padBounds,
  resolveCountryNames,
  type Bounds,
  type SmallPiece,
} from './mapGeometry';

const NOTHING_FILTER: ExpressionSpecification = [
  '==',
  ['get', 'country'],
  '',
];

const NOT_SLICE: ExpressionSpecification = [
  '!',
  ['to-boolean', ['get', 'slice']],
];

const lineFilter = (
  filter: ExpressionSpecification,
): ExpressionSpecification => ['all', filter, NOT_SLICE];

const COUNTRY_OUTLINE_COLOR = '#f5f5f5';
const DEFAULT_COUNTRY_COLOR = '#daa208';

export type GameMapView = {
  center: [number, number];
  zoom: number;
  minZoom?: number;
  maxZoom?: number;
  fitWorld?: boolean;
};

export type GameMapConfig = {
  view: GameMapView;
  countryColors?: Record<string, string>;
  defaultCountryColor?: string;
  focusPaddingRatio?: number;
  focusMaxZoom?: number;
};

const DEFAULT_FOCUS_PADDING_RATIO = 0.5;
const DEFAULT_FOCUS_MAX_ZOOM = 9;
const FOCUS_DURATION_MS = 650;
const SMALL_HIT_RADIUS_PX = 14;
const SMALL_HIT_RADIUS_NEAR_POLYGON_PX = 6;
const GLOBE_FILL_RATIO = 0.86;
const GLOBE_MIN_ZOOM_SLACK = 0.3;
const SMALL_HIT_RADIUS_TOUCH_PX = 28;
const SMALL_HIT_RADIUS_NEAR_POLYGON_TOUCH_PX = 12;

const isCoarsePointer = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

const isCompactViewport = () =>
  typeof window !== 'undefined' && window.matchMedia('(max-width: 900px), (max-height: 500px)').matches;

export type GameMapPadding = { top?: number; right?: number; bottom?: number; left?: number };

type FullPadding = { top: number; right: number; bottom: number; left: number };

const NO_PADDING: FullPadding = { top: 0, right: 0, bottom: 0, left: 0 };

const MAX_PADDING_RATIO = 0.7;

const resolvePadding = (map: MapGL, padding?: GameMapPadding): FullPadding => {
  if (!padding) return NO_PADDING;
  const { clientWidth, clientHeight } = map.getContainer();
  const clamp = (a = 0, b = 0, size: number): [number, number] => {
    const total = Math.max(a, 0) + Math.max(b, 0);
    const scale = total > size * MAX_PADDING_RATIO ? (size * MAX_PADDING_RATIO) / total : 1;
    return [Math.max(a, 0) * scale, Math.max(b, 0) * scale];
  };
  const [top, bottom] = clamp(padding.top, padding.bottom, clientHeight);
  const [left, right] = clamp(padding.left, padding.right, clientWidth);
  return { top, right, bottom, left };
};

const paddingOffset = (padding: FullPadding): [number, number] => [
  (padding.left - padding.right) / 2,
  (padding.top - padding.bottom) / 2,
];

const fitGlobeZoom = (width: number, height: number) =>
  Math.log2((GLOBE_FILL_RATIO * Math.min(width, height) * Math.PI) / 512);

export const EUROPE_MAP_CONFIG: GameMapConfig = {
  view: { center: [4, 52.5], zoom: 3.6, minZoom: 3, maxZoom: 10 },
  defaultCountryColor: DEFAULT_COUNTRY_COLOR,
  countryColors: {
    ...Object.fromEntries(
      ['Albania', 'Cyprus No Mans Area', 'Czechia', 'Finland', 'Iceland', 'Italy', 'Lithuania', 'Netherlands', 'Republic of Serbia', 'Ukraine'].map((c) => [c, '#4bd472']),
    ),
    ...Object.fromEntries(
      ['Estonia', 'France', 'Greece', 'Hungary', 'Kosovo', 'Malta', 'Norway', 'Poland', 'Portugal', 'Vatican'].map((c) => [c, '#da0468']),
    ),
    ...Object.fromEntries(
      ['Austria', 'Belgium', 'Cyprus', 'Denmark', 'Montenegro', 'Romania', 'Russia', 'Spain', 'Sweden', 'United Kingdom'].map((c) => [c, '#d22a04']),
    ),
    ...Object.fromEntries(
      ['Croatia', 'Latvia', 'Luxembourg', 'Moldova', 'Monaco', 'North Macedonia', 'Northern Cyprus', 'San Marino', 'Switzerland', 'Turkey'].map((c) => [c, '#3807dc']),
    ),
    ...Object.fromEntries(
      ['Andorra', 'Belarus', 'Bosnia and Herzegovina', 'Bulgaria', 'Germany', 'Ireland', 'Liechtenstein', 'Slovakia', 'Slovenia'].map((c) => [c, '#d89206']),
    ),
  },
};

export const WORLD_MAP_CONFIG: GameMapConfig = {
  view: { center: [15, 22], zoom: 1.8, minZoom: 1, maxZoom: 12, fitWorld: true },
  defaultCountryColor: DEFAULT_COUNTRY_COLOR,
  focusPaddingRatio: DEFAULT_FOCUS_PADDING_RATIO,
  focusMaxZoom: DEFAULT_FOCUS_MAX_ZOOM,
};

const PALETTE = ['#4bd472', '#da0468', '#d22a04', '#3807dc', '#d89206'];


const hashColor = (country: string) => {
  let hash = 0;
  for (const char of country) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
};

const buildCountryFillColor = (
  geojson: FeatureCollection<Geometry, GeoJsonProperties>,
  config: GameMapConfig,
): ExpressionSpecification => {
  const fallback = config.defaultCountryColor ?? DEFAULT_COUNTRY_COLOR;
  const byColor = new Map<string, string[]>();
  for (const feature of geojson.features) {
    const country = feature.properties?.country;
    if (typeof country !== 'string') continue;
    const color = resolveCountryColor(country, config);
    byColor.set(color, [...(byColor.get(color) ?? []), country]);
  }
  if (byColor.size === 0) return ['literal', fallback] as unknown as ExpressionSpecification;

  const expression: unknown[] = ['match', ['get', 'country']];
  for (const [color, countries] of byColor) {
    expression.push([...new Set(countries)], color);
  }
  expression.push(fallback);
  return expression as ExpressionSpecification;
};

const resolveCountryColor = (country: unknown, config: GameMapConfig) => {
  if (typeof country !== 'string') return config.defaultCountryColor ?? DEFAULT_COUNTRY_COLOR;
  if (config.countryColors) return config.countryColors[country] ?? config.defaultCountryColor ?? DEFAULT_COUNTRY_COLOR;
  return hashColor(country);
};

const ANSWER_LINE_SOURCE = 'answer-connector-source';
const ANSWER_LINE_LAYER = 'answer-connector-layer';

export interface GameMapRefHandle {
  remove: (r: Marker | Popup) => void;
  addMarker: (lngLat: LngLat) => Marker | null;
  addPopup: (lngLat: LngLat, content: string) => Popup | null;
  clear: () => void;
  highlightCountries: (countries: string[] | null) => void;
  showAnswerLocation: (lngLat: LngLat, guess?: LngLat) => void;
  addDottedLine: (start: LngLat, end: LngLat) => void;

  addAnswerMarker: (lngLat: LngLat) => Marker | null;
  addAnswerPopup: (
    lngLat: LngLat,
    locationName: string,
    fact: string,
    distance: string,
    distanceTier: 'good' | 'medium' | 'far',
  ) => Popup | null;
}

export type GameMapClickEvent = {
  country?: string;
  city?: string;
  point: Point;
  lngLat: LngLat;
};

export type GameMapDisplay = {
  country?: boolean;
  city?: boolean;
  navigation?: boolean;
};

type MapProps = {
  display?: GameMapDisplay;
  geojson: FeatureCollection<Geometry, GeoJsonProperties>;
  config?: GameMapConfig;

  onLoaded?: () => void;
  onClick?: (data: GameMapClickEvent) => void;
  getFocusPadding?: () => GameMapPadding | undefined;
};

export type GameMapProps = MapProps &
  Omit<React.ComponentProps<'div'>, keyof MapProps | 'ref'> & {
    ref?: React.Ref<GameMapRefHandle>;
  };

const updateSymbolVisibility = (map: MapGL, layer: LayerSpecification) => {
  const id = layer.id;

  const shouldHide =
    layer.type === 'symbol' ||
    /^(road|tunnel|bridge|building|aeroway)/.test(id) ||
    /park|protected|national/i.test(id) ||
    id === 'boundary_3' ||
    [
      'landcover_grass',
      'landcover_ice',
      'landcover_wetland',
      'landcover_sand',
      'landuse_pitch',
      'landuse_track',
      'landuse_cemetery',
      'landuse_hospital',
      'landuse_school',
    ].includes(id);

  if (shouldHide) {
    map.setLayoutProperty(id, 'visibility', 'none');
  }
};

const pointInRing = (point: LngLat, ring: Position[]) => {
  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];

    if (
      (yi > point.lat) !== (yj > point.lat) &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi
    ) {
      inside = !inside;
    }
  }

  return inside;
};

const containsPoint = (
  feature: Feature<Geometry, GeoJsonProperties>,
  rawPoint: LngLat,
) => {
  const point = rawPoint.wrap();
  const geometry = feature.geometry;

  if (geometry.type === 'Polygon') {
    return (
      pointInRing(point, geometry.coordinates[0]) &&
      !geometry.coordinates.slice(1).some((ring) => pointInRing(point, ring))
    );
  }

  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some(
      (polygon) =>
        pointInRing(point, polygon[0]) &&
        !polygon.slice(1).some((ring) => pointInRing(point, ring)),
    );
  }

  return false;
};

const mercatorY = (lat: number) => {
  const sin = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
};

const zoomForBounds = (map: MapGL, bounds: Bounds, padding: FullPadding = NO_PADDING) => {
  const container = map.getContainer();
  const clientWidth = Math.max(container.clientWidth - padding.left - padding.right, 1);
  const clientHeight = Math.max(container.clientHeight - padding.top - padding.bottom, 1);
  const widthFraction = Math.max((bounds.east - bounds.west) / 360, 1e-9);
  const heightFraction = Math.max(Math.abs(mercatorY(bounds.south) - mercatorY(bounds.north)), 1e-9);
  return Math.min(
    Math.log2(clientWidth / (512 * widthFraction)),
    Math.log2(clientHeight / (512 * heightFraction)),
  );
};

type Camera = { center: [number, number]; zoom: number };

const cameraForCountry = (
  map: MapGL,
  rawBounds: Bounds,
  config: GameMapConfig,
  padding: FullPadding = NO_PADDING,
): Camera => {
  const currentLng = map.getCenter().lng;
  const maxZoom = Math.min(config.focusMaxZoom ?? DEFAULT_FOCUS_MAX_ZOOM, map.getMaxZoom());

  if (isPolarBounds(rawBounds)) {
    const pole = rawBounds.south <= -75 ? -1 : 1;
    return { center: [nearestLng(0, currentLng), pole * 72], zoom: map.getMinZoom() };
  }

  const bounds = padBounds(rawBounds, config.focusPaddingRatio ?? DEFAULT_FOCUS_PADDING_RATIO);
  let center: [number, number] = [(bounds.west + bounds.east) / 2, (bounds.south + bounds.north) / 2];
  let zoom = zoomForBounds(map, bounds, padding);

  try {
    const camera = map.cameraForBounds(
      [
        [bounds.west, bounds.south],
        [bounds.east, bounds.north],
      ],
      { padding },
    );
    if (camera?.center && typeof camera.zoom === 'number' && Number.isFinite(camera.zoom)) {
      const cameraCenter = LngLat.convert(camera.center);
      center = [cameraCenter.lng, cameraCenter.lat];
      zoom = camera.zoom;
    }
  } catch {
  }

  return {
    center: [nearestLng(center[0], currentLng), center[1]],
    zoom: Math.min(Math.max(zoom, map.getMinZoom()), maxZoom),
  };
};

const baseZoom = (map: MapGL, config: GameMapConfig) => {
  const { view } = config;
  if (!view.fitWorld) return view.zoom;
  const { clientWidth, clientHeight } = map.getContainer();
  return Math.max(map.getMinZoom(), fitGlobeZoom(clientWidth, clientHeight));
};

const easeToBaseView = (map: MapGL, config: GameMapConfig) => {
  const [lng, lat] = config.view.center;
  map.easeTo({
    center: [nearestLng(lng, map.getCenter().lng), lat],
    zoom: baseZoom(map, config),
    duration: FOCUS_DURATION_MS,
  });
};

const findSmallPiece = (map: MapGL, point: Point, pieces: SmallPiece[], radius: number): SmallPiece | null => {
  const center = map.getCenter();
  let best: SmallPiece | null = null;
  let bestScore = Infinity;

  for (const piece of pieces) {
    if (!isOnVisibleSide(center.lng, center.lat, piece.lng, piece.lat)) continue;

    const lng = nearestLng(piece.lng, center.lng);
    const middle = map.project([lng, piece.lat]);
    const halfLng = map.project([lng + (piece.east - piece.west) / 2, piece.lat]);
    const halfLat = map.project([lng, Math.min(85, piece.lat + (piece.north - piece.south) / 2)]);
    const halfDiagonal = Math.hypot(halfLng.x - middle.x, halfLat.y - middle.y);

    const distance = Math.hypot(middle.x - point.x, middle.y - point.y);
    const score = distance - halfDiagonal;
    if (score <= radius && score < bestScore) {
      best = piece;
      bestScore = score;
    }
  }

  return best;
};

const createMap = (
  container: HTMLDivElement,
  { display, geojson, config = EUROPE_MAP_CONFIG }: MapProps,
): MapGL => {
  const { view } = config;
  const countryFillColor = buildCountryFillColor(geojson, config);
  const fitZoom = view.fitWorld ? fitGlobeZoom(container.clientWidth, container.clientHeight) : null;
  const map = new MapGL({
    container,
    style: 'https://tiles.openfreemap.org/styles/liberty',
    center: view.center,
    zoom: fitZoom ?? view.zoom,
    minZoom: fitZoom !== null ? Math.max(0.5, fitZoom - GLOBE_MIN_ZOOM_SLACK) : (view.minZoom ?? 3),
    maxZoom: view.maxZoom ?? 10,
    dragPan: true,
    scrollZoom: true,
    boxZoom: false,
    doubleClickZoom: false,
    keyboard: false,
    touchZoomRotate: true,
    dragRotate: false,
    touchPitch: false,
    pitchWithRotate: false,
  });
  map.touchZoomRotate.disableRotation();

  if (fitZoom !== null) {
    map.on('resize', () => {
      const nextFit = fitGlobeZoom(container.clientWidth, container.clientHeight);
      map.setMinZoom(Math.max(0.5, nextFit - GLOBE_MIN_ZOOM_SLACK));
    });
  }

  map.once('style.load', () => {
    map.setProjection({ type: 'globe' });
  });

  if (display?.navigation) {
    map.addControl(new NavigationControl(), 'top-right');
  }

  map.once('load', () => {
    map.getStyle().layers.forEach((layer) => {
      if (layer.type === 'symbol') {
        const isCityLayer = layer.id.includes('city');
        const isCountryLayer = layer.id.includes('country');

        if (isCityLayer || isCountryLayer) {
          map.setLayoutProperty(layer.id, 'text-font', ['Open Sans Regular', 'Arial Unicode MS Regular']);
        }
      }

      updateSymbolVisibility(map, layer);
    });

    if (map.getLayer('water')) {
      map.setPaintProperty('water', 'fill-color', '#b9ddf0bf');
    }

    map.addSource('data', {
      type: 'geojson',
      data: geojson,
    });

    map.addLayer({
      id: 'data-layer',
      type: 'fill',
      source: 'data',
      paint: {
        'fill-color': countryFillColor,
        'fill-opacity': 0.38,
      },
    }, 'water');

    map.addLayer({
      id: 'country-outlines',
      type: 'line',
      source: 'data',
      paint: {
        'line-color': COUNTRY_OUTLINE_COLOR,
        'line-width': 1.7,
        'line-opacity': 0.85,
      },
    });

    map.addLayer({
      id: 'highlight-fill',
      type: 'fill',
      source: 'data',
      filter: NOT_SLICE,
      paint: {
        'fill-color': countryFillColor,
        'fill-opacity': 0.73,
      },
    });

    map.addLayer({
      id: 'highlight-line',
      type: 'line',
      source: 'data',
      filter: lineFilter(NOTHING_FILTER),
      paint: {
        'line-color': COUNTRY_OUTLINE_COLOR,
        'line-width': 3.7,
        'line-opacity': 0.95,
      },
    });
  });

  return map;
};

const GameMap = ({ ref, ...props }: GameMapProps) => {
  const { display, geojson, config = EUROPE_MAP_CONFIG, onClick, onLoaded, getFocusPadding, ...rest } = props;
  const { theme } = useTheme();

  const mapContainer = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<MapGL>(null);
  const markers = useRef<Marker[]>([]);
  const popups = useRef<Popup[]>([]);
  const handlersRef = useRef({ onClick, onLoaded });
  const focusPaddingRef = useRef(getFocusPadding);
  const geojsonRef = useRef(geojson);
  const configRef = useRef(config);
  const smallPiecesRef = useRef<SmallPiece[]>([]);
  const countryNamesRef = useRef<Set<string>>(new Set());
  const hasFocusedCountryRef = useRef(false);
  const smallPieces = useMemo(() => buildSmallPieces(geojson), [geojson]);
  const countryNames = useMemo(
    () =>
      new Set(
        geojson.features
          .map((feature) => feature.properties?.country)
          .filter((name): name is string => typeof name === 'string'),
      ),
    [geojson],
  );
  const answerColorRef = useRef(config.defaultCountryColor ?? DEFAULT_COUNTRY_COLOR);

  const getAnswerColor = (lngLat: LngLat) => {
    const feature = geojsonRef.current.features.find((feature) =>
      containsPoint(feature, lngLat),
    );
    const color = resolveCountryColor(feature?.properties?.country, configRef.current);
    answerColorRef.current = color;
    return color;
  };

  useEffect(() => {
    handlersRef.current.onClick = onClick;
    handlersRef.current.onLoaded = onLoaded;
    focusPaddingRef.current = getFocusPadding;
    geojsonRef.current = geojson;
    configRef.current = config;
    smallPiecesRef.current = smallPieces;
    countryNamesRef.current = countryNames;
  }, [onClick, onLoaded, getFocusPadding, geojson, config, smallPieces, countryNames]);

  const currentPadding = (map: MapGL) => resolvePadding(map, focusPaddingRef.current?.());

  useEffect(() => {
    if (mapContainer.current && !mapInstance.current) {
      const instance = createMap(mapContainer.current, { display, geojson, config });

      instance.on('idle', () => handlersRef.current.onLoaded?.());
      instance.on('click', (event) => {
        const features = instance.queryRenderedFeatures(event.point);
        const relevantFeatures = features.filter((feature) => feature.layer.id === 'data-layer');
        const clickedFeature =
          relevantFeatures.find((feature) => 'city' in feature.properties && 'country' in feature.properties) ??
          relevantFeatures.find((feature) => 'city' in feature.properties || 'country' in feature.properties);

        let country: string | undefined = clickedFeature?.properties.country;
        let lngLat = event.lngLat.wrap();

        const isTouch = isCoarsePointer() || (event.originalEvent && 'changedTouches' in event.originalEvent);
        const radius = isTouch
          ? country
            ? SMALL_HIT_RADIUS_NEAR_POLYGON_TOUCH_PX
            : SMALL_HIT_RADIUS_TOUCH_PX
          : country
            ? SMALL_HIT_RADIUS_NEAR_POLYGON_PX
            : SMALL_HIT_RADIUS_PX;
        const nearSmall = findSmallPiece(instance, event.point, smallPiecesRef.current, radius);
        if (nearSmall && nearSmall.country !== country) {
          country = nearSmall.country;
          lngLat = new LngLat(nearSmall.lng, nearSmall.lat);
        }

        handlersRef.current.onClick?.({
          lngLat,
          point: event.point,
          city: clickedFeature?.properties.city,
          country,
        });
      });

      mapInstance.current = instance;
    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    const applyTheme = () => applyMapTheme(map, theme);
    map.on('style.load', applyTheme);
    map.on('load', applyTheme);
    if (map.isStyleLoaded()) applyTheme();

    return () => {
      map.off('style.load', applyTheme);
      map.off('load', applyTheme);
    };
  }, [theme]);

  useImperativeHandle(
    ref,
    () => ({
      remove: (element) => {
        if (element instanceof Marker) {
          markers.current = markers.current.filter((marker) => marker !== element);
        } else if (element instanceof Popup) {
          popups.current = popups.current.filter((popup) => popup !== element);
        }
        element.remove();
      },
      clear: () => {
        markers.current.forEach((marker) => marker.remove());
        popups.current.forEach((popup) => popup.remove());
        markers.current = [];
        popups.current = [];

        const map = mapInstance.current;

        if (map?.getLayer(ANSWER_LINE_LAYER)) {
          map.removeLayer(ANSWER_LINE_LAYER);
        }
        if (map?.getSource(ANSWER_LINE_SOURCE)) {
          map.removeSource(ANSWER_LINE_SOURCE);
        }

        if (map?.getLayer('highlight-fill')) {
          map.setFilter('highlight-fill', NOTHING_FILTER);
          map.setFilter('highlight-line', lineFilter(NOTHING_FILTER));
        }

        hasFocusedCountryRef.current = false;
        if (map) easeToBaseView(map, configRef.current);
      },
      showAnswerLocation: (answerLngLat: LngLat, guess?: LngLat) => {
        const map = mapInstance.current;
        if (!map?.getLayer('highlight-fill')) return;

        const lngLat = answerLngLat.wrap();
        const feature = geojsonRef.current.features.find((feature) =>
          containsPoint(feature, lngLat),
        );

        const country = feature?.properties?.country;
        getAnswerColor(lngLat);

        const filter: ExpressionSpecification =
          typeof country === 'string'
            ? ['==', ['get', 'country'], country]
            : NOTHING_FILTER;

        map.setFilter('highlight-fill', filter);
        map.setFilter('highlight-line', lineFilter(filter));

        const countryBoundsValue = feature ? combinedFocusBounds([feature]) : null;
        hasFocusedCountryRef.current = true;

        const padding = currentPadding(map);

        if (!countryBoundsValue) {
          map.easeTo({
            center: [nearestLng(lngLat.lng, map.getCenter().lng), lngLat.lat],
            zoom: Math.min(Math.max(5, map.getMinZoom()), map.getMaxZoom()),
            offset: paddingOffset(padding),
            duration: FOCUS_DURATION_MS,
          });
          return;
        }

        let camera = cameraForCountry(map, countryBoundsValue, configRef.current, padding);

        if (guess) {
          const guessLng = nearestLng(guess.wrap().lng, (countryBoundsValue.west + countryBoundsValue.east) / 2);
          const withGuess: Bounds = {
            west: Math.min(countryBoundsValue.west, guessLng),
            east: Math.max(countryBoundsValue.east, guessLng),
            south: Math.min(countryBoundsValue.south, guess.lat),
            north: Math.max(countryBoundsValue.north, guess.lat),
          };
          const widened = cameraForCountry(map, withGuess, configRef.current, padding);
          if (camera.zoom - widened.zoom <= 1.5) camera = widened;
        }

        map.easeTo({ center: camera.center, zoom: camera.zoom, duration: FOCUS_DURATION_MS });
      },
      addDottedLine: (start, end) => {
        const map = mapInstance.current;
        if (!map) return;
        const answerColor = getAnswerColor(end);

        if (map.getLayer(ANSWER_LINE_LAYER)) {
          map.removeLayer(ANSWER_LINE_LAYER);
        }
        if (map.getSource(ANSWER_LINE_SOURCE)) {
          map.removeSource(ANSWER_LINE_SOURCE);
        }

        const route: Feature<LineString, GeoJsonProperties> = {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [
              [start.lng, start.lat],
              [end.lng, end.lat],
            ],
          },
        };

        map.addSource(ANSWER_LINE_SOURCE, {
          type: 'geojson',
          data: route,
        });

        map.addLayer({
          id: ANSWER_LINE_LAYER,
          type: 'line',
          source: ANSWER_LINE_SOURCE,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': answerColor,
            'line-width': 2.5,
            'line-opacity': 0.95,
            'line-dasharray': [0.1, 1.5],
          },
        });
      },
      addAnswerMarker: (lngLat) => {
        const map = mapInstance.current;
        if (!map) return null;
        const answerColor = getAnswerColor(lngLat);

        const marker = new Marker({ color: answerColor })
          .setLngLat(lngLat)
          .addTo(map);

        markers.current.push(marker);
        return marker;
      },
      addAnswerPopup: (lngLat, locationName, fact, distance, distanceTier) => {
        const map = mapInstance.current;
        if (!map) return null;
        const answerColor = getAnswerColor(lngLat);

        const card = document.createElement('div');
        card.className = styles.answerPopup;

        const header = document.createElement('div');
        header.className = styles.answerPopupHeader;

        const titleGroup = document.createElement('div');
        titleGroup.className = styles.answerPopupTitleGroup;

        const dot = document.createElement('span');
        dot.className = styles.answerPopupDot;
        dot.style.backgroundColor = answerColor;

        const title = document.createElement('strong');
        title.className = styles.answerPopupTitle;
        title.textContent = locationName;

        titleGroup.append(dot, title);

        const distanceLabel = document.createElement('span');
        distanceLabel.className = `${styles.answerPopupDistance} ${styles[`answerPopupDistance_${distanceTier}`]}`;
        distanceLabel.textContent = distance;

        header.append(titleGroup, distanceLabel);

        const eyebrow = document.createElement('div');
        eyebrow.className = styles.answerPopupEyebrow;
        eyebrow.style.color = answerColor;
        eyebrow.textContent = 'ALI VEŠ?';

        const factText = document.createElement('p');
        factText.className = styles.answerPopupFact;
        factText.textContent = fact;

        card.append(header, eyebrow, factText);

        const compact = isCompactViewport();
        const popup = new Popup({
          closeButton: false,
          closeOnClick: false,
          closeOnMove: false,
          anchor: compact ? 'bottom' : 'left',
          offset: compact ? [0, -44] : [14, 0],
          maxWidth: '340px',
          className: styles.answerPopupRoot,
        })
          .setLngLat(lngLat)
          .setDOMContent(card)
          .addTo(map);

        popups.current.push(popup);
        return popup;
      },
      highlightCountries: (countries) => {
        const map = mapInstance.current;
        if (!map?.getLayer('highlight-fill')) return;

        const resolved = countries ? resolveCountryNames(countries, countryNamesRef.current) : null;

        const filter: ExpressionSpecification = resolved
          ? ['in', ['get', 'country'], ['literal', resolved]]
          : NOTHING_FILTER;

        map.setFilter('highlight-fill', filter);
        map.setFilter('highlight-line', lineFilter(filter));

        if (!resolved) {
          if (hasFocusedCountryRef.current) {
            hasFocusedCountryRef.current = false;
            easeToBaseView(map, configRef.current);
          }
          return;
        }

        const bounds = combinedFocusBounds(
          geojsonRef.current.features.filter((feature) => resolved.includes(feature.properties?.country)),
        );

        if (bounds) {
          const camera = cameraForCountry(map, bounds, configRef.current, currentPadding(map));
          hasFocusedCountryRef.current = true;
          map.easeTo({ center: camera.center, zoom: camera.zoom, duration: FOCUS_DURATION_MS });
        }
      },
      addPopup: (lngLat, content) => {
        if (!mapInstance.current) {
          return null;
        }

        const popup = new Popup({ closeButton: false, closeOnClick: false, closeOnMove: false })
          .setLngLat(lngLat)
          .setText(content)
          .addTo(mapInstance.current);
          
        const popupElement = popup.getElement();
        popupElement.addEventListener('mouseenter', () => {
          popupElement.style.zIndex = '10';
        });
        popupElement.addEventListener('mouseleave', () => {
          popupElement.style.zIndex = '';
        });

        popups.current.push(popup);
        return popup;
      },
      addMarker: (lngLat) => {
        if (!mapInstance.current) {
          return null;
        }

        const marker = new Marker().setLngLat(lngLat).addTo(mapInstance.current);
        markers.current.push(marker);
        return marker;
      },
    }),
    [],
  );

  return <div {...rest} className={[styles.map, rest.className].filter(Boolean).join(' ')} ref={mapContainer} />;
};

export default GameMap;
