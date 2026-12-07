import {
  createQuestionGame as createApiQuestionGame,
  checkQuestionAnswer as checkApiQuestionAnswer,
  finishQuestionGame as finishApiQuestionGame,
  getLeaderboard as getApiLeaderboard,
  getQuestionsForType as getApiQuestionsForType,
} from "../api/apiQuestionsService";
import type {
  CheckQuestionAnswer,
  LeaderboardEntry,
  Question,
  QuestionAnswerFeedback,
  QuestionGame,
  QuestionType,
  Continent
} from "../api/types";

// Brez celine (null) igra izbira vprašanja iz vsega sveta
export const createQuestionGame = (type: QuestionType, continent: Continent | null = null): Promise<QuestionGame> =>
  createApiQuestionGame(type, continent);

export const checkQuestionAnswer = (
  answer: CheckQuestionAnswer,
): Promise<QuestionAnswerFeedback> => checkApiQuestionAnswer(answer);

export const finishQuestionGame = (gameId: string): Promise<void> =>
  finishApiQuestionGame(gameId);

export const getLeaderboard = (gameModeId: number): Promise<LeaderboardEntry[]> =>
  getApiLeaderboard(gameModeId);

export const getQuestionsForType = (
  type: QuestionType,
): Promise<Question[]> => getApiQuestionsForType(type);
