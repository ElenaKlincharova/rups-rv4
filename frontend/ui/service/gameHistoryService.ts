import { getGameHistory as getApiGameHistory } from "../api/apiGameHistoryService";
import { getMockGameHistory } from "../api/mockGameHistory";
import type { GameHistoryPage } from "../api/types";

const service = process.env.NEXT_PUBLIC_USE_MOCK_QUESTIONS === "true"
  ? { getGameHistory: getMockGameHistory }
  : { getGameHistory: getApiGameHistory };

export const getGameHistory = (limit: number, offset: number): Promise<GameHistoryPage> =>
  service.getGameHistory(limit, offset);