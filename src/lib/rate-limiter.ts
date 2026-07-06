// =====================================================================
// TournamentHub Pro — Distributed sliding-window rate limiter
// =====================================================================
//
// Implementation:
//   - Sliding Window algorithm using a Redis Sorted Set (ZSET) per key.
//   - Each request adds a member (unique ID) with score = current timestamp.
//   - Before adding, we remove members older than `windowSeconds` and count
//     the remaining ones. If count >= limit, request is denied.
//   - All steps run atomically inside a single Lua script, so concurrent
//     requests from multiple backend instances cannot race.
//
// Why ZSET (not Redis's built-in INCR + EXPIRE fixed window)?
//   - Fixed-window rate limiting has a boundary problem: at the edge of
//     two windows, a client can do 2× the limit. Sliding window gives
//     accurate, fair limiting at all times.
//   - ZSET memory is O(N) where N is the request count in the window.
//     For our limits (max ~500/window) this is trivial.
//   - We use ZREMRANGEBYSCORE to evict expired entries on every call, so
//     keys automatically shrink. Combined with a per-key EXPIRE (set to
//     2× windowSeconds as a safety net), no manual cleanup is needed.
//
// Why Lua?
//   - The check + insert + count must be atomic. Without Lua, we'd need
//     MULTI/EXEC + WATCH which is slower and more error-prone.
//   - Lua runs in Redis's single-threaded event loop — no race conditions
//     even with 1000s of concurrent backend connections.
//
// Fallback strategy:
//   - If Redis is unreachable, the limiter consults the endpoint's
//     `fallback` policy:
//       "fail_open"   → request allowed (with a warning log)
//       "fail_closed" → request denied with 503 (with an error log)
//   - This decision is cached for 1s (see isRedisAvailable) so we don't
//     hammer Redis with health checks during an outage.
//
// Performance:
//   - Each check is 1 Redis round-trip (~0.5ms on local, ~2ms across AZ).
//   - The Lua script is loaded once via EVALSHA; subsequent calls use the
//     SHA cache so we only send ~80 bytes per request.
//   - Supports 1000+ concurrent connections via ioredis pipelining.
// =====================================================================

import { redis, isRedisAvailable } from "./redis";
import {
  getRateLimitConfig,
  resolveRole,
  type RateLimitConfig,
  type UserRole,
  type FallbackPolicy,
} from "./rate-limit-config";
import type { RateLimitEndpointValue } from "./rate-limit-config";

// ---------------------------------------------------------------------
// Logging — structured JSON for log aggregators
// ---------------------------------------------------------------------

type LogLevel = "info" | "warn" | "error";

