import {
  getDailyChallengeStatus as getApiDailyChallengeStatus,
  getDailyRanking as getApiDailyRanking,
} from '../api/apiDailyService';
import type { DailyRanking } from '../api/types';

export const getDailyRanking = (): Promise<DailyRanking> => getApiDailyRanking();
export const getDailyChallengeStatus = () => getApiDailyChallengeStatus();