import { getProfileStats as getApiProfileStats } from '../api/apiProfileService';
import type { ProfileStats } from '../api/types';

export const getProfileStats = (): Promise<ProfileStats> => getApiProfileStats();

export const getProfileStatsAfterGame = (): Promise<ProfileStats> => getApiProfileStats();
