// =====================================================================
// TournamentHub Pro — Distributed cache client (Redis, cache-aside)
// =====================================================================
//
// Production-grade cache layer implementing:
//   - Cache-Aside pattern (check Redis → hit: return; miss: read PG,
//     store in Redis, return)
//   - Stampede protection via in-flight request deduplication
//   - Automatic fallback to PostgreSQL when Redis is unavailable
//   - Structured logging of hits / misses / invalidations / errors
//   - In-memory metrics counters for monitoring
//   - JSON serialization with BigInt support
//
// Cache is ONLY used for read-heavy, infrequently-changing data:
//   - Leaderboard (60s TTL)
//   - Match list (60s)
//   - Tournament list (60s)
//   - Platform settings (1h)
//   - Game list (24h)
//   - Banner list (10m)
//
// NEVER cached (per spec):
//   - Wallet balances / held coins
//   - Transactions / ledger / deposits / withdrawals
//   - Payment status / verification
//   - Auth state / JWT / OTP
//
// PostgreSQL remains the single source of truth for all permanent data.
// =====================================================================

import { redis, isRedisAvailable } from "./redis";
import { serverLogger } from "./logger";
import { cacheKey, getTTL, isCacheEnabled, type CacheEntity } from "./cache-keys";

// ---------------------------------------------------------------------
// Metrics (in-memory, per-process; aggregate via /api/admin/cache/metrics)
// ---------------------------------------------------------------------

interface CacheMetrics {
  hits: number;
  misses: number;
  sets: number;
  invalidations: number;
  errors: number;
  fallbacks: number; // Redis unavailable → fell back to PG
  stampedePrevented: number;
}

const metrics: Record<string, CacheMetrics> = {};

function getMetrics(entity: string): CacheMetrics {
  if (!metrics[entity]) {
    metrics[entity] = {
      hits: 0,
      misses: 0,
      sets: 0,
      invalidations: 0,
      errors: 0,
      fallbacks: 0,
      stampedePrevented: 0,
    };
  }
  return metrics[entity];
}

export function getCacheMetrics(): Record<string, CacheMetrics> {
  return { ...metrics };
}

export function resetCacheMetrics(): void {
  for (const key of Object.keys(metrics)) {
    delete metrics[key];
  }
}

// ---------------------------------------------------------------------
// In-flight request deduplication (stampede protection)
// ---------------------------------------------------------------------
//
// When multiple concurrent requests miss the cache for the same key,
// only ONE request reads from PostgreSQL; the others await the same
// promise. This prevents cache stampede (thundering herd) when a
// popular cache entry expires.
//
// Map<key, Promise<value>> — entries are deleted when the promise settles.
// ---------------------------------------------------------------------

const inflightRequests = new Map<string, Promise<unknown>>();

// ---------------------------------------------------------------------
// JSON serialization helpers (with BigInt support)
// ---------------------------------------------------------------------

function serialize(value: unknown): string {
  return JSON.stringify(value, (_, v) =>
    typeof v === "bigint" ? v.toString() : v,
  );
}

function deserialize<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch (err: any) {
    serverLogger.warn("cache_deserialize_failed", { message: err.message });
    return null;
  }
}

// ---------------------------------------------------------------------
// Core cache-aside function
// ---------------------------------------------------------------------

/**
 * Get a value from cache, or load it from the fallback loader and cache it.
 *
 * Workflow:
 *   1. If caching is disabled → call loader, return result
 *   2. If Redis is unavailable → call loader, return result (log fallback)
 *   3. Check Redis for the key
 *   4. Cache hit → deserialize + return
 *   5. Cache miss → call loader (with stampede protection), store in
 *      Redis with TTL, return result
 *
 * @param entity   Cache entity type (determines TTL + key namespace)
 * @param key      Cache key identifier (e.g. "global", "list", "active")
 * @param loader   Async function that reads from PostgreSQL
 * @returns        The cached or freshly-loaded value
 */
export async function cacheAside<T>(
  entity: CacheEntity,
  key: string,
  loader: () => Promise<T>,
): Promise<T> {
  const metricsEntity = getMetrics(entity);
  const fullKey = cacheKey(entity, key);

  // 1. Caching disabled → bypass
  if (!isCacheEnabled()) {
    return loader();
  }

  // 2. Check Redis availability
  const redisUp = await isRedisAvailable();
  if (!redisUp || !redis) {
    metricsEntity.fallbacks++;
    serverLogger.debug("cache_redis_unavailable_fallback", { entity, key });
    return loader();
  }

  // 3. Try cache hit
  try {
    const cached = await redis.get(fullKey);
    if (cached) {
      const value = deserialize<T>(cached);
      if (value !== null) {
        metricsEntity.hits++;
        return value;
      }
      // Deserialization failed — treat as miss and reload
    }
  } catch (err: any) {
    metricsEntity.errors++;
    serverLogger.warn("cache_get_failed", {
      entity, key, message: err.message,
    });
    // Don't return — fall through to loader
  }

  // 4. Cache miss — load from PostgreSQL with stampede protection
  metricsEntity.misses++;

  // Check if another request is already loading this key
  const inflight = inflightRequests.get(fullKey);
  if (inflight) {
    metricsEntity.stampedePrevented++;
    return inflight as Promise<T>;
  }

  // We're the first — start the load
  const loadPromise = (async () => {
    try {
      const value = await loader();

      // Store in Redis with TTL (best-effort — don't fail if Redis dies now)
      try {
        const ttl = getTTL(entity);
        await redis.set(fullKey, serialize(value), "EX", ttl);
        metricsEntity.sets++;
      } catch (err: any) {
        metricsEntity.errors++;
        serverLogger.warn("cache_set_failed", {
          entity, key, message: err.message,
        });
        // Don't throw — the value is still valid, just not cached
      }

      return value;
    } finally {
      // Remove from in-flight map regardless of success/failure
      inflightRequests.delete(fullKey);
    }
  })();

  inflightRequests.set(fullKey, loadPromise);
  return loadPromise;
}

