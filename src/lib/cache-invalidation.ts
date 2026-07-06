// =====================================================================
// TournamentHub Pro — Cache invalidation helpers
// =====================================================================
//
// Maps domain events to cache invalidations. Call these helpers whenever
// the underlying data changes so the cache never serves stale data
// beyond its TTL.
//
// Examples:
//   await invalidateLeaderboardCache()      // after a tournament ends
//   await invalidateTournamentListCache()   // after creating/updating a tournament
//   await invalidateGameListCache()         // after adding/updating a game
//   await invalidatePlatformSettingsCache() // after admin changes settings
//   await invalidateBannerCache()           // after banner create/update/delete
//   await invalidateMatchListCache()        // after match create/update/join
// =====================================================================

import {
  invalidateCache,
  invalidateCachePattern,
} from "./cache";
import type { CacheEntity } from "./cache-keys";
import { serverLogger } from "./logger";

// ---------------------------------------------------------------------
// Leaderboard
// ---------------------------------------------------------------------

export async function invalidateLeaderboardCache(): Promise<void> {
  // Leaderboard is a single global key, but we use pattern delete to
  // catch any future per-game or per-time-range variants.
  await invalidateCachePattern("leaderboard");
}

// ---------------------------------------------------------------------
// Match list
// ---------------------------------------------------------------------

export async function invalidateMatchListCache(): Promise<void> {
  await invalidateCachePattern("matches");
}

export async function invalidateMatchCache(matchId: string): Promise<void> {
  await invalidateCache("matches", matchId);
}

// ---------------------------------------------------------------------
// Tournament list
// ---------------------------------------------------------------------

export async function invalidateTournamentListCache(): Promise<void> {
  await invalidateCachePattern("tournaments");
}

export async function invalidateTournamentCache(tournamentId: string): Promise<void> {
  await invalidateCache("tournaments", tournamentId);
}

// ---------------------------------------------------------------------
// Platform settings
// ---------------------------------------------------------------------

export async function invalidatePlatformSettingsCache(): Promise<void> {
  await invalidateCache("platform_settings", "singleton");
}

// ---------------------------------------------------------------------
// Game list
// ---------------------------------------------------------------------

export async function invalidateGameListCache(): Promise<void> {
  await invalidateCachePattern("games");
}

// ---------------------------------------------------------------------
// Banners
// ---------------------------------------------------------------------

export async function invalidateBannerCache(): Promise<void> {
  await invalidateCachePattern("banners");
}

// ---------------------------------------------------------------------
// Bulk invalidation helpers (for compound events)
// ---------------------------------------------------------------------

/**
 * Invalidate everything that might be affected by a tournament completing:
 *   - Tournament list (status changed)
 *   - Leaderboard (rankings updated)
 *   - Match list (if matches were part of the tournament)
 */
export async function invalidateOnTournamentComplete(): Promise<void> {
  serverLogger.info("cache_invalidation_tournament_complete", {});
  await Promise.all([
    invalidateTournamentListCache(),
    invalidateLeaderboardCache(),
    invalidateMatchListCache(),
  ]);
}

/**
 * Invalidate everything that might be affected by a user joining a match:
 *   - Match list (slots filled changed)
 */
export async function invalidateOnMatchJoin(): Promise<void> {
  await invalidateMatchListCache();
}

/**
 * Invalidate everything that might be affected by a prize distribution:
 *   - Leaderboard (rankings updated)
 */
export async function invalidateOnPrizeDistribution(): Promise<void> {
  await invalidateLeaderboardCache();
}

/**
 * Invalidate all caches (admin "flush all" action).
 */
export async function invalidateAllCaches(): Promise<void> {
  const entities: CacheEntity[] = [
    "leaderboard",
    "matches",
    "tournaments",
    "platform_settings",
    "games",
    "banners",
  ];
  await Promise.all(entities.map((e) => invalidateCachePattern(e)));
  serverLogger.info("cache_invalidation_all", { entities });
}