function logRateLimit(
  level: LogLevel,
  event: string,
  meta: Record<string, unknown> = {},
) {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    component: "rate_limiter",
    event,
    ...meta,
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

// ---------------------------------------------------------------------
// Result type
// ---------------------------------------------------------------------

export interface RateLimitResult {
  /** Whether the request is allowed. */
  allowed: boolean;
  /** The configured limit for this endpoint+role. */
  limit: number;
  /** Requests remaining in the current window. */
  remaining: number;
  /** Unix timestamp (seconds) when the window resets and limit refreshes. */
  resetAt: number;
  /** Endpoint that was checked. */
  endpoint: string;
  /** Role used for the check. */
  role: UserRole;
  /** Identifier that was rate-limited (userId or ip). */
  identifier: string;
  /** True if Redis was unavailable and we used the fallback policy. */
  fallbackUsed: boolean;
  /** Reason for denial, if any. */
  reason?: string;
}

// ---------------------------------------------------------------------
// Lua script — atomic sliding-window check
// ---------------------------------------------------------------------
//
// KEYS[1] = the ZSET key (already prefixed by ioredis keyPrefix)
// ARGV[1] = current timestamp in milliseconds (float)
// ARGV[2] = window start timestamp in milliseconds (current - windowSeconds*1000)
// ARGV[3] = limit (integer)
// ARGV[4] = unique request ID (used as ZSET member)
// ARGV[5] = key TTL in seconds (2 * windowSeconds — safety net for cleanup)
//
// Returns: { allowed (0/1), remaining (int), resetAt (int seconds) }
// =====================================================================

const SLIDING_WINDOW_LUA = `
-- Trim entries older than the window
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[2])

-- Count current entries
local count = redis.call('ZCARD', KEYS[1])

local limit = tonumber(ARGV[3])
local allowed = 0
if count < limit then
  -- Add this request with score = current timestamp
  redis.call('ZADD', KEYS[1], ARGV[1], ARGV[4])
  -- Refresh the TTL so the key auto-expires when idle
  redis.call('EXPIRE', KEYS[1], ARGV[5])
  count = count + 1
  allowed = 1
end

-- Reset time = the oldest entry's timestamp + windowSeconds
local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
local resetAt
if oldest and oldest[2] then
  resetAt = math.floor(tonumber(oldest[2]) / 1000) + tonumber(ARGV[5]) / 2
else
  resetAt = math.floor(tonumber(ARGV[1]) / 1000) + tonumber(ARGV[5]) / 2
end

return { allowed, limit - count, resetAt }
`;

let luaSha: string | null = null;

async function loadLuaScript(): Promise<void> {
  if (!redis || luaSha) return;
  try {
    const sha = await redis.script("LOAD", SLIDING_WINDOW_LUA);
    luaSha = typeof sha === "string" ? sha : String(sha);
    logRateLimit("info", "lua_script_loaded", { sha: luaSha });
  } catch (err: any) {
    logRateLimit("error", "lua_script_load_failed", { message: err.message });
    // Will fall back to EVAL on each call
    luaSha = null;
  }
}

// ---------------------------------------------------------------------
// Identifier generation
// ---------------------------------------------------------------------

/**
 * Build the rate-limit identifier for a request.
 *
 * Security rule (per spec): never rely only on IP for authenticated
 * requests. Authenticated users are limited by their userId; IP is only
 * used as a secondary key for guests.
 *
 * For guests, we use IP. If the IP can't be determined (e.g. localhost
 * dev), fall back to a per-process default so dev doesn't blow up.
 */
export function buildIdentifier(opts: {
  userId?: string | null;
  role?: UserRole;
  ip?: string | null;
}): { identifier: string; key: string; ip: string | null } {
  const role = opts.role ?? "guest";
  const ip = opts.ip ?? null;

  if (role !== "guest" && opts.userId) {
    return {
      identifier: opts.userId,
      key: `u:${opts.userId}`,
      ip,
    };
  }
  // Guest — use IP
  const safeIp = ip ?? "unknown";
  return {
    identifier: safeIp,
    key: `ip:${safeIp}`,
    ip,
  };
}

// ---------------------------------------------------------------------
// Core check function
// ---------------------------------------------------------------------

export interface CheckRateLimitOptions {
  endpoint: RateLimitEndpointValue;
  userId?: string | null;
  role?: string | null;
  ip?: string | null;
  /** Override the identifier (rarely needed — used for testing). */
  identifierOverride?: string;
}

export async function checkRateLimit(
  opts: CheckRateLimitOptions,
): Promise<RateLimitResult> {
  const resolvedRole = resolveRole({ userId: opts.userId, role: opts.role });
  const config: RateLimitConfig = getRateLimitConfig(opts.endpoint, resolvedRole);

  // Special case: limit of 0 means the role is not allowed at all (e.g.
  // guest calling admin API). Reject immediately without touching Redis.
  if (config.limit === 0) {
    return {
      allowed: false,
      limit: 0,
      remaining: 0,
      resetAt: Math.floor(Date.now() / 1000) + config.windowSeconds,
      endpoint: opts.endpoint,
      role: resolvedRole,
      identifier: opts.identifierOverride ?? opts.userId ?? opts.ip ?? "unknown",
      fallbackUsed: false,
      reason: "role_not_allowed",
    };
  }

  const { identifier, key } = opts.identifierOverride
    ? { identifier: opts.identifierOverride, key: `custom:${opts.identifierOverride}` }
    : buildIdentifier({ userId: opts.userId, role: resolvedRole, ip: opts.ip });

  // -----------------------------------------------------------------
  // Try Redis
  // -----------------------------------------------------------------
  const redisUp = await isRedisAvailable();
  if (redisUp && redis) {
    try {
      // Ensure the Lua script is loaded (cached after first call)
      if (!luaSha) await loadLuaScript();

      const now = Date.now();
      const windowMs = config.windowSeconds * 1000;
      const windowStart = now - windowMs;
      const requestId = `${now}:${Math.random().toString(36).slice(2, 10)}`;
      const ttl = config.windowSeconds * 2; // safety net for auto-cleanup
      const redisKey = `rl:${opts.endpoint}:${key}`;

      const result = luaSha
        ? await redis.evalsha(luaSha, 1, redisKey, now, windowStart, config.limit, requestId, ttl)
        : await redis.eval(SLIDING_WINDOW_LUA, 1, redisKey, now, windowStart, config.limit, requestId, ttl);

      const allowed = Number((result as any[])[0]) === 1;
      const remaining = Math.max(0, Number((result as any[])[1]));
      const resetAt = Number((result as any[])[2]);

      if (!allowed) {
        logRateLimit("warn", "rate_limit_violation", {
          endpoint: opts.endpoint,
          role: resolvedRole,
          identifier,
          limit: config.limit,
          window: config.windowSeconds,
        });
      }

      return {
        allowed,
        limit: config.limit,
        remaining,
        resetAt,
        endpoint: opts.endpoint,
        role: resolvedRole,
        identifier,
        fallbackUsed: false,
        reason: allowed ? undefined : "limit_exceeded",
      };
    } catch (err: any) {
      // Redis command failed — log and fall back
      logRateLimit("error", "redis_command_failed", {
        endpoint: opts.endpoint,
        message: err.message,
        code: err.code,
      });
      return applyFallback(config, opts.endpoint, resolvedRole, identifier);
    }
  }

  // Redis unavailable — apply fallback policy
  logRateLimit("warn", "redis_unavailable_fallback", {
    endpoint: opts.endpoint,
    fallback: config.fallback,
  });
  return applyFallback(config, opts.endpoint, resolvedRole, identifier);
}

function applyFallback(
  config: RateLimitConfig,
  endpoint: string,
  role: UserRole,
  identifier: string,
): RateLimitResult {
  const allowed = config.fallback === "fail_open";
  if (!allowed) {
    logRateLimit("error", "rate_limit_blocked_fail_closed", {
      endpoint,
      role,
      identifier,
      reason: "redis_down_fail_closed",
    });
  }
  return {
    allowed,
    limit: config.limit,
    remaining: allowed ? config.limit : 0,
    resetAt: Math.floor(Date.now() / 1000) + config.windowSeconds,
    endpoint,
    role,
    identifier,
    fallbackUsed: true,
    reason: allowed ? "redis_down_fail_open" : "redis_down_fail_closed",
  };
}

// ---------------------------------------------------------------------
// Headers helper — produce standard RateLimit-* headers for clients
// (matches the IETF draft-ietf-httpapi-ratelimit-headers spec)
// ---------------------------------------------------------------------

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "RateLimit-Limit": String(result.limit),
    "RateLimit-Remaining": String(result.remaining),
    "RateLimit-Reset": String(Math.max(0, result.resetAt - Math.floor(Date.now() / 1000))),
    // Retry-After only when blocked
    ...(result.allowed ? {} : { "Retry-After": String(Math.max(1, result.resetAt - Math.floor(Date.now() / 1000))) }),
    "X-RateLimit-Endpoint": result.endpoint,
    "X-RateLimit-Role": result.role,
    ...(result.fallbackUsed ? { "X-RateLimit-Fallback": "true" } : {}),
  };
}

