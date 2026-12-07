import { useEffect, useState } from 'react';
import { getGameModes } from '@/service/gameModesService';
import { GAME_MODES, type GameMode } from './useGame';

type GameModesState = {
  modes: GameMode[];
  isLoading: boolean;
  error: string | null;
};

// Katere načine igre aplikacija ponuja in v kakšnem vrstnem redu, določa backend.
export function useGameModes(): GameModesState {
  const [state, setState] = useState<GameModesState>({
    modes: [],
    isLoading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;

    void getGameModes()
      .then((available) => {
        if (!active) return;
        setState({
          modes: available.flatMap(({ id, kind }) => {
            const mode = GAME_MODES.find((known) => known.id === id && known.kind === kind);
            return mode ? [mode] : [];
          }),
          isLoading: false,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          modes: [],
          isLoading: false,
          error: error instanceof Error ? error.message : 'Načinov igre ni bilo mogoče naložiti.',
        });
      });

    return () => {
      active = false;
    };
  }, []);

  return state;
}