// =====================================================================
// TournamentHub Pro — Centralized cache key registry + TTL config
// =====================================================================
//
// All cache keys live here so we can audit / invalidate them centrally.
// TTLs are configurable via env vars with sensible defaults.
//
// Key naming convention:
//   th:cache:<entity>:<identifier>
//
// Examples:
//   th:cache:leaderboard:global
//   th:cache:tournaments:list
//   th:cache:platform_settings:singleton
//   th:cache:games:list
//   th:cache:banners:active
// =====================================================================

export type CacheEntity =
  | "leaderboard"
  | "matches"
  | "tournaments"
  | "platform_settings"
  | "games"
  | "banners";

// ---------------------------------------------------------------------
// TTL configuration (env-overridable)
// ---------------------------------------------------------------------

interface TTLConfig {
  defaultSeconds: number;
  envVar: string;
}

const TTL_CONFIGS: Record<CacheEntity, TTLConfig> = {
  leaderboard:      { defaultSeconds: 60,      envVar: "CACHE_TTL_LEADERBOARD" },
  matches:          { defaultSeconds: 60,      envVar: "CACHE_TTL_MATCHES" },
  tournaments:      { defaultSeconds: 60,      envVar: "CACHE_TTL_TOURNAMENTS" },
  platform_settings:{ defaultSeconds: 3600,    envVar: "CACHE_TTL_PLATFORM_SETTINGS" }, // 1 hour
  games:            { defaultSeconds: 86400,   envVar: "CACHE_TTL_GAMES" },            // 24 hours
  banners:          { defaultSeconds: 600,     envVar: "CACHE_TTL_BANNERS" },          // 10 min
};

const ttlCache = new Map<CacheEntity, number>();

/**
 * Get the TTL (in seconds) for a cache entity.
 * Reads from env var on first access, then caches the result.
 */
export function getTTL(entity: CacheEntity): number {
  const cached = ttlCache.get(entity);
  if (cached !== undefined) return cached;

  const config = TTL_CONFIGS[entity];
  const envVal = process.env[config.envVar];
  let ttl = config.defaultSeconds;
  if (envVal) {
    const parsed = Number(envVal);
    if (Number.isFinite(parsed) && parsed > 0) {
      ttl = parsed;
    }
  }
  ttlCache.set(entity, ttl);
  return ttl;
}

// ---------------------------------------------------------------------
// Key builders
// ---------------------------------------------------------------------

/**
 * Build a cache key for an entity + optional identifier.
 * All keys are prefixed with the configured REDIS_KEY_PREFIX (default "th:")
 * plus "cache:" so they're namespaced separately from rate-limit keys.
 */
export function cacheKey(entity: CacheEntity, identifier: string = "default"): string {
  // ioredis adds the REDIS_KEY_PREFIX automatically (configured in redis.ts),
  // so we just build the logical key here.
  return `cache:${entity}:${identifier}`;
}

// ---------------------------------------------------------------------
// Global cache enable/disable
// ---------------------------------------------------------------------

/**
 * Check if caching is enabled. Set CACHE_DISABLED=true to disable
 * all Redis caching without changing application code.
 */
export function isCacheEnabled(): boolean {
  return process.env.CACHE_DISABLED !== "true";
}

// ---------------------------------------------------------------------
// List all cache entities (for metrics / admin endpoints)
// ---------------------------------------------------------------------

export function listCacheEntities(): Array<{
  entity: CacheEntity;
  ttlSeconds: number;
  envVar: string;
  keyPattern: string;
}> {
  return (Object.keys(TTL_CONFIGS) as CacheEntity[]).map((entity) => ({
    entity,
    ttlSeconds: getTTL(entity),
    envVar: TTL_CONFIGS[entity].envVar,
    keyPattern: cacheKey(entity, "*"),
  }));
}
