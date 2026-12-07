import { getAreasToImprove as getApiAreasToImprove } from "../api/apiAreasToImproveService";
import type { AreasToImprove } from "../api/types";

export const getAreasToImprove = (): Promise<AreasToImprove> => getApiAreasToImprove();