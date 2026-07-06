// =====================================================================
// POST /api/admin/cache/warmup — pre-populate cache (admin action)
// =====================================================================
//
// Warms up the cache by pre-loading frequently-accessed data.
// Useful after deployments or after flushing the cache to avoid
// cold-start latency for the first users.
//
// Returns: { success: true, warmedEntities: ["leaderboard", ...] }
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin } from "@/lib/route-auth";
import { warmupCache } from "@/lib/cache";
import {
  getLeaderboardCached,
  getTournamentsCached,
  getMatchesCached,
  getPlatformSettingsCached,
  getGamesCached,
  getBannersCached,
} from "@/lib/cache-accessors";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await extractAuth(req);
  const adminCheck = requireAdmin(auth);
  if (adminCheck) return adminCheck;

  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.ADMIN_API,
  });
  if (!rl.allowed) return rl.response!;

  await warmupCache([
    { entity: "leaderboard", key: "global:top50", loader: () => getLeaderboardCached(50) },
    { entity: "tournaments", key: "list:all:all", loader: () => getTournamentsCached() },
    { entity: "matches", key: "list:all:all", loader: () => getMatchesCached() },
    { entity: "platform_settings", key: "singleton", loader: () => getPlatformSettingsCached() },
    { entity: "games", key: "list:active:all", loader: () => getGamesCached({ activeOnly: true }) },
    { entity: "banners", key: "active:all", loader: () => getBannersCached() },
  ]);

  return NextResponse.json({
    success: true,
    warmedEntities: [
      "leaderboard",
      "tournaments",
      "matches",
      "platform_settings",
      "games",
      "banners",
    ],
  });
}
