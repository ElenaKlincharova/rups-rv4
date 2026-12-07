import { getMapGeoData as getApiMapGeoData } from '../api/apiGeoService';

export const getMapGeoData = (signal?: AbortSignal) => getApiMapGeoData(signal);
