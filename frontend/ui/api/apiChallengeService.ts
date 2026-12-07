import { requestJson } from './api';
import type { MixedGame, MixedQuestion } from './mixedTypes';

export type ChallengeStatus = 'pending' | 'accepted' | 'declined' | 'finished' | 'expired';

export interface ChallengeSummary {
  id: string;
  challengerId: string;
  opponentId: string;
  challengerUsername: string;
  opponentUsername: string;
  status: ChallengeStatus;
  challengerScore: number | null;
  opponentScore: number | null;
  winnerId: string | null;
  createdAt: string;
  expiresAt: string;
  finishedAt: string | null;
  questionCount: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNullableNumber = (value: unknown): value is number | null =>
  value === null || (typeof value === 'number' && Number.isFinite(value));

const isStatus = (value: unknown): value is ChallengeStatus =>
  value === 'pending' ||
  value === 'accepted' ||
  value === 'declined' ||
  value === 'finished' ||
  value === 'expired';

const isChallenge = (value: unknown): value is ChallengeSummary =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.challengerId === 'string' &&
  typeof value.opponentId === 'string' &&
  typeof value.challengerUsername === 'string' &&
  typeof value.opponentUsername === 'string' &&
  isStatus(value.status) &&
  isNullableNumber(value.challengerScore) &&
  isNullableNumber(value.opponentScore) &&
  (typeof value.winnerId === 'string' || value.winnerId === null) &&
  typeof value.createdAt === 'string' &&
  typeof value.expiresAt === 'string' &&
  (typeof value.finishedAt === 'string' || value.finishedAt === null) &&
  typeof value.questionCount === 'number' &&
  Number.isInteger(value.questionCount);

const isMixedQuestion = (value: unknown): value is MixedQuestion =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.categoryId === 'number' &&
  (value.format === 'map' || value.format === 'text') &&
  typeof value.prompt === 'string' &&
  typeof value.hint === 'string' &&
  (value.imageUrl === undefined || typeof value.imageUrl === 'string') &&
  (value.imageAlt === undefined || typeof value.imageAlt === 'string');

const post = (path: string, body: unknown = {}) =>
  requestJson(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export const getChallenges = async (): Promise<ChallengeSummary[]> => {
  const data = await requestJson('/challenges');
  if (!isRecord(data) || !Array.isArray(data.challenges) || !data.challenges.every(isChallenge)) {
    throw new TypeError('Invalid challenges returned by the API');
  }
  return data.challenges;
};

export const createChallenge = async (opponentUsername: string): Promise<void> => {
  const data = await post('/challenges', { opponentUsername });
  if (!isRecord(data) || typeof data.id !== 'string') {
    throw new TypeError('Invalid challenge returned by the API');
  }
};

export const acceptChallenge = async (challengeId: string): Promise<void> => {
  await post(`/challenges/${encodeURIComponent(challengeId)}/accept`);
};

export const declineChallenge = async (challengeId: string): Promise<void> => {
  await post(`/challenges/${encodeURIComponent(challengeId)}/decline`);
};

export const startChallenge = async (challengeId: string): Promise<MixedGame> => {
  const data = await post(`/challenges/${encodeURIComponent(challengeId)}/start`);
  if (
    !isRecord(data) ||
    typeof data.gameId !== 'string' ||
    !Array.isArray(data.questions) ||
    !data.questions.every(isMixedQuestion)
  ) {
    throw new TypeError('Invalid challenge game returned by the API');
  }
  return { id: data.gameId, questions: data.questions };
};
