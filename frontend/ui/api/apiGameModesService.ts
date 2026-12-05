import { requestJson } from './api';
import type { GameModeInfo, GameModeKind } from './types';

// Backend uporablja imena iz baze, frontend pa enaka kot v GAME_MODES
const KINDS: Record<string, GameModeKind> = {
  map: 'map',
  country_guess: 'countryGuess',
  mixed: 'mixed',
};

const toGameMode = (value: unknown): GameModeInfo | null => {
  if (typeof value !== 'object' || value === null) return null;
  const { id, slug, kind } = value as Record<string, unknown>;
  if (typeof id !== 'number' || !Number.isInteger(id) || typeof slug !== 'string' || typeof kind !== 'string') {
    return null;
  }
  return Object.hasOwn(KINDS, kind) ? { id, slug, kind: KINDS[kind] } : null;
};

export const getGameModes = async (): Promise<GameModeInfo[]> => {
  const data = await requestJson('/game-modes');
  const modes = Array.isArray(data) ? data.map(toGameMode) : null;

  if (!modes || modes.some((mode) => mode === null)) {
    throw new TypeError('Invalid game modes returned by the API');
  }

  return modes as GameModeInfo[];
};