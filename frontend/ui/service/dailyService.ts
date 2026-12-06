import { getMockDailyClassOverview, getMockDailyRanking } from '../api/mockDaily';
import type { DailyClassOverview } from '../api/mockDaily';
import { getDailyRanking as getApiDailyRanking } from '../api/apiDailyService';
import type { DailyRanking } from '../api/types';

export const getDailyClassOverview = (): Promise<DailyClassOverview> => getMockDailyClassOverview();

export const getDailyRanking = (): Promise<DailyRanking> =>
  process.env.NEXT_PUBLIC_USE_MOCK_QUESTIONS === 'true' ? getMockDailyRanking() : getApiDailyRanking();