// =====================================================================
// TournamentHub Pro — Socket.IO Notification Server
// =====================================================================
//
// Standalone Node.js process that runs alongside the Next.js app.
// Handles real-time event delivery to connected clients.
//
// Why a separate process?
//   - Next.js 16 with `output: "standalone"` doesn't support a custom
//     server.js. Running Socket.IO as a separate process keeps the
//     Next.js build clean.
//   - The Socket.IO server can scale independently (e.g. multiple
//     instances behind a sticky-session load balancer).
//
// Startup:
//   node --import tsx src/server-socket.ts
//   (or via the npm script: npm run socket:server)
//
// Environment:
//   SOCKET_PORT        — port to listen on (default 3001)
//   SOCKET_CORS_ORIGIN — allowed origin (default http://localhost:3000)
//   REDIS_URL          — Redis for horizontal scaling (adapter)
//                        When set, multiple Socket.IO instances
//                        synchronize via Redis pub/sub
//
// Authentication:
//   Clients connect with a JWT in the auth payload:
//     io({ auth: { token: "Bearer <jwt>" } })
//   The server decodes the JWT (no signature verification — that's the
//   API's job) and joins the user to a room named `user:<userId>`.
//   All wallet events are emitted to that room only (never broadcast
//   globally).
// =====================================================================

import { createServer } from "http";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import Redis from "ioredis";
import { serverLogger } from "./lib/logger";

// ---------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------

const PORT = Number(process.env.SOCKET_PORT ?? "3001");
const CORS_ORIGIN = process.env.SOCKET_CORS_ORIGIN ?? "http://localhost:3000";
const REDIS_URL = process.env.REDIS_URL;

// ---------------------------------------------------------------------
// JWT decoding (no verification — just extract userId for room join)
// ---------------------------------------------------------------------

function decodeJwtPayload(token: string): { sub?: string; userId?: string; role?: string } | null {
  try {
    const parts = token.replace(/^Bearer\s+/i, "").split(".");
    if (parts.length < 2) return null;
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = Buffer.from(padded, "base64").toString("utf-8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------
// Create HTTP server + Socket.IO
// ---------------------------------------------------------------------

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ["GET", "POST"],
    credentials: true,
  },
  // Connection-level auth — client must send { token: "Bearer <jwt>" }
  // in the handshake. Unauthenticated connections are rejected.
});

// ---------------------------------------------------------------------
// Redis adapter (for horizontal scaling)
// ---------------------------------------------------------------------
//
// When REDIS_URL is set, multiple Socket.IO server instances
// synchronize via Redis pub/sub. This means a user connected to
// instance A will still receive events emitted from instance B.
//
// If REDIS_URL is not set, the server runs in single-instance mode
// (fine for dev, not for production with multiple backend instances).
//

if (REDIS_URL) {
  try {
    const pubClient = new Redis(REDIS_URL);
    const subClient = pubClient.duplicate();
    io.adapter(createAdapter(pubClient, subClient));
    serverLogger.info("socket_io_redis_adapter_connected", { url: REDIS_URL.replace(/:[^:@]+@/, ":***@") });
  } catch (err: any) {
    serverLogger.error("socket_io_redis_adapter_failed", { message: err.message });
  }
} else {
  serverLogger.warn("socket_io_redis_adapter_skipped", {
    message: "REDIS_URL not set — single-instance mode (not for production)",
  });
}

// ---------------------------------------------------------------------
// Connection handler
// ---------------------------------------------------------------------

interface AuthenticatedSocket {
  userId: string | null;
  role: string;
}

io.use((socket, next) => {
  const token = socket.handshake.auth?.token as string | undefined;
  if (!token) {
    return next(new Error("missing_auth_token"));
  }

  const payload = decodeJwtPayload(token);
  if (!payload) {
    return next(new Error("invalid_token"));
  }

  const userId = payload.sub ?? payload.userId ?? null;
  if (!userId) {
    return next(new Error("no_user_id_in_token"));
  }

  // Attach user info to the socket for later use
  (socket.data as AuthenticatedSocket) = {
    userId,
    role: payload.role ?? "user",
  };

  serverLogger.info("socket_io_client_authenticated", {
    userId,
    socketId: socket.id,
  });

  next();
});

io.on("connection", (socket) => {
  const { userId } = socket.data as AuthenticatedSocket;
  if (!userId) {
    socket.disconnect(true);
    return;
  }

  // Join the user's private room — all wallet events are emitted here
  const userRoom = `user:${userId}`;
  void socket.join(userRoom);

  serverLogger.info("socket_io_client_joined", {
    userId,
    socketId: socket.id,
    room: userRoom,
  });

  // Notify the client they're connected
  socket.emit("connected", { userId, socketId: socket.id });

  // Handle client ping (for latency measurement)
  socket.on("ping", (cb: () => void) => {
    if (typeof cb === "function") cb();
  });

  // Handle disconnect
  socket.on("disconnect", (reason) => {
    serverLogger.info("socket_io_client_disconnected", {
      userId,
      socketId: socket.id,
      reason,
    });
  });

  // Handle errors
  socket.on("error", (err) => {
    serverLogger.error("socket_io_client_error", {
      userId,
      socketId: socket.id,
      message: err?.message ?? String(err),
    });
  });
});

// ---------------------------------------------------------------------
// Expose the server to the notification-service via a setter
// ---------------------------------------------------------------------
//
// The Next.js app's wallet-service.ts calls notifyUser() which uses
// the ioServer singleton from notification-service.ts. But this
// Socket.IO server runs in a SEPARATE process, so direct in-memory
// sharing isn't possible.
//
// Solution: the Next.js app emits events to Redis pub/sub
// (channel "wallet:notifications"), and THIS Socket.IO server
// subscribes to that channel and forwards events to the user's room.
//
// This decouples the Next.js app from the Socket.IO server — they
// can scale independently and don't need to share memory.
// ---------------------------------------------------------------------

if (REDIS_URL) {
  const subscriber = new Redis(REDIS_URL);
  const channel = "wallet:notifications";

  subscriber.subscribe(channel, (err, count) => {
    if (err) {
      serverLogger.error("socket_io_pubsub_subscribe_failed", {
        channel,
        message: err.message,
      });
      return;
    }
    serverLogger.info("socket_io_pubsub_subscribed", { channel, subscriptions: count });
  });

  subscriber.on("message", (_channel, message) => {
    try {
      const payload = JSON.parse(message);
      const { userId, event, data } = payload;

      if (!userId || !event) {
        serverLogger.warn("socket_io_pubsub_invalid_message", { payload });
        return;
      }

      // Emit to the user's private room only
      io.to(`user:${userId}`).emit(event, data);

      serverLogger.debug("socket_io_event_forwarded", {
        userId,
        event,
        socketId: "broadcast",
      });
    } catch (err: any) {
      serverLogger.error("socket_io_pubsub_parse_failed", { message: err.message });
    }
  });
}

// ---------------------------------------------------------------------
// Start the server
// ---------------------------------------------------------------------

httpServer.listen(PORT, () => {
  serverLogger.info("socket_io_server_started", {
    port: PORT,
    corsOrigin: CORS_ORIGIN,
    redisAdapter: !!REDIS_URL,
  });
  console.log(`\n🔌 Socket.IO server running on http://localhost:${PORT}`);
  console.log(`   CORS origin: ${CORS_ORIGIN}`);
  console.log(`   Redis adapter: ${REDIS_URL ? "enabled" : "disabled (single-instance)"}\n`);
});

// ---------------------------------------------------------------------
// Graceful shutdown
// ---------------------------------------------------------------------

const shutdown = (signal: string) => {
  serverLogger.info("socket_io_server_shutting_down", { signal });
  console.log(`\n${signal} received, closing Socket.IO server...`);

  io.disconnectSockets(true);
  httpServer.close(() => {
    serverLogger.info("socket_io_server_closed", {});
    process.exit(0);
  });

  // Force exit after 5s if graceful close hangs
  setTimeout(() => process.exit(1), 5000).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
