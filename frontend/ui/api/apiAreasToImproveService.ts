import { requestJson } from './api';
import type { AreasToImprove } from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isArea = (value: unknown) =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  typeof value.accuracy === 'number' &&
  typeof value.questions === 'number';

const isCategory = (value: unknown) =>
  isArea(value) && isRecord(value) && (value.gameModeId === null || typeof value.gameModeId === 'number');

export const getAreasToImprove = async (): Promise<AreasToImprove> => {
  const data = await requestJson('/me/areas-to-improve');

  if (
    !isRecord(data) ||
    !Array.isArray(data.categories) ||
    !data.categories.every(isCategory) ||
    !Array.isArray(data.continents) ||
    !data.continents.every(isArea) ||
    typeof data.minQuestions !== 'number' ||
    typeof data.goodAccuracy !== 'number'
  ) {
    throw new TypeError('Invalid areas to improve returned by the API');
  }

  return data as unknown as AreasToImprove;
};