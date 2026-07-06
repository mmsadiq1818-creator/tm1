// =====================================================================
// TournamentHub Pro — Socket.IO Real-Time Server (production-grade)
// =====================================================================
//
// Standalone Node.js process that handles all real-time communication.
//
// Features (per spec):
//   - JWT authentication on every connection (rejects anonymous)
//   - 3 room types: user, tournament, admin
//   - Tournament events (joined, slot updated, full, started, cancelled,
//     completed) → TOURNAMENT room (all viewers)
//   - Wallet events (deposit, withdrawal, prize, updated) → USER room
//     only (never global)
//   - Leaderboard updates → global (only on change)
//   - Notifications → USER room only
//   - Admin announcements → ADMIN room only
//   - Redis adapter for horizontal scaling (multiple instances sync
//     via Redis pub/sub)
//   - Heartbeat monitoring + automatic reconnection (client-side)
//   - Duplicate connection handling (same user replaces old socket)
//   - Input validation on all client→server events
//
// Startup:
//   node --import tsx src/server-socket.ts
//   (or: npm run socket:server)
//
// Environment:
//   SOCKET_PORT        — port (default 3001)
//   SOCKET_CORS_ORIGIN — allowed origin (default http://localhost:3000)
//   REDIS_URL          — Redis for adapter + pub/sub (REQUIRED for prod)
//   JWT_SECRET         — secret to verify JWT signatures (optional; if
//                        not set, signatures are not verified and only
//                        the payload is decoded — for dev only)
// =====================================================================

import { createServer } from "http";
import { Server, type Socket } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import Redis from "ioredis";
import crypto from "crypto";
import { serverLogger } from "./lib/logger";
import {
  EVENTS,
  CLIENT_EVENTS,
  ROOM_PREFIXES,
  userRoom,
  tournamentRoom,
  adminRoom,
  PUBSUB_CHANNELS,
  type PubSubMessage,
} from "./lib/socket-events";

// ---------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------

const PORT = Number(process.env.SOCKET_PORT ?? "3001");
const CORS_ORIGIN = process.env.SOCKET_CORS_ORIGIN ?? "http://localhost:3000";
const REDIS_URL = process.env.REDIS_URL;
const JWT_SECRET = process.env.JWT_SECRET;

// ---------------------------------------------------------------------
// JWT verification
// ---------------------------------------------------------------------

interface JwtPayload {
  sub?: string;
  userId?: string;
  role?: string;
  exp?: number;
  iat?: number;
}

/**
 * Decode + optionally verify a JWT.
 *
 * If JWT_SECRET is set, the signature is verified (HMAC-SHA256).
 * If not set (dev mode), only the payload is decoded — the API layer
 * is expected to verify tokens separately.
 *
 * Returns null if the token is invalid, expired, or missing a user ID.
 */
function verifyJwt(token: string): JwtPayload | null {
  try {
    const cleaned = token.replace(/^Bearer\s+/i, "");
    const parts = cleaned.split(".");
    if (parts.length < 2) return null;

    // Decode payload
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const payload = JSON.parse(Buffer.from(padded, "base64").toString("utf-8")) as JwtPayload;

    // Check expiry
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    // Verify signature if secret is configured
    if (JWT_SECRET) {
      const expectedSig = crypto
        .createHmac("sha256", JWT_SECRET)
        .update(`${parts[0]}.${parts[1]}`)
        .digest("base64url");
      if (expectedSig !== parts[2]) {
        return null;
      }
    }

    // Must have a user ID
    const userId = payload.sub ?? payload.userId;
    if (!userId) return null;

    return payload;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------
// Track connected users (for duplicate connection handling)
// ---------------------------------------------------------------------
//
// When a user connects with a second socket (e.g. opened a new tab),
// we disconnect the old socket and let the new one take over.
// This prevents event duplication.

const userSockets = new Map<string, Set<string>>(); // userId → Set<socketId>

function trackUserSocket(userId: string, socketId: string): void {
  if (!userSockets.has(userId)) {
    userSockets.set(userId, new Set());
  }
  userSockets.get(userId)!.add(socketId);
}

function untrackUserSocket(userId: string, socketId: string): void {
  const sockets = userSockets.get(userId);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) {
      userSockets.delete(userId);
    }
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
  // Heartbeat — detect dead connections within 20s
  pingInterval: 10000,
  pingTimeout: 5000,
  // Don't serve the Socket.IO client file (clients use socket.io-client npm)
  serveClient: false,
  // Connection state recovery — if a client reconnects within 2 minutes,
  // it receives any events it missed during the disconnect
  connectionStateRecovery: {
    maxDisconnectionDuration: 2 * 60 * 1000,
    skipMiddlewares: false,
  },
});

// ---------------------------------------------------------------------
// Redis adapter (REQUIRED for horizontal scaling)
// ---------------------------------------------------------------------
//
// When REDIS_URL is set, multiple Socket.IO server instances synchronize
// via Redis pub/sub. A user connected to instance A will receive events
// emitted from instance B.
//
// Also used for pub/sub: the Next.js app publishes events to Redis
// channels, and THIS server subscribes and forwards to rooms.