// ---------------------------------------------------------------------
// Direct cache operations (for manual invalidation)
// ---------------------------------------------------------------------

/**
 * Invalidate a specific cache key.
 */
export async function invalidateCache(
  entity: CacheEntity,
  key: string = "default",
): Promise<void> {
  const metricsEntity = getMetrics(entity);
  const fullKey = cacheKey(entity, key);

  if (!isCacheEnabled()) return;

  const redisUp = await isRedisAvailable();
  if (!redisUp || !redis) {
    // Can't invalidate — rely on TTL expiry
    return;
  }

  try {
    await redis.del(fullKey);
    metricsEntity.invalidations++;
    serverLogger.debug("cache_invalidated", { entity, key });
  } catch (err: any) {
    metricsEntity.errors++;
    serverLogger.warn("cache_invalidate_failed", {
      entity, key, message: err.message,
    });
  }
}

/**
 * Invalidate ALL keys for an entity (pattern delete).
 * Uses SCAN to avoid blocking Redis on large keyspaces.
 */
export async function invalidateCachePattern(
  entity: CacheEntity,
): Promise<number> {
  const metricsEntity = getMetrics(entity);
  const pattern = cacheKey(entity, "*");

  if (!isCacheEnabled()) return 0;

  const redisUp = await isRedisAvailable();
  if (!redisUp || !redis) return 0;

  let deleted = 0;
  try {
    // SCAN is non-blocking; KEYS would block Redis on large keyspaces
    let cursor = "0";
    do {
      const [nextCursor, keys] = await redis.scan(
        cursor, "MATCH", pattern, "COUNT", 100,
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        await redis.del(...keys);
        deleted += keys.length;
      }
    } while (cursor !== "0");

    metricsEntity.invalidations += deleted;
    serverLogger.info("cache_pattern_invalidated", {
      entity, deletedCount: deleted,
    });
  } catch (err: any) {
    metricsEntity.errors++;
    serverLogger.warn("cache_pattern_invalidate_failed", {
      entity, message: err.message,
    });
  }
  return deleted;
}

/**
 * Invalidate multiple entities at once (convenience).
 */
export async function invalidateCaches(
  entities: Array<{ entity: CacheEntity; key?: string }>,
): Promise<void> {
  await Promise.all(
    entities.map(({ entity, key }) =>
      invalidateCache(entity, key ?? "default"),
    ),
  );
}

// ---------------------------------------------------------------------
// Cache warm-up (optional — call on app boot or via admin endpoint)
// ---------------------------------------------------------------------

/**
 * Pre-populate the cache for a set of entities.
 * Useful after deployments to avoid cold-start latency.
 */
export async function warmupCache(
  entities: Array<{ entity: CacheEntity; key: string; loader: () => Promise<unknown> }>,
): Promise<void> {
  if (!isCacheEnabled()) return;

  serverLogger.info("cache_warmup_started", { count: entities.length });

  await Promise.all(
    entities.map(async ({ entity, key, loader }) => {
      try {
        await cacheAside(entity, key, loader);
      } catch (err: any) {
        serverLogger.warn("cache_warmup_failed", {
          entity, key, message: err.message,
        });
      }
    }),
  );

  serverLogger.info("cache_warmup_complete", { count: entities.length });
}

/**
 * Flush all cache keys (admin endpoint only).
 * Uses SCAN to avoid blocking Redis.
 */
export async function flushAllCache(): Promise<number> {
  if (!isCacheEnabled()) return 0;

  const redisUp = await isRedisAvailable();
  if (!redisUp || !redis) return 0;

  let deleted = 0;
  try {
    let cursor = "0";
    do {
      const [nextCursor, keys] = await redis.scan(
        cursor, "MATCH", "cache:*", "COUNT", 100,
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        await redis.del(...keys);
        deleted += keys.length;
      }
    } while (cursor !== "0");

    serverLogger.info("cache_flushed_all", { deletedCount: deleted });
  } catch (err: any) {
    serverLogger.warn("cache_flush_all_failed", { message: err.message });
  }
  return deleted;
}
