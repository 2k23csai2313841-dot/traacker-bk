export const authCookieName = "applytrack_session";
export const authSessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;

export function getAuthCookieOptions(isProduction) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    ...(isProduction ? { partitioned: true } : {}),
    path: "/",
    maxAge: authSessionLifetimeMs,
  };
}
