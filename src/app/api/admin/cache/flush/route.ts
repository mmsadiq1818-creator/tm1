// =====================================================================
// POST /api/admin/cache/flush — flush all cache keys (admin action)
// =====================================================================
//
// Clears all cached data. Useful for debugging or after a major data
// migration. Uses SCAN to avoid blocking Redis.
//
// Returns: { success: true, deletedCount: N }
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin } from "@/lib/route-auth";
import { flushAllCache } from "@/lib/cache";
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

  const deletedCount = await flushAllCache();

  return NextResponse.json({
    success: true,
    deletedCount,
    message: `Flushed ${deletedCount} cache keys`,
  });
}
