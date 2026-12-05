import { getMockProfileStats, simulateMockGameCompleted } from '../api/mockProfileService';
import type { ProfileStats } from '../api/types';

// Strežnik za statistiko profila še nima končne točke, zato so podatki za zdaj vzorčni.
export const getProfileStats = (): Promise<ProfileStats> => getMockProfileStats();

// Statistika po končani igri. Ko bo strežnik vračal pravi napredek, naj ta funkcija samo ponovno
// pokliče končno točko (simulacija napredka spodaj odpade).
export const getProfileStatsAfterGame = (): Promise<ProfileStats> => {
  simulateMockGameCompleted();
  return getMockProfileStats();
};
