import { requestJson } from './api';
import type { DailyRanking } from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isEntry = (value: unknown) =>
  isRecord(value) &&
  typeof value.rank === 'number' &&
  typeof value.username === 'string' &&
  typeof value.score === 'number' &&
  typeof value.correctAnswers === 'number' &&
  typeof value.isMe === 'boolean';

const isMe = (value: unknown) =>
  value === null ||
  (isRecord(value) &&
    typeof value.rank === 'number' &&
    typeof value.score === 'number' &&
    typeof value.correctAnswers === 'number');

export const getDailyRanking = async (): Promise<DailyRanking> => {
  const data = await requestJson('/daily/ranking');

  if (
    !isRecord(data) ||
    typeof data.date !== 'string' ||
    typeof data.questionCount !== 'number' ||
    typeof data.participants !== 'number' ||
    !Array.isArray(data.entries) ||
    !data.entries.every(isEntry) ||
    !isMe(data.me)
  ) {
    throw new TypeError('Invalid daily ranking returned by the API');
  }

  return data as unknown as DailyRanking;
};