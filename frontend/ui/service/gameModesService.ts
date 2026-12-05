import { getGameModes as getApiGameModes } from "../api/apiGameModesService";
import { getMockGameModes } from "../api/mockGameModes";
import type { GameModeInfo } from "../api/types";

const service = process.env.NEXT_PUBLIC_USE_MOCK_QUESTIONS === "true"
  ? { getGameModes: getMockGameModes }
  : { getGameModes: getApiGameModes };

export const getGameModes = (): Promise<GameModeInfo[]> => service.getGameModes();