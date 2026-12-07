import {
  acceptChallenge as acceptApiChallenge,
  createChallenge as createApiChallenge,
  declineChallenge as declineApiChallenge,
  getChallenges as getApiChallenges,
  startChallenge as startApiChallenge,
} from '../api/apiChallengeService';

export const getChallenges = () => getApiChallenges();
export const createChallenge = (opponentUsername: string) => createApiChallenge(opponentUsername);
export const acceptChallenge = (challengeId: string) => acceptApiChallenge(challengeId);
export const declineChallenge = (challengeId: string) => declineApiChallenge(challengeId);
export const startChallenge = (challengeId: string) => startApiChallenge(challengeId);
