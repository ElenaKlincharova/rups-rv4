import { useCallback, useEffect, useState } from 'react';
import type { GameHistoryEntry, ProfileHistoryEntry } from '@/api/types';
import { getGameHistory } from '@/service/gameHistoryService';
import { gameText } from '../gameText';
import { GAME_MODES } from '../useGame';

const PAGE_SIZE = 10;

type State = {
  forUser?: string;
  games: GameHistoryEntry[];
  total: number;
  error: string | null;
  isLoadingMore: boolean;
};

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : gameText.errors.unknown);

const toTableEntry = (game: GameHistoryEntry): ProfileHistoryEntry => ({
  id: game.id,
  category: GAME_MODES.find(({ id }) => id === game.gameModeId)?.name ?? gameText.profilePage.historyUnknownMode,
  playedAt: game.playedAt,
  correct: game.correct,
  total: game.total,
  points: game.points,
});

export function useGameHistory(userId: string | undefined) {
  const [state, setState] = useState<State>({ games: [], total: 0, error: null, isLoadingMore: false });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getGameHistory(PAGE_SIZE, 0)
      .then((page) => {
        if (!cancelled) setState({ forUser: userId, games: page.games, total: page.total, error: null, isLoadingMore: false });
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ forUser: userId, games: [], total: 0, error: errorMessage(error), isLoadingMore: false });
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const isCurrent = state.forUser === userId;

  const loadMore = useCallback(() => {
    if (!isCurrent || state.isLoadingMore) return;
    setState((current) => ({ ...current, isLoadingMore: true }));

    getGameHistory(PAGE_SIZE, state.games.length)
      .then((page) => {
        setState((current) => ({
          ...current,
          games: [...current.games, ...page.games],
          total: page.total,
          error: null,
          isLoadingMore: false,
        }));
      })
      .catch((error: unknown) => {
        setState((current) => ({ ...current, error: errorMessage(error), isLoadingMore: false }));
      });
  }, [isCurrent, state.isLoadingMore, state.games.length]);

  const games = isCurrent ? state.games : [];

  return {
    entries: games.map(toTableEntry),
    error: isCurrent ? state.error : null,
    isLoading: Boolean(userId) && !isCurrent,
    isLoadingMore: isCurrent && state.isLoadingMore,
    hasMore: isCurrent && state.games.length < state.total,
    loadMore,
  };
}