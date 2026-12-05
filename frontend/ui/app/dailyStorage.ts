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
