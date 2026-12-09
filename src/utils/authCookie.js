export const authCookieName = "applytrack_session";

export function getAuthCookieOptions(isProduction) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    ...(isProduction ? { partitioned: true } : {}),
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}
