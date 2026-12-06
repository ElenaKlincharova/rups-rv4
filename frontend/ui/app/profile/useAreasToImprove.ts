import { useEffect, useState } from 'react';
import type { AreasToImprove } from '@/api/types';
import { getAreasToImprove } from '@/service/areasToImproveService';
import { gameText } from '../gameText';

type State = { forUser?: string; areas: AreasToImprove | null; error: string | null };

export function useAreasToImprove(userId: string | undefined) {
  const [state, setState] = useState<State>({ areas: null, error: null });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getAreasToImprove()
      .then((areas) => {
        if (!cancelled) setState({ forUser: userId, areas, error: null });
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setState({ forUser: userId, areas: null, error: caught instanceof Error ? caught.message : gameText.errors.unknown });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const isCurrent = state.forUser === userId;
  return {
    areas: isCurrent ? state.areas : null,
    error: isCurrent ? state.error : null,
    isLoading: Boolean(userId) && !isCurrent,
  };
}