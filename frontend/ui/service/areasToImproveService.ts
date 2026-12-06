import { getAreasToImprove as getApiAreasToImprove } from "../api/apiAreasToImproveService";
import { getMockAreasToImprove } from "../api/mockAreasToImprove";
import type { AreasToImprove } from "../api/types";

const service = process.env.NEXT_PUBLIC_USE_MOCK_QUESTIONS === "true"
  ? { getAreasToImprove: getMockAreasToImprove }
  : { getAreasToImprove: getApiAreasToImprove };

export const getAreasToImprove = (): Promise<AreasToImprove> => service.getAreasToImprove();