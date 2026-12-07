import { requestJson } from './api';
import type {
  BadgeIcon,
  ProfileBadge,
  ProfileMetric,
  ProfileStats,
} from './types';

type ProfileSummary = {
  level: { level: number; xp: number };
  totals: ProfileStats['totals'];
  categories: ProfileMetric[];
  continents: ProfileMetric[];
  badges: ProfileBadge[];
};

type ScorePeriod = {
  period: string;
  map: { correctAnswers: number; totalQuestions: number };
  countryGuess: { correctAnswers: number; totalQuestions: number };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isMetric = (value: unknown): value is ProfileMetric =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  isNumber(value.accuracy);

const isBadgeIcon = (value: unknown): value is BadgeIcon =>
  value === 'compass' ||
  value === 'flame' ||
  value === 'drop' ||
  value === 'flag' ||
  value === 'trophy';

const isBadge = (value: unknown): value is ProfileBadge =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  typeof value.description === 'string' &&
  typeof value.unlocked === 'boolean' &&
  isBadgeIcon(value.icon);

const isProfileSummary = (value: unknown): value is ProfileSummary =>
  isRecord(value) &&
  isRecord(value.level) &&
  isNumber(value.level.level) &&
  isNumber(value.level.xp) &&
  isRecord(value.totals) &&
  isNumber(value.totals.gamesPlayed) &&
  isNumber(value.totals.questionsAnswered) &&
  isNumber(value.totals.accuracy) &&
  isNumber(value.totals.totalPoints) &&
  Array.isArray(value.categories) &&
  value.categories.every(isMetric) &&
  Array.isArray(value.continents) &&
  value.continents.every(isMetric) &&
  Array.isArray(value.badges) &&
  value.badges.every(isBadge);

const isScorePeriod = (value: unknown): value is ScorePeriod =>
  isRecord(value) &&
  typeof value.period === 'string' &&
  isRecord(value.map) &&
  isNumber(value.map.correctAnswers) &&
  isNumber(value.map.totalQuestions) &&
  isRecord(value.countryGuess) &&
  isNumber(value.countryGuess.correctAnswers) &&
  isNumber(value.countryGuess.totalQuestions);

const profileTrend = (data: unknown): ProfileStats['trend'] => {
  if (!isRecord(data) || !Array.isArray(data.results) || !data.results.every(isScorePeriod)) {
    throw new TypeError('Invalid score history returned by the API');
  }

  return data.results.map((period) => {
    const correct = period.map.correctAnswers + period.countryGuess.correctAnswers;
    const total = period.map.totalQuestions + period.countryGuess.totalQuestions;
    return {
      date: period.period,
      accuracy: total === 0 ? 0 : Number(((correct / total) * 100).toFixed(1)),
    };
  });
};

export const getProfileStats = async (): Promise<ProfileStats> => {
  const [summaryData, historyData] = await Promise.all([
    requestJson('/me/stats'),
    requestJson('/me/score-history?groupBy=day'),
  ]);

  if (!isProfileSummary(summaryData)) {
    throw new TypeError('Invalid profile statistics returned by the API');
  }

  return {
    level: {
      level: summaryData.level.level,
      title: 'Raziskovalec',
      xp: summaryData.level.xp % 100,
      xpForNextLevel: 100,
      nextLevel: summaryData.level.level + 1,
      nextTitle: 'Raziskovalec',
    },
    totals: summaryData.totals,
    trend: profileTrend(historyData),
    categories: summaryData.categories,
    continents: summaryData.continents,
    badges: summaryData.badges,
  };
};
