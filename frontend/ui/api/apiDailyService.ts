import { requestJson } from './api';
import type { DailyRanking } from './types';

export interface DailyChallengeStatus {
  date: string;
  alreadyPlayed: boolean;
  attempt: {
    score: number | null;
    correctAnswers: number | null;
    finishedAt: string | null;
  } | null;
  questionCount: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNullableNumber = (value: unknown): value is number | null =>
  value === null || isNumber(value);

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

type DailyAttempt = DailyChallengeStatus['attempt'];

const isDailyAttempt = (value: unknown): value is NonNullable<DailyAttempt> =>
  isRecord(value) &&
  isNullableNumber(value.score) &&
  isNullableNumber(value.correctAnswers) &&
  (typeof value.finishedAt === 'string' || value.finishedAt === null);

export const getDailyChallengeStatus = async (): Promise<DailyChallengeStatus> => {
  const data = await requestJson('/mixed-games/daily');

  if (
    !isRecord(data) ||
    typeof data.date !== 'string' ||
    typeof data.alreadyPlayed !== 'boolean' ||
    !Array.isArray(data.questions) ||
    !data.questions.every(
      (question) =>
        isRecord(question) &&
        typeof question.id === 'string' &&
        typeof question.prompt === 'string' &&
        typeof question.hint === 'string',
    ) ||
    !(data.attempt === null || isDailyAttempt(data.attempt))
  ) {
    throw new TypeError('Invalid daily challenge status returned by the API');
  }

  const attempt = data.attempt === null ? null : data.attempt;
  return {
    date: data.date,
    alreadyPlayed: data.alreadyPlayed,
    attempt,
    questionCount: data.questions.length,
  };
};

const isEntry = (value: unknown): value is DailyRanking['entries'][number] =>
  isRecord(value) &&
  isNumber(value.rank) &&
  typeof value.username === 'string' &&
  isNumber(value.score) &&
  isNumber(value.correctAnswers) &&
  typeof value.isMe === 'boolean';

const isMe = (value: unknown): value is DailyRanking['me'] =>
  value === null ||
  (isRecord(value) &&
    isNumber(value.rank) &&
    isNumber(value.score) &&
    isNumber(value.correctAnswers));

export const getDailyRanking = async (): Promise<DailyRanking> => {
  const data = await requestJson('/daily/ranking');

  if (
    !isRecord(data) ||
    typeof data.date !== 'string' ||
    !isNumber(data.questionCount) ||
    !isNumber(data.participants) ||
    !Array.isArray(data.entries) ||
    !data.entries.every(isEntry) ||
    !isMe(data.me)
  ) {
    throw new TypeError('Invalid daily ranking returned by the API');
  }

  return {
    date: data.date,
    questionCount: data.questionCount,
    participants: data.participants,
    entries: data.entries,
    me: data.me,
  };
};