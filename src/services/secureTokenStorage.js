import * as Keychain from 'react-native-keychain';

const TOKEN_SERVICE = 'collabspace.auth.tokens';
const TOKEN_ACCOUNT = 'auth_tokens';

export const saveAuthTokens = async ({ accessToken, refreshToken = null }) => {
  if (!accessToken) {
    throw new Error('accessToken is required');
  }

  const payload = JSON.stringify({ accessToken, refreshToken });

  await Keychain.setGenericPassword(TOKEN_ACCOUNT, payload, {
    service: TOKEN_SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
};

export const getAuthTokens = async () => {
  const credentials = await Keychain.getGenericPassword({
    service: TOKEN_SERVICE,
  });

  if (!credentials) {
    return null;
  }

  try {
    return JSON.parse(credentials.password);
  } catch {
    await clearAuthTokens();
    return null;
  }
};

export const getAccessToken = async () => {
  const tokens = await getAuthTokens();
  return tokens?.accessToken ?? null;
};

export const clearAuthTokens = async () => {
  await Keychain.resetGenericPassword({ service: TOKEN_SERVICE });
};
