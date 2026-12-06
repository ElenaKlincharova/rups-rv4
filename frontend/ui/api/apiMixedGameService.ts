import { requestJson } from './api';
import type {
  CheckMixedAnswer,
  MixedAnswerFeedback,
  MixedGame,
  MixedGameResult,
  MixedGameRound,
  MixedQuestion,
} from './mixedTypes';
import type { Continent } from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isLngLat = (value: unknown): value is NonNullable<MixedAnswerFeedback['correctLocation']> =>
  isRecord(value) &&
  typeof value.lng === 'number' &&
  Number.isFinite(value.lng) &&
  typeof value.lat === 'number' &&
  Number.isFinite(value.lat);

const isMixedQuestion = (value: unknown): value is MixedQuestion =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.categoryId === 'number' &&
  Number.isFinite(value.categoryId) &&
  (value.format === 'map' || value.format === 'text') &&
  typeof value.prompt === 'string' &&
  typeof value.hint === 'string' &&
  (value.imageUrl === undefined || typeof value.imageUrl === 'string') &&
  (value.imageAlt === undefined || typeof value.imageAlt === 'string');

const isMixedAnswerFeedback = (value: unknown): value is MixedAnswerFeedback =>
  isRecord(value) &&
  (value.correctness === 'yes' ||
    value.correctness === 'partially' ||
    value.correctness === 'no') &&
  typeof value.points === 'number' &&
  Number.isFinite(value.points) &&
  typeof value.isFinal === 'boolean' &&
  (typeof value.correctName === 'string' || value.correctName === null) &&
  (isLngLat(value.correctLocation) || value.correctLocation === null) &&
  ((typeof value.distanceKm === 'number' && Number.isFinite(value.distanceKm)) ||
    value.distanceKm === null) &&
  (typeof value.fact === 'string' || value.fact === null);

const isMixedGameRound = (value: unknown): value is MixedGameRound =>
  isRecord(value) &&
  typeof value.questionId === 'string' &&
  typeof value.prompt === 'string' &&
  typeof value.correctName === 'string' &&
  (typeof value.submittedAnswer === 'string' || value.submittedAnswer === null) &&
  typeof value.isCorrect === 'boolean' &&
  typeof value.points === 'number' &&
  Number.isFinite(value.points);

const isMixedGameResult = (value: unknown): value is MixedGameResult =>
  isRecord(value) &&
  typeof value.totalPoints === 'number' &&
  Number.isFinite(value.totalPoints) &&
  typeof value.correctAnswers === 'number' &&
  Number.isFinite(value.correctAnswers) &&
  Array.isArray(value.rounds) &&
  value.rounds.every(isMixedGameRound);

const assertAnswerFeedback = (data: unknown): MixedAnswerFeedback => {
  if (!isMixedAnswerFeedback(data)) {
    throw new TypeError('Invalid mixed game answer feedback returned by the API');
  }
  return data;
};

export const createApiMixedGame = async (slug: string, continent: Continent | null = null): Promise<MixedGame> => {
  const data = await requestJson('/mixed-games', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug, continent }),
  });

  if (
    !isRecord(data) ||
    typeof data.id !== 'string' ||
    !Array.isArray(data.questions) ||
    !data.questions.every(isMixedQuestion)
  ) {
    throw new TypeError('Invalid mixed game returned by the API');
  }

  return { id: data.id, questions: data.questions };
};

export const checkApiMixedAnswer = async (
  answer: CheckMixedAnswer,
): Promise<MixedAnswerFeedback> => {
  const data = await requestJson(
    `/mixed-games/${encodeURIComponent(answer.gameId)}/answer`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        questionId: answer.questionId,
        answer: answer.answer,
      }),
    },
  );
  return assertAnswerFeedback(data);
};

export const skipApiMixedQuestion = async (round: {
  gameId: string;
  questionId: string;
}): Promise<MixedAnswerFeedback> => {
  const data = await requestJson(
    `/mixed-games/${encodeURIComponent(round.gameId)}/skip`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId: round.questionId }),
    },
  );
  return assertAnswerFeedback(data);
};

export const finishApiMixedGame = async (gameId: string): Promise<MixedGameResult> => {
  const data = await requestJson(
    `/mixed-games/${encodeURIComponent(gameId)}/finish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    },
  );
  if (!isMixedGameResult(data)) {
    throw new TypeError('Invalid mixed game result returned by the API');
  }
  return data;
};
