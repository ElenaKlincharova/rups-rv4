const STORAGE_KEY = 'meridiani.guest';

type GuestStats = { games: number; best: Record<string, number> };

export type GuestGameRecord = {
  games: number;
  best: number;
  isNewRecord: boolean;
};

const EMPTY: GuestStats = { games: 0, best: {} };

const read = (): GuestStats => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (parsed && typeof parsed === 'object' && 'games' in parsed && 'best' in parsed) {
      const { games, best } = parsed as GuestStats;
      if (typeof games === 'number' && best && typeof best === 'object') return { games, best };
    }
  } catch {
  }
  return EMPTY;
};

export function recordGuestGame(modeId: number, points: number): GuestGameRecord {
  const stats = read();
  const key = String(modeId);
  const previousBest = stats.best[key];
  const best = Math.max(previousBest ?? 0, points);
  const next: GuestStats = { games: stats.games + 1, best: { ...stats.best, [key]: best } };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
  }

  return {
    games: next.games,
    best,
    isNewRecord: previousBest !== undefined && points > previousBest,
  };
}
