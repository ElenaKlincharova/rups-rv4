import {
  createQuestionGame as createApiQuestionGame,
  checkQuestionAnswer as checkApiQuestionAnswer,
  finishQuestionGame as finishApiQuestionGame,
  getLeaderboard as getApiLeaderboard,
  getQuestionsForType as getApiQuestionsForType,
} from "../api/apiQuestionsService";
import {
  createMockQuestionGame,
  checkMockQuestionAnswer,
  finishMockQuestionGame,
  getMockLeaderboard,
  getMockQuestionsForType,
} from "../api/mockQuestions";
import type {
  CheckQuestionAnswer,
  LeaderboardEntry,
  Question,
  QuestionAnswerFeedback,
  QuestionGame,
  QuestionType,
  Continent
} from "../api/types";

console.log('mock', process.env.NEXT_PUBLIC_USE_MOCK_QUESTIONS);

const service = process.env.NEXT_PUBLIC_USE_MOCK_QUESTIONS === "true"
  ? {
      createQuestionGame: createMockQuestionGame,
      checkQuestionAnswer: checkMockQuestionAnswer,
      finishQuestionGame: finishMockQuestionGame,
      getLeaderboard: getMockLeaderboard,
      getQuestionsForType: getMockQuestionsForType,
    }
  : {
      createQuestionGame: createApiQuestionGame,
      checkQuestionAnswer: checkApiQuestionAnswer,
      finishQuestionGame: finishApiQuestionGame,
      getLeaderboard: getApiLeaderboard,
      getQuestionsForType: getApiQuestionsForType,
    };

// Brez celine (null) igra izbira vprašanja iz vsega sveta
export const createQuestionGame = (type: QuestionType, continent: Continent | null = null): Promise<QuestionGame> =>
  service.createQuestionGame(type, continent);

export const checkQuestionAnswer = (
  answer: CheckQuestionAnswer,
): Promise<QuestionAnswerFeedback> => service.checkQuestionAnswer(answer);

export const finishQuestionGame = (gameId: string): Promise<void> =>
  service.finishQuestionGame(gameId);

export const getLeaderboard = (gameModeId: number): Promise<LeaderboardEntry[]> =>
  service.getLeaderboard(gameModeId);

export const getQuestionsForType = (
  type: QuestionType,
): Promise<Question[]> => service.getQuestionsForType(type);
