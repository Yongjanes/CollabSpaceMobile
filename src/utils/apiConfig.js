const DEV_API_BASE_URL = 'http://13.204.88.211/api/v1';
const PROD_API_BASE_URL = 'http://13.204.88.211/api/v1';

export const API_BASE_URL = __DEV__ ? DEV_API_BASE_URL : PROD_API_BASE_URL;
export const DEFAULT_TIMEOUT_MS = 10000;
export const DEFAULT_RETRY_COUNT = 1;
