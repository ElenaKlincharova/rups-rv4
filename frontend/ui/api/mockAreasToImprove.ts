import type { AreasToImprove } from './types';

export const getMockAreasToImprove = async (): Promise<AreasToImprove> => ({
  categories: [
    { id: 'lakes', name: 'Jezera', accuracy: 42.5, questions: 20, gameModeId: 13 },
    { id: 'geopolitics', name: 'Geopolitika', accuracy: 61, questions: 10, gameModeId: 5 },
    { id: 'rivers', name: 'Reke', accuracy: 68.3, questions: 30, gameModeId: 7 },
  ],
  continents: [
    { id: 'africa', name: 'Afrika', accuracy: 55.2, questions: 25 },
    { id: 'oceania', name: 'Oceanija', accuracy: 71, questions: 12 },
  ],
  minQuestions: 10,
  goodAccuracy: 85,
});