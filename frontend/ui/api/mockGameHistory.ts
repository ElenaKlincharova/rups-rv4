import type { GameHistoryPage } from './types';

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const MOCK_GAMES = [
  { id: 'mock-3', gameModeId: 13, playedAt: hoursAgo(2), correct: 8, total: 10, points: 8120 },
  { id: 'mock-2', gameModeId: 1, playedAt: hoursAgo(26), correct: 6, total: 10, points: 6840 },
  { id: 'mock-1', gameModeId: 3, playedAt: hoursAgo(74), correct: 9, total: 10, points: 9 },
];

export const getMockGameHistory = async (limit: number, offset: number): Promise<GameHistoryPage> => ({
  games: MOCK_GAMES.slice(offset, offset + limit),
  total: MOCK_GAMES.length,
  limit,
  offset,
});