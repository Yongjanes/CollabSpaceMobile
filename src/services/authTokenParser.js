export const getResponseData = payload => payload?.data ?? payload;

export const readTokensFromPayload = payload => {
  const data = getResponseData(payload);
  const nested = typeof data === 'object' && data !== null ? data : {};
  const deeper = typeof nested.data === 'object' && nested.data !== null ? nested.data : {};
  const tokenBag = typeof nested.tokens === 'object' && nested.tokens !== null ? nested.tokens : {};
  const root = typeof payload === 'object' && payload !== null ? payload : {};

  const accessToken =
    nested.accessToken ??
    deeper.accessToken ??
    tokenBag.accessToken ??
    root.accessToken ??
    null;

  const refreshToken =
    nested.refreshToken ??
    deeper.refreshToken ??
    tokenBag.refreshToken ??
    root.refreshToken ??
    null;

  return { accessToken, refreshToken, data };
};
