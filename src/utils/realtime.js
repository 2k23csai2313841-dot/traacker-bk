import jwt from "jsonwebtoken";
import { Server } from "socket.io";

const cookieName = "applytrack_session";

export function createRealtimeServer(httpServer, corsOptions) {
  const io = new Server(httpServer, { cors: corsOptions });

  io.use((socket, next) => {
    try {
      const cookieHeader = socket.handshake.headers.cookie || "";
      const cookieToken = cookieHeader
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${cookieName}=`))
        ?.slice(cookieName.length + 1);
      const token = socket.handshake.auth?.token || cookieToken;
      if (!token) return next(new Error("Authentication required"));
      const user = jwt.verify(decodeURIComponent(token), process.env.JWT_SECRET);
      socket.data.userId = user.sub;
      return next();
    } catch {
      return next(new Error("Authentication required"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(String(socket.data.userId));
  });

  return io;
}

export function emitApplicationChange(io, userId, event, application, activity) {
  const room = String(userId);
  const payload = {
    application,
    activity,
    changedAt: new Date().toISOString(),
  };
  io.to(room).emit(event, payload);
  io.to(room).emit("dashboard:updated", payload);
  io.to(room).emit("calendar:updated", payload);
  io.to(room).emit("notification:created", {
    id: `${Date.now()}-${application?._id || "app"}`,
    message: activity
      ? `${activity.action.replace("_", " ")} ${activity.companyName}`
      : "Application data updated",
    createdAt: payload.changedAt,
  });
}
