import jwt from "jsonwebtoken";

export function getToken(request) {
  const cookieToken = request.cookies?.applytrack_session;
  const header = request.get("authorization");
  return cookieToken || (header?.startsWith("Bearer ") ? header.slice(7) : null);
}

export function requireAuth(request, response, next) {
  try {
    const token = getToken(request);
    if (!token) {
      return response.status(401).json({ message: "Sign in to continue" });
    }
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    request.userId = payload.sub;
    return next();
  } catch {
    return response.status(401).json({ message: "Your session has expired" });
  }
}
