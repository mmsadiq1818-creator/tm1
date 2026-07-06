// =====================================================================
// GET /api/health — production health check
// =====================================================================
//
// Used by load balancers, Kubernetes liveness/readiness probes, and
// monitoring systems to determine if the app is healthy.
//
// Checks:
//   1. App is running (always true if this responds)
//   2. PostgreSQL is reachable (SELECT 1)
//   3. Redis is reachable (PING)
//
// Response:
//   {
//     "status": "healthy" | "degraded" | "unhealthy",
//     "timestamp": "2026-07-06T...",
//     "uptime": 12345,           // seconds
//     "checks": {
//       "postgres": { "status": "up", "latencyMs": 5 },
//       "redis":    { "status": "up", "latencyMs": 2 }
//     }
//   }
//
// Status codes:
//   200 — healthy (all checks pass) or degraded (some checks fail but app works)
//   503 — unhealthy (critical checks fail; app cannot serve requests)
//
// Note: the rate limiter skips this route (added to matcher exclusions
// would be ideal; for now it falls under api_default which is fail_open).
// =====================================================================

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { redis, isRedisAvailable } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const startTime = Date.now();

interface CheckResult {
  status: "up" | "down";
  latencyMs?: number;
  error?: string;
}

async function checkPostgres(): Promise<CheckResult> {
  const start = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    return { status: "up", latencyMs: Date.now() - start };
  } catch (err: any) {
    return { status: "down", error: err.message };
  }
}

async function checkRedis(): Promise<CheckResult> {
  const start = Date.now();
  try {
    if (!redis) return { status: "down", error: "REDIS_URL not configured" };
    const available = await isRedisAvailable();
    if (available) {
      return { status: "up", latencyMs: Date.now() - start };
    }
    return { status: "down", error: "ping failed or timed out" };
  } catch (err: any) {
    return { status: "down", error: err.message };
  }
}

export async function GET() {
  const [pgCheck, redisCheck] = await Promise.all([
    checkPostgres(),
    checkRedis(),
  ]);

  // App is unhealthy if PostgreSQL is down (critical dependency)
  // Redis is optional (rate limiter falls back), so its failure is "degraded"
  const pgUp = pgCheck.status === "up";
  const redisUp = redisCheck.status === "up";

  let status: "healthy" | "degraded" | "unhealthy";
  let httpStatus: number;

  if (pgUp && redisUp) {
    status = "healthy";
    httpStatus = 200;
  } else if (pgUp && !redisUp) {
    status = "degraded";
    httpStatus = 200; // still serve traffic, but flag for monitoring
  } else {
    status = "unhealthy";
    httpStatus = 503;
  }

  return NextResponse.json(
    {
      status,
      timestamp: new Date().toISOString(),
      uptime: Math.floor((Date.now() - startTime) / 1000),
      checks: {
        postgres: pgCheck,
        redis: redisCheck,
      },
    },
    { status: httpStatus },
  );
}
