import {
  checkMockMixedAnswer,
  createMockDailyGame,
  createMockMixedGame,
  finishMockMixedGame,
  skipMockMixedQuestion,
} from '../api/mockMixedGame';
import type {
  CheckMixedAnswer,
  MixedAnswerFeedback,
  MixedGame,
  MixedGameResult,
} from '../api/mixedTypes';

// Strežnik za mešane vrste vprašanj (zemljevid, vpis, slika) še ne obstaja,
// zato vse teče na mock podatkih. Ko bo API pripravljen, se tukaj zamenja
// implementacija po vzoru questionsService.ts; ostali del aplikacije se ne spremeni.
export const createMixedGame = (categoryId: number): Promise<MixedGame> => createMockMixedGame(categoryId);

export const createDailyGame = (dateKey: string): Promise<MixedGame> => createMockDailyGame(dateKey);

export const checkMixedAnswer = (answer: CheckMixedAnswer): Promise<MixedAnswerFeedback> =>
  checkMockMixedAnswer(answer);

export const skipMixedQuestion = (round: { gameId: string; questionId: string }): Promise<MixedAnswerFeedback> =>
  skipMockMixedQuestion(round);

export const finishMixedGame = (gameId: string): Promise<MixedGameResult> => finishMockMixedGame(gameId);
