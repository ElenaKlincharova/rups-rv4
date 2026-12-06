import { requestJson } from './api';
import type { GameHistoryEntry, GameHistoryPage } from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isHistoryEntry = (value: unknown): value is GameHistoryEntry =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  (value.gameModeId === null || typeof value.gameModeId === 'number') &&
  typeof value.playedAt === 'string' &&
  typeof value.correct === 'number' &&
  typeof value.total === 'number' &&
  typeof value.points === 'number';

export const getGameHistory = async (limit: number, offset: number): Promise<GameHistoryPage> => {
  const data = await requestJson(`/me/games?limit=${limit}&offset=${offset}`);

  if (
    !isRecord(data) ||
    !Array.isArray(data.games) ||
    !data.games.every(isHistoryEntry) ||
    typeof data.total !== 'number' ||
    typeof data.limit !== 'number' ||
    typeof data.offset !== 'number'
  ) {
    throw new TypeError('Invalid game history returned by the API');
  }

  return data as unknown as GameHistoryPage;
};