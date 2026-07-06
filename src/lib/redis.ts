// =====================================================================
// TournamentHub Pro — Redis client (production-grade, distributed)
// =====================================================================
//
// Singleton ioredis client with:
//   - Connection pooling (single long-lived connection multiplexed;
//     ioredis pipelines commands automatically)
//   - Automatic reconnect with exponential backoff
//   - Health-check helper used by the rate limiter's fallback strategy
//   - Graceful degradation: if Redis is unreachable, callers get `null`
//     and can fall back to an in-process fail-open or fail-closed policy
//     (the rate limiter uses fail-OPEN for non-critical endpoints and
//     fail-CLOSED for sensitive ones — see rate-limit-config.ts)
//   - Structured logging of every connection event and command failure
//
// Used by:
//   - src/lib/rate-limiter.ts (distributed sliding-window rate limiter)
//   - future: session store, pub/sub for tournament chat, BullMQ queues
//
// Env vars:
//   REDIS_URL                — ioredis connection string
//                              (redis://:password@host:6379/0)
//   REDIS_TLS                — "true" to enable TLS (rediss://)
//   REDIS_KEY_PREFIX         — key namespace (default "th:")
//   REDIS_CONNECT_TIMEOUT_MS — initial connect timeout (default 5000)
//   REDIS_MAX_RETRIES        — max reconnect attempts before giving up
//                              (default 10); after this, client stays
//                              disconnected and rate limiter falls back
//   REDIS_LAZY_CONNECT       — "false" to connect on import (default true)
//
// All keys written by this app should be namespaced with the prefix
// above so a shared Redis instance can host multiple services.
// =====================================================================

import Redis, { type RedisOptions } from "ioredis";

// ---------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------

const REDIS_URL = process.env.REDIS_URL;
const REDIS_TLS = process.env.REDIS_TLS === "true";
const KEY_PREFIX = process.env.REDIS_KEY_PREFIX ?? "th:";
const CONNECT_TIMEOUT_MS = Number(process.env.REDIS_CONNECT_TIMEOUT_MS ?? "5000");
const MAX_RETRIES = Number(process.env.REDIS_MAX_RETRIES ?? "10");
const LAZY_CONNECT = process.env.REDIS_LAZY_CONNECT !== "false";

// ---------------------------------------------------------------------
// Logger — writes structured JSON to stdout so it can be scraped by any
// log aggregator (Datadog / Loki / CloudWatch). Falls back to console.
// ---------------------------------------------------------------------

type LogLevel = "info" | "warn" | "error";

function logRedis(level: LogLevel, event: string, meta: Record<string, unknown> = {}) {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    component: "redis",
    event,
    ...meta,
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

// ---------------------------------------------------------------------
// Singleton — survives Next.js HMR in dev
// ---------------------------------------------------------------------

const globalForRedis = globalThis as unknown as {
  __redisClient?: Redis | null;
  __redisAvailable?: boolean;
};

function createClient(): Redis | null {
  if (!REDIS_URL) {
    logRedis("warn", "redis_url_missing", {
      message: "REDIS_URL not set — Redis-backed features will use fallback",
    });
    return null;
  }

  const options: RedisOptions = {
    // Lazy connect so the client doesn't block process startup if Redis
    // is slow to come up. The rate limiter triggers connect on first use.
    lazyConnect: LAZY_CONNECT,
    // Connection-level timeout for the initial TCP handshake.
    connectTimeout: CONNECT_TIMEOUT_MS,
    // Retry strategy: exponential backoff capped at 3s. After MAX_RETRIES
    // failures, we stop trying and rely on the fallback path.
    retryStrategy: (times) => {
      if (times > MAX_RETRIES) {
        logRedis("error", "redis_retry_exhausted", { attempts: times });
        return null; // stop reconnecting
      }
      const delay = Math.min(100 * 2 ** times, 3000);
      return delay;
    },
    maxRetriesPerRequest: 2, // fail fast per-request, don't pile up
    enableOfflineQueue: true, // queue commands while reconnecting (bounded)
    keyPrefix: KEY_PREFIX,
    family: 4, // force IPv4 — some sandboxes have broken IPv6
  };

  if (REDIS_TLS) {
    options.tls = { rejectUnauthorized: true };
  }

  const client = new Redis(REDIS_URL, options);

  // ---- Event handlers -----------------------------------------------
  client.on("connect", () => {
    logRedis("info", "redis_connecting", { url: REDIS_URL.replace(/:[^:@]+@/, ":***@") });
  });

  client.on("ready", () => {
    globalForRedis.__redisAvailable = true;
    logRedis("info", "redis_ready");
  });

  client.on("reconnecting", (delay: number) => {
    globalForRedis.__redisAvailable = false;
    logRedis("warn", "redis_reconnecting", { delayMs: delay });
  });

  client.on("end", () => {
    globalForRedis.__redisAvailable = false;
    logRedis("warn", "redis_connection_closed");
  });

  client.on("error", (err) => {
    globalForRedis.__redisAvailable = false;
    logRedis("error", "redis_error", {
      message: err.message,
      code: (err as any).code,
    });
  });

  return client;
}

// Lazily instantiate — the client is only created on first access so
// apps that don't use Redis (e.g. local dev without Redis) don't crash.
function getRedis(): Redis | null {
  if (globalForRedis.__redisClient === undefined) {
    globalForRedis.__redisClient = createClient();
  }
  return globalForRedis.__redisClient;
}

export const redis = getRedis();

// ---------------------------------------------------------------------
// Health check — ping Redis with a short timeout. Used by the rate
// limiter to decide whether to use Redis or fall back.
// ---------------------------------------------------------------------

let lastHealthCheck = 0;
let lastHealthResult = false;
const HEALTH_CHECK_INTERVAL_MS = 1000; // cache result for 1s

export async function isRedisAvailable(): Promise<boolean> {
  // Fast path: if we already know we're connected, skip the ping
  if (globalForRedis.__redisAvailable && redis?.status === "ready") {
    return true;
  }
  if (!redis) return false;

  // Throttle health checks so we don't ping on every request
  const now = Date.now();
  if (now - lastHealthCheck < HEALTH_CHECK_INTERVAL_MS) {
    return lastHealthResult;
  }
  lastHealthCheck = now;

  try {
    const pong = await Promise.race([
      redis.ping(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("ping timeout")), 500),
      ),
    ]);
    lastHealthResult = pong === "PONG";
  } catch (err: any) {
    lastHealthResult = false;
    logRedis("warn", "redis_health_check_failed", { message: err.message });
  }
  return lastHealthResult;
}

// ---------------------------------------------------------------------
// Graceful shutdown
// ---------------------------------------------------------------------

if (redis) {
  const handleClose = async () => {
    try {
      await redis.quit();
    } catch {
      // ignore
    }
  };
  process.once("SIGINT", handleClose);
  process.once("SIGTERM", handleClose);
  process.once("beforeExit", handleClose);
}

export { KEY_PREFIX };
export default redis;