// ---------------------------------------------------------------------
// IP extraction — respects X-Forwarded-For when behind a load balancer.
// The first non-trusted IP in the chain is the real client.
// ---------------------------------------------------------------------

const TRUSTED_PROXY_CIDRS = [
  "10.0.0.0/8",
  "172.16.0.0/12",
  "192.168.0.0/16",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "::1/128",
  "fc00::/7",
  "fe80::/10",
];

function isTrustedIp(ip: string): boolean {
  // Simple check — for full CIDR matching use ip-cidr package if needed
  for (const cidr of TRUSTED_PROXY_CIDRS) {
    const [base] = cidr.split("/");
    if (ip.startsWith(base.split(".")[0] + ".") || ip === base) return true;
    if (cidr.includes(":") && ip.startsWith("fe80")) return true;
    if (cidr === "::1/128" && ip === "::1") return true;
  }
  return false;
}

export function extractClientIp(headers: Headers): string {
  // X-Forwarded-For: client, proxy1, proxy2, ...
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const ips = xff.split(",").map((s) => s.trim()).filter(Boolean);
    // First non-trusted IP is the real client
    for (const ip of ips) {
      if (!isTrustedIp(ip)) return ip;
    }
    // All trusted — return the first (closest to us)
    if (ips.length > 0) return ips[0];
  }

  // X-Real-IP: set by nginx
  const xRealIp = headers.get("x-real-ip");
  if (xRealIp) return xRealIp.trim();

  // Cloudflare
  const cfIp = headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();

  // Fallback — Next.js request.ip (when available)
  return "unknown";
}
