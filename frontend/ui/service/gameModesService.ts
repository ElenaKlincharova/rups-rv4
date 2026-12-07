import { getGameModes as getApiGameModes } from "../api/apiGameModesService";
import type { GameModeInfo } from "../api/types";

export const getGameModes = (): Promise<GameModeInfo[]> => getApiGameModes();