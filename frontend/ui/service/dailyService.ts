import { getMockDailyClassOverview } from '../api/mockDaily';
import type { DailyClassOverview } from '../api/mockDaily';

// Razredna lestvica in dvoboji še nimajo strežnika; ko bo API pripravljen,
// se tukaj zamenja implementacija po vzoru questionsService.ts.
export const getDailyClassOverview = (): Promise<DailyClassOverview> => getMockDailyClassOverview();
