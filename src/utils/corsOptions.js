export function createCorsOptions(origins) {
  const allowedOrigins = new Set(
    origins.filter(Boolean).map((origin) => origin.replace(/\/$/, "")),
  );

  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(new Error("Origin is not allowed by CORS"));
    },
    credentials: true,
  };
}
