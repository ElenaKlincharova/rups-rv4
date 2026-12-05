const STORAGE_PREFIX = 'meridiani.daily.';

export type DailyRecord = {
  points: number;
  correct: number;
  total: number;
};

export const todayKey = (now = new Date()): string => {
  const part = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${part(now.getMonth() + 1)}-${part(now.getDate())}`;
};

export const readDailyRecord = (dateKey: string): DailyRecord | null => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_PREFIX + dateKey) ?? 'null');
    if (parsed && typeof parsed === 'object') {
      const { points, correct, total } = parsed as Record<string, unknown>;
      if (typeof points === 'number' && typeof correct === 'number' && typeof total === 'number') {
        return { points, correct, total };
      }
    }
  } catch {
  }
  return null;
};

export const saveDailyRecord = (dateKey: string, record: DailyRecord): void => {
  try {
    localStorage.setItem(STORAGE_PREFIX + dateKey, JSON.stringify(record));
  } catch {
  }
};

export const msUntilNextDay = (now = new Date()): number => {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return nextMidnight.getTime() - now.getTime();
};

const FIRST_CHALLENGE_DAY = Date.UTC(2026, 0, 1);

export const challengeNumber = (dateKey: string): number => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return Math.floor((Date.UTC(year, month - 1, day) - FIRST_CHALLENGE_DAY) / 86_400_000) + 1;
};
