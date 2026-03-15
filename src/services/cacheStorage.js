import * as Keychain from 'react-native-keychain';

const CACHE_SERVICE_PREFIX = 'collabspace.cache.';
const CACHE_ACCOUNT = 'cached_payload';

const toServiceName = (cacheKey) => {
  const safeKey = String(cacheKey || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_');
  return `${CACHE_SERVICE_PREFIX}${safeKey}`;
};

export const saveCachedData = async (cacheKey, data) => {
  if (!cacheKey) return;

  const payload = JSON.stringify({
    savedAt: Date.now(),
    data,
  });

  await Keychain.setGenericPassword(CACHE_ACCOUNT, payload, {
    service: toServiceName(cacheKey),
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
};

export const getCachedData = async (cacheKey) => {
  if (!cacheKey) return null;

  const credentials = await Keychain.getGenericPassword({
    service: toServiceName(cacheKey),
  });

  if (!credentials) return null;

  try {
    const parsed = JSON.parse(credentials.password);
    return parsed?.data ?? null;
  } catch {
    return null;
  }
};
