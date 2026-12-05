import { getMockProfileStats } from '../api/mockProfileService';
import type { ProfileStats } from '../api/types';

// Strežnik za statistiko profila še nima končne točke, zato so podatki za zdaj vzorčni.
export const getProfileStats = (): Promise<ProfileStats> => getMockProfileStats();
