import { requestJson } from './api';
import type {
  CheckQuestionAnswer,
  LeaderboardEntry,
  LngLat,
  Question,
  QuestionAnswerFeedback,
  QuestionGame,
  QuestionType,
  Continent
} from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isLngLat = (value: unknown): value is LngLat =>
  isRecord(value) &&
  typeof value.lng === 'number' &&
  Number.isFinite(value.lng) &&
  typeof value.lat === 'number' &&
  Number.isFinite(value.lat);

const isCorrectness = (value: unknown): value is QuestionAnswerFeedback['correctness'] =>
  value === 'yes' || value === 'no' || value === 'partially';

const isQuestion = (value: unknown): value is Question =>
  isRecord(value) &&
  typeof value.id === 'number' &&
  Number.isFinite(value.id) &&
  typeof value.prompt === 'string' &&
  typeof value.hint === 'string' &&
  typeof value.fact === 'string' && 
  (typeof value.locationName === 'undefined' ||
  typeof value.locationName === 'string');

const isLeaderboardEntry = (value: unknown): value is LeaderboardEntry =>
  isRecord(value) &&
  typeof value.name === 'string' &&
  typeof value.score === 'number' &&
  Number.isFinite(value.score) &&
  typeof value.rank === 'number' &&
  Number.isFinite(value.rank);

export const checkQuestionAnswer = async (
  checkQuestionAnswer: CheckQuestionAnswer,
): Promise<QuestionAnswerFeedback> => {
  const data = await requestJson('/questions/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(checkQuestionAnswer),
  });

  if (
    !isRecord(data) ||
    !isLngLat(data.correctAnswer) ||
    !isCorrectness(data.correctness) ||
    typeof data.points !== 'number' ||
    !Number.isFinite(data.points) ||
    typeof data.distanceKm !== 'number' ||
    !Number.isFinite(data.distanceKm)
  ) {
    throw new TypeError('Invalid question answer feedback returned by the API');
  }

  return {
    correctAnswer: data.correctAnswer,
    correctness: data.correctness,
    points: data.points,
    distanceKm: data.distanceKm,
  };
};

export const createQuestionGame = async (type: QuestionType, continent: Continent | null = null): Promise<QuestionGame> => {
  const data = await requestJson('/games', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, continent }),
  });

  if (
    !isRecord(data) ||
    typeof data.id !== 'string' ||
    !Array.isArray(data.questions) ||
    !data.questions.every(isQuestion)
  ) {
    throw new TypeError('Invalid question game returned by the API');
  }

  return { id: data.id, questions: data.questions };
};

export const finishQuestionGame = async (gameId: string): Promise<void> => {
  const data = await requestJson(`/games/${encodeURIComponent(gameId)}/finish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });

  if (
    !isRecord(data) ||
    data.id !== gameId ||
    typeof data.finishedAt !== 'string' ||
    typeof data.totalPoints !== 'number' ||
    !Number.isFinite(data.totalPoints) ||
    typeof data.correctAnswers !== 'number' ||
    !Number.isFinite(data.correctAnswers)
  ) {
    throw new TypeError('Invalid question game result returned by the API');
  }
};

export const getQuestionsForType = async (type: QuestionType): Promise<Question[]> => {
  const query = new URLSearchParams({ type });
  const data = await requestJson(`/questions?${query}`);

  if (!Array.isArray(data) || !data.every(isQuestion)) {
    throw new TypeError('Invalid questions returned by the API');
  }

  return data;
};

export const getLeaderboard = async (
  gameModeId: number,
): Promise<LeaderboardEntry[]> => {
  const query = new URLSearchParams({ gameModeId: String(gameModeId) });
  const data = await requestJson(`/leaderboard?${query}`);

  if (!Array.isArray(data) || !data.every(isLeaderboardEntry)) {
    throw new TypeError('Invalid leaderboard returned by the API');
  }

  return data;
};
