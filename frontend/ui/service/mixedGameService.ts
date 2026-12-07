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
export const createMixedGame = (categoryId: number, continent: Continent | null = null): Promise<MixedGame> => {
  const slug = API_BACKED_MIXED_MODES.get(categoryId);
  if (!slug) {
    throw new RangeError(`Način mešane igre ${categoryId} ni podprt.`);
  }
  return createApiMixedGame(slug, continent);
};

export const createDailyGame = (): Promise<MixedGame> => createApiMixedGame('daily');

export const checkMixedAnswer = (answer: CheckMixedAnswer): Promise<MixedAnswerFeedback> =>
  checkApiMixedAnswer(answer);

export const skipMixedQuestion = (round: { gameId: string; questionId: string }): Promise<MixedAnswerFeedback> =>
  skipApiMixedQuestion(round);

export const finishMixedGame = (gameId: string): Promise<MixedGameResult> =>
  finishApiMixedGame(gameId);
