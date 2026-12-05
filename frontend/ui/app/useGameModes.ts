import { useEffect, useState } from 'react';
import { getGameModes } from '@/service/gameModesService';
import { GAME_MODES, type GameMode } from './useGame';

// Katere načine igre aplikacija ponuja in v kakšnem vrstnem redu, določa backend.
export function useGameModes(): GameMode[] {
  const [modes, setModes] = useState<GameMode[]>(GAME_MODES);

  useEffect(() => {
    let active = true;

    void getGameModes()
      .then((available) => {
        if (!active) return;
        setModes(
          available.flatMap(({ id, kind }) => {
            const mode = GAME_MODES.find((known) => known.id === id && known.kind === kind);
            return mode ? [mode] : [];
          }),
        );
      })
      .catch((error: unknown) => {
        // Brez povezave z API-jem ostane seznam iz GAME_MODES, da se igra še vedno lahko začne
        console.warn('Načinov igre ni bilo mogoče naložiti', error);
      });

    return () => {
      active = false;
    };
  }, []);

  return modes;
}