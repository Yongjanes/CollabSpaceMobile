import { API_BASE_URL, DEFAULT_RETRY_COUNT, DEFAULT_TIMEOUT_MS } from '../utils/apiConfig';
import { clearAuthTokens, getAccessToken, getAuthTokens, saveAuthTokens } from './secureTokenStorage';
import { readTokensFromPayload } from './authTokenParser';
import { getCachedData, saveCachedData } from './cacheStorage';

let refreshPromise = null;
const pendingCacheRevalidations = new Map();

const buildUrl = path => {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
};

const fetchWithTimeout = async (url, options, timeoutMs) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
};

const parseResponse = async response => {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json();
  }

  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const refreshAccessToken = async () => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const tokens = await getAuthTokens();
      if (!tokens?.refreshToken) {
        await clearAuthTokens();
        return null;
      }

      const response = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens.refreshToken }),
      });

      if (!response.ok) {
        await clearAuthTokens();
        return null;
      }

      const payload = await parseResponse(response);
      const parsed = readTokensFromPayload(payload);
      const accessToken = parsed.accessToken;
      const refreshToken = parsed.refreshToken ?? tokens.refreshToken;

      if (!accessToken) {
        await clearAuthTokens();
        return null;
      }

      await saveAuthTokens({ accessToken, refreshToken });
      return accessToken;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};

const createError = (message, details = {}) => {
  const error = new Error(message);
  Object.assign(error, details);
  return error;
};

const createNoInternetError = (originalError = null) =>
  createError('No internet connection. Please check your network and try again.', {
    code: 'NO_INTERNET',
    cause: originalError || undefined,
  });

const isNetworkError = error => {
  const message = String(error?.message || '').toLowerCase();
  return (
    error?.name === 'AbortError' ||
    message.includes('network request failed') ||
    message.includes('failed to fetch')
  );
};

const buildRequestCacheKey = (method, url) => {
  return `http_cache_${String(method || 'GET').toUpperCase()}_${url}`;
};

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const scheduleCacheRevalidation = (cacheKey, revalidateFn, delayMs = 10000) => {
  if (!cacheKey || typeof revalidateFn !== 'function') return;
  if (pendingCacheRevalidations.has(cacheKey)) return;

  const timeoutId = setTimeout(async () => {
    try {
      await revalidateFn();
    } catch (error) {
      if (!isNetworkError(error)) {
        console.log('Cache revalidation failed:', error?.message || error);
      }
    } finally {
      pendingCacheRevalidations.delete(cacheKey);
    }
  }, delayMs);

  pendingCacheRevalidations.set(cacheKey, timeoutId);
};

export const apiRequest = async (
  path,
  {
    method = 'GET',
    body,
    headers = {},
    includeAuth = true,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retryCount = DEFAULT_RETRY_COUNT,
    params = {},
  } = {},
) => {
  let url = buildUrl(path);
  const normalizedMethod = String(method || 'GET').toUpperCase();
  
  // Add query parameters if provided
  if (Object.keys(params).length > 0) {
    const queryString = new URLSearchParams(params).toString();
    url = `${url}${url.includes('?') ? '&' : '?'}${queryString}`;
  }

  const canUseOfflineCache = normalizedMethod === 'GET';
  const cacheKey = canUseOfflineCache ? buildRequestCacheKey(normalizedMethod, url) : null;
  let cachedData = null;

  if (cacheKey) {
    try {
      cachedData = await getCachedData(cacheKey);
    } catch (cacheError) {
      console.log('Failed to read request cache:', cacheError?.message || cacheError);
    }
  }

  const performNetworkRequest = async ({ timeoutOverride = timeoutMs, retryOverride = retryCount } = {}) => {
    let attempt = 0;
    let refreshed = false;

    while (attempt <= retryOverride) {
      try {
        const token = includeAuth ? await getAccessToken() : null;
        const requestHeaders = {
          'Content-Type': 'application/json',
          ...headers,
        };

        if (token) {
          requestHeaders.Authorization = `Bearer ${token}`;
        }

        const response = await fetchWithTimeout(
          url,
          {
            method: normalizedMethod,
            headers: requestHeaders,
            body: body ? JSON.stringify(body) : undefined,
          },
          timeoutOverride,
        );

        if (response.status === 401 && includeAuth && !refreshed) {
          const nextToken = await refreshAccessToken();
          if (nextToken) {
            refreshed = true;
            continue;
          }
        }

        const data = await parseResponse(response);

        if (!response.ok) {
          throw createError(data?.message || data?.error || `Request failed with status ${response.status}`, {
            status: response.status,
            data,
          });
        }

        if (cacheKey) {
          try {
            await saveCachedData(cacheKey, data);
          } catch (cacheError) {
            console.log('Failed to persist request cache:', cacheError?.message || cacheError);
          }
        }

        return data;
      } catch (error) {
        const canRetryNetworkError = isNetworkError(error);
        const isLastAttempt = attempt === retryOverride;

        if (!canRetryNetworkError || isLastAttempt) {
          throw error;
        }
      }

      attempt += 1;
    }

    throw createError('Request failed after retries');
  };

  if (cacheKey && cachedData) {
    // Hybrid strategy:
    // 1) Try to get fresh data quickly if network is healthy.
    // 2) Fall back to cache fast if network is unavailable/slow.
    // 3) Keep cache updated in background.
    const networkPromise = performNetworkRequest();

    const quickResult = await Promise.race([
      networkPromise
        .then(data => ({ type: 'fresh', data }))
        .catch(error => ({ type: 'error', error })),
      wait(1200).then(() => ({ type: 'timeout' })),
    ]);

    if (quickResult.type === 'fresh') {
      return quickResult.data;
    }

    if (quickResult.type === 'error') {
      if (!isNetworkError(quickResult.error)) {
        throw quickResult.error;
      }

      // When we're offline now, serve cache immediately and retry once later
      // so cache refreshes automatically when internet comes back.
      scheduleCacheRevalidation(cacheKey, () => performNetworkRequest(), 10000);
      return cachedData;
    }

    // Timeout: serve cache now; let in-flight request refresh cache when it finishes.
    networkPromise.catch(error => {
      if (!isNetworkError(error)) {
        console.log('Background refresh failed:', error?.message || error);
      }
    });
    return cachedData;
  }

  try {
    return await performNetworkRequest();
  } catch (error) {
    if (isNetworkError(error)) {
      throw createNoInternetError(error);
    }
    throw error;
  }
};
