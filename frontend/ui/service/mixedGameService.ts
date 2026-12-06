import {
  checkMockMixedAnswer,
  createMockDailyGame,
  createMockMixedGame,
  finishMockMixedGame,
  skipMockMixedQuestion,
} from '../api/mockMixedGame';
import {
  checkApiMixedAnswer,
  createApiMixedGame,
  finishApiMixedGame,
  skipApiMixedQuestion,
} from '../api/apiMixedGameService';
import type {
  CheckMixedAnswer,
  MixedAnswerFeedback,
  MixedGame,
  MixedGameResult,
} from '../api/mixedTypes';
import type { Continent } from '../api/types';

const API_BACKED_MIXED_MODES = new Map<number, string>([
  [4, 'historical_landmarks'],
  [5, 'geopolitics'],
  [6, 'image_recognition'],
  [7, 'rivers'],
  [8, 'mountains'],
]);
const isApiGame = (gameId: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(gameId);

export const createMixedGame = (categoryId: number, continent: Continent | null = null): Promise<MixedGame> => {
  const slug = API_BACKED_MIXED_MODES.get(categoryId);
  return slug
    ? createApiMixedGame(slug, continent)
    : createMockMixedGame(categoryId);
};

export const createDailyGame = (dateKey: string): Promise<MixedGame> =>
  process.env.NEXT_PUBLIC_USE_MOCK_QUESTIONS === 'true' ? createMockDailyGame(dateKey) : createApiMixedGame('daily');

export const checkMixedAnswer = (answer: CheckMixedAnswer): Promise<MixedAnswerFeedback> =>
  isApiGame(answer.gameId) ? checkApiMixedAnswer(answer) : checkMockMixedAnswer(answer);

export const skipMixedQuestion = (round: { gameId: string; questionId: string }): Promise<MixedAnswerFeedback> =>
  isApiGame(round.gameId) ? skipApiMixedQuestion(round) : skipMockMixedQuestion(round);

export const finishMixedGame = (gameId: string): Promise<MixedGameResult> =>
  isApiGame(gameId) ? finishApiMixedGame(gameId) : finishMockMixedGame(gameId);
