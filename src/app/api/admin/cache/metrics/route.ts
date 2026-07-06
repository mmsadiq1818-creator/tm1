// =====================================================================
// GET /api/admin/cache/metrics — cache performance metrics
// =====================================================================
//
// Returns in-memory cache metrics for monitoring:
//   - Hits / misses per entity
//   - Hit rate percentage
//   - Sets / invalidations / errors / fallbacks
//   - Stampede prevention count
//   - Current TTL configuration
//   - Cache enabled/disabled status
//
// Note: metrics are per-process. In a multi-instance deployment,
// aggregate these via your monitoring system (Datadog / Prometheus).
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin } from "@/lib/route-auth";
import { getCacheMetrics, resetCacheMetrics } from "@/lib/cache";
import { listCacheEntities, isCacheEnabled } from "@/lib/cache-keys";
import { isRedisAvailable } from "@/lib/redis";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await extractAuth(req);
  const adminCheck = requireAdmin(auth);
  if (adminCheck) return adminCheck;

  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.ADMIN_API,
  });
  if (!rl.allowed) return rl.response!;

  const metrics = getCacheMetrics();
  const entities = listCacheEntities();
  const redisUp = await isRedisAvailable();

  // Build per-entity summary with hit rate
  const summary = entities.map((e) => {
    const m = metrics[e.entity] ?? {
      hits: 0, misses: 0, sets: 0, invalidations: 0,
      errors: 0, fallbacks: 0, stampedePrevented: 0,
    };
    const total = m.hits + m.misses;
    const hitRate = total > 0 ? (m.hits / total) * 100 : 0;

    return {
      entity: e.entity,
      ttlSeconds: e.ttlSeconds,
      envVar: e.envVar,
      keyPattern: e.keyPattern,
      metrics: m,
      hitRate: Math.round(hitRate * 100) / 100,
    };
  });

  // Aggregate totals
  const totals = summary.reduce(
    (acc, s) => ({
      hits: acc.hits + s.metrics.hits,
      misses: acc.misses + s.metrics.misses,
      sets: acc.sets + s.metrics.sets,
      invalidations: acc.invalidations + s.metrics.invalidations,
      errors: acc.errors + s.metrics.errors,
      fallbacks: acc.fallbacks + s.metrics.fallbacks,
      stampedePrevented: acc.stampedePrevented + s.metrics.stampedePrevented,
    }),
    { hits: 0, misses: 0, sets: 0, invalidations: 0, errors: 0, fallbacks: 0, stampedePrevented: 0 },
  );
  const totalRequests = totals.hits + totals.misses;
  const overallHitRate = totalRequests > 0 ? (totals.hits / totalRequests) * 100 : 0;

  return NextResponse.json({
    cacheEnabled: isCacheEnabled(),
    redisAvailable: redisUp,
    overall: {
      ...totals,
      hitRate: Math.round(overallHitRate * 100) / 100,
      totalRequests,
    },
    entities: summary,
    timestamp: new Date().toISOString(),
  });
}

// ---------------------------------------------------------------------
// DELETE /api/admin/cache/metrics — reset metrics (admin action)
// ---------------------------------------------------------------------

export async function DELETE(req: Request) {
  const auth = await extractAuth(req);
  const adminCheck = requireAdmin(auth);
  if (adminCheck) return adminCheck;

  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.ADMIN_API,
  });
  if (!rl.allowed) return rl.response!;

  resetCacheMetrics();

  return NextResponse.json({ success: true, message: "Cache metrics reset" });
}
