import { getGameHistory as getApiGameHistory } from "../api/apiGameHistoryService";
import type { GameHistoryPage } from "../api/types";

export const getGameHistory = (limit: number, offset: number): Promise<GameHistoryPage> =>
  getApiGameHistory(limit, offset);