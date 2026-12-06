import type { GameModeInfo } from './types';

export const getMockGameModes = async (): Promise<GameModeInfo[]> => [
  { id: 1, slug: 'cities', kind: 'map' },
  { id: 2, slug: 'countries', kind: 'map' },
  { id: 3, slug: 'guess_country', kind: 'countryGuess' },
  { id: 4, slug: 'historical_landmarks', kind: 'mixed' },
  { id: 5, slug: 'geopolitics', kind: 'mixed' },
  { id: 6, slug: 'image_recognition', kind: 'mixed' },
  { id: 7, slug: 'rivers', kind: 'mixed' },
  { id: 8, slug: 'mountains', kind: 'mixed' },
];