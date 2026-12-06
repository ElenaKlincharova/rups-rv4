import { useEffect, useRef, useState } from 'react';
import type { LeaderboardContent, LeaderboardEntry } from '@meridiani/components';
import { getLeaderboard } from '@/service/questionsService';
import { gameText } from './gameText';
import { GAME_MODES, type GameMode } from './useGame';

export const LEADERBOARD_CONTENT: LeaderboardContent = {
  ...gameText.leaderboard,
};

export const leaderboardTabs = (modes: GameMode[]) =>
  modes.map(({ id, name }) => ({
    id: String(id),
    label: name,
  }));

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : gameText.errors.unknown);

export function useLeaderboard(userId?: string) {
  const [data, setData] = useState<{ modeId: number; entries: LeaderboardEntry[] } | null>(null);
  const [modeId, setModeId] = useState(GAME_MODES[0].id);
  const [loadingModeId, setLoadingModeId] = useState<number | null>(GAME_MODES[0].id);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    setLoadingModeId(modeId);
    setError(null);
    const id = ++requestId.current;

    void getLeaderboard(modeId)
      .then((entries) => {
        if (id === requestId.current) setData({ modeId, entries });
      })
      .catch((caught: unknown) => {
        if (id === requestId.current) {
          setError(gameText.errors.leaderboardUnavailable(errorMessage(caught)));
        }
      })
      .finally(() => {
        if (id === requestId.current) setLoadingModeId(null);
      });

    return () => {
      if (id === requestId.current) requestId.current += 1;
    };
  }, [modeId, userId]);

  const selectTab = (tabId: string) => {
    const nextModeId = Number(tabId);
    if (nextModeId === modeId) return;
    setModeId(nextModeId);
    setLoadingModeId(nextModeId);
    setError(null);
  };

  return {
    entries: data?.modeId === modeId ? data.entries : [],
    activeTabId: String(modeId),
    isLoading: loadingModeId === modeId,
    error: loadingModeId === null ? error : null,
    selectTab,
  };
}