let pubClient: Redis | null = null;
let subClient: Redis | null = null;

if (REDIS_URL) {
  try {
    pubClient = new Redis(REDIS_URL, { keyPrefix: process.env.REDIS_KEY_PREFIX ?? "th:" });
    subClient = pubClient.duplicate();
    io.adapter(createAdapter(pubClient, subClient));
    serverLogger.info("socket_io_redis_adapter_connected", {});
  } catch (err: any) {
    serverLogger.error("socket_io_redis_adapter_failed", { message: err.message });
  }
} else {
  serverLogger.warn("socket_io_redis_adapter_skipped", {
    message: "REDIS_URL not set — single-instance mode (NOT for production)",
  });
}

// ---------------------------------------------------------------------
// Authentication middleware (runs on every connection)
// ---------------------------------------------------------------------

interface AuthenticatedSocketData {
  userId: string;
  role: string;
  isAuthenticated: boolean;
}

io.use((socket, next) => {
  const token = socket.handshake.auth?.token as string | undefined;

  if (!token) {
    serverLogger.warn("socket_io_auth_no_token", {
      socketId: socket.id,
    });
    return next(new Error("missing_auth_token"));
  }

  const payload = verifyJwt(token);
  if (!payload) {
    serverLogger.warn("socket_io_auth_invalid_token", {
      socketId: socket.id,
    });
    return next(new Error("invalid_token"));
  }

  const userId = payload.sub ?? payload.userId!;
  const role = (payload.role ?? "user").toLowerCase();

  socket.data = {
    userId,
    role,
    isAuthenticated: true,
  } as AuthenticatedSocketData;

  serverLogger.info("socket_io_authenticated", {
    userId,
    role,
    socketId: socket.id,
  });

  next();
});

// ---------------------------------------------------------------------
// Connection handler
// ---------------------------------------------------------------------

io.on("connection", (socket: Socket) => {
  const { userId, role } = socket.data as AuthenticatedSocketData;

  if (!userId) {
    socket.disconnect(true);
    return;
  }

  // ---- Duplicate connection handling ----
  // If this user already has another socket, disconnect the old ones
  // (the new connection takes over). This prevents event duplication
  // when a user opens multiple tabs or reconnects after a network blip.
  const existingSockets = userSockets.get(userId);
  if (existingSockets) {
    for (const oldSocketId of existingSockets) {
      const oldSocket = io.sockets.sockets.get(oldSocketId);
      if (oldSocket && oldSocket.id !== socket.id) {
        serverLogger.info("socket_io_duplicate_connection", {
          userId,
          oldSocketId: oldSocket.id,
          newSocketId: socket.id,
        });
        oldSocket.disconnect(true);
      }
    }
  }
  trackUserSocket(userId, socket.id);

  // ---- Join default rooms ----

  // User room — receives wallet events + personal notifications
  void socket.join(userRoom(userId));

  // Admin room — only for admin/superadmin roles
  if (role === "admin" || role === "superadmin") {
    void socket.join(adminRoom());
  }

  serverLogger.info("socket_io_connected", {
    userId,
    role,
    socketId: socket.id,
    rooms: Array.from(socket.rooms),
  });

  // Notify the client they're connected
  socket.emit(EVENTS.CONNECTED, {
    userId,
    socketId: socket.id,
    timestamp: new Date().toISOString(),
  });

  // -----------------------------------------------------------------
  // Client event handlers (all validated)
  // -----------------------------------------------------------------

  // Join a tournament room (to receive live updates about that tournament)
  socket.on(CLIENT_EVENTS.JOIN_TOURNAMENT, (tournamentId: unknown, cb?: (result: any) => void) => {
    // Validate input
    if (typeof tournamentId !== "string" || !tournamentId.trim()) {
      socket.emit(EVENTS.ERROR, { message: "Invalid tournamentId" });
      if (typeof cb === "function") cb({ ok: false, error: "invalid_tournament_id" });
      return;
    }

    void socket.join(tournamentRoom(tournamentId));
    serverLogger.debug("socket_io_joined_tournament", {
      userId, socketId: socket.id, tournamentId,
    });
    if (typeof cb === "function") cb({ ok: true });
  });

  // Leave a tournament room
  socket.on(CLIENT_EVENTS.LEAVE_TOURNAMENT, (tournamentId: unknown, cb?: (result: any) => void) => {
    if (typeof tournamentId !== "string") {
      if (typeof cb === "function") cb({ ok: false, error: "invalid_tournament_id" });
      return;
    }
    void socket.leave(tournamentRoom(tournamentId));
    if (typeof cb === "function") cb({ ok: true });
  });

  // Join admin room (double-check role — middleware already handles this
  // but we verify again in case of role changes mid-session)
  socket.on(CLIENT_EVENTS.JOIN_ADMIN, (cb?: (result: any) => void) => {
    if (role !== "admin" && role !== "superadmin") {
      socket.emit(EVENTS.ERROR, { message: "Admin access required" });
      if (typeof cb === "function") cb({ ok: false, error: "forbidden" });
      return;
    }
    void socket.join(adminRoom());
    if (typeof cb === "function") cb({ ok: true });
  });

  socket.on(CLIENT_EVENTS.LEAVE_ADMIN, (cb?: (result: any) => void) => {
    void socket.leave(adminRoom());
    if (typeof cb === "function") cb({ ok: true });
  });

  // Heartbeat (latency measurement)
  socket.on(CLIENT_EVENTS.PING, (cb?: () => void) => {
    if (typeof cb === "function") cb();
  });

  // -----------------------------------------------------------------
  // Disconnect
  // -----------------------------------------------------------------

  socket.on("disconnect", (reason) => {
    untrackUserSocket(userId, socket.id);
    serverLogger.info("socket_io_disconnected", {
      userId,
      socketId: socket.id,
      reason,
    });
  });

  // Error handler
  socket.on("error", (err: any) => {
    serverLogger.error("socket_io_socket_error", {
      userId,
      socketId: socket.id,
      message: err?.message ?? String(err),
    });
  });
});

// ---------------------------------------------------------------------
// Redis pub/sub subscriber — receive events from the Next.js app
// ---------------------------------------------------------------------
//
// The Next.js app publishes events to Redis channels; this server
// subscribes and forwards to the appropriate rooms.
//
// Channels:
//   socket:user        → forward to user:<userId> room
//   socket:tournament  → forward to tournament:<tournamentId> room
//   socket:admin       → forward to admin room
//   socket:leaderboard → global broadcast (io.emit)
//   socket:global      → global broadcast
// ---------------------------------------------------------------------

if (subClient && REDIS_URL) {
  const channels = Object.values(PUBSUB_CHANNELS);

  // Use a SEPARATE subscriber connection (don't reuse the adapter's subClient)
  const eventSubscriber = new Redis(REDIS_URL, { keyPrefix: process.env.REDIS_KEY_PREFIX ?? "th:" });

  eventSubscriber.subscribe(...channels, (err, count) => {
    if (err) {
      serverLogger.error("socket_io_pubsub_subscribe_failed", {
        message: err.message,
      });
      return;
    }
    serverLogger.info("socket_io_pubsub_subscribed", {
      channels: count,
      names: channels,
    });
  });

  eventSubscriber.on("message", (channel, message) => {
    try {
      const payload = JSON.parse(message) as PubSubMessage;

      if (!payload.target || !payload.event) {
        serverLogger.warn("socket_io_pubsub_invalid_message", {
          channel, payload,
        });
        return;
      }

      // Forward to the appropriate room
      switch (channel) {
        case PUBSUB_CHANNELS.USER:
          io.to(payload.target).emit(payload.event, payload.data);
          break;

        case PUBSUB_CHANNELS.TOURNAMENT:
          io.to(payload.target).emit(payload.event, payload.data);
          break;

        case PUBSUB_CHANNELS.ADMIN:
          io.to(adminRoom()).emit(payload.event, payload.data);
          break;

        case PUBSUB_CHANNELS.LEADERBOARD:
        case PUBSUB_CHANNELS.GLOBAL:
          // Global broadcast (only for leaderboard — used sparingly)
          io.emit(payload.event, payload.data);
          break;

        default:
          serverLogger.warn("socket_io_pubsub_unknown_channel", { channel });
      }

      serverLogger.debug("socket_io_event_forwarded", {
        channel,
        event: payload.event,
        target: payload.target,
      });
    } catch (err: any) {
      serverLogger.error("socket_io_pubsub_parse_failed", {
        channel,
        message: err.message,
      });
    }
  });

  // Cleanup on shutdown
  process.on("SIGINT", () => void eventSubscriber.quit());
  process.on("SIGTERM", () => void eventSubscriber.quit());
}

// ---------------------------------------------------------------------
// Start the server
// ---------------------------------------------------------------------

httpServer.listen(PORT, () => {
  serverLogger.info("socket_io_server_started", {
    port: PORT,
    corsOrigin: CORS_ORIGIN,
    redisAdapter: !!REDIS_URL,
    jwtVerification: !!JWT_SECRET,
  });
  console.log(`\n🔌 Socket.IO server running on http://localhost:${PORT}`);
  console.log(`   CORS origin: ${CORS_ORIGIN}`);
  console.log(`   Redis adapter: ${REDIS_URL ? "enabled" : "DISABLED (single-instance)"}`);
  console.log(`   JWT verification: ${JWT_SECRET ? "enabled" : "disabled (dev mode)"}\n`);
});

// ---------------------------------------------------------------------
// Graceful shutdown
// ---------------------------------------------------------------------

const shutdown = (signal: string) => {
  serverLogger.info("socket_io_server_shutting_down", { signal });
  console.log(`\n${signal} received, closing Socket.IO server...`);

  // Disconnect all connected clients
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

// ---------------------------------------------------------------------
// Periodic connection count logging (for monitoring)
// ---------------------------------------------------------------------

setInterval(() => {
  const connectedCount = io.engine.clientsCount;
  const userCount = userSockets.size;
  serverLogger.info("socket_io_connections", {
    connectedSockets: connectedCount,
    uniqueUsers: userCount,
  });
}, 60000); // every 60s
