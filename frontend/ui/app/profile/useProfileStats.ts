import { useEffect, useState } from 'react';
import type { ProfileStats } from '@/api/types';
import { getProfileStats } from '@/service/profileService';
import { gameText } from '../gameText';

type State = { stats: ProfileStats | null; error: string | null };

export function useProfileStats(userId: string | undefined) {
  const [state, setState] = useState<State & { forUser?: string }>({ stats: null, error: null });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getProfileStats()
      .then((stats) => {
        if (!cancelled) setState({ stats, error: null, forUser: userId });
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setState({ stats: null, error: caught instanceof Error ? caught.message : gameText.errors.unknown, forUser: userId });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const isCurrent = state.forUser === userId;
  return {
    stats: isCurrent ? state.stats : null,
    error: isCurrent ? state.error : null,
    isLoading: Boolean(userId) && !isCurrent,
  };
}
