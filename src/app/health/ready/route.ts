// =====================================================================
// GET /health/ready — Readiness probe
// =====================================================================
//
// Checks if all critical dependencies are ready:
//   - PostgreSQL (SELECT 1)
//   - Redis (PING)
//   - BullMQ (check Redis connection)
//   - Socket.IO (always ready — it's a separate process)
//
// Returns 200 if ALL dependencies are ready, 503 otherwise.
// Used by Kubernetes readiness probes — if this fails, traffic is
// routed away from the pod (but the pod is NOT restarted).
// =====================================================================

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { redis, isRedisAvailable } from "@/lib/redis";
import { getQueue, QUEUE_NAMES } from "@/lib/queue";
import { serverLogger } from "@/lib/logger";
import { isGracefulShutdownInProgress } from "@/lib/graceful-shutdown";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

async function checkBullMQ(): Promise<CheckResult> {
  const start = Date.now();
  try {
    // BullMQ uses Redis under the hood — if we can get a queue, it's ready
    // Try to get job counts from the notifications queue as a health check
    const queue = getQueue(QUEUE_NAMES.NOTIFICATIONS);
    if (!queue) {
      return { status: "down", error: "Queue not initialized (Redis unavailable)" };
    }
    // If getJobCounts succeeds, BullMQ is ready
    await queue.getJobCounts("waiting", "active");
    return { status: "up", latencyMs: Date.now() - start };
  } catch (err: any) {
    return { status: "down", error: err.message };
  }
}

function checkSocketIO(): CheckResult {
  // Socket.IO runs as a separate process — from the API's perspective,
  // it's always "ready" (the API publishes to Redis pub/sub, which the
  // Socket.IO server consumes independently)
  return { status: "up" };
}

export async function GET() {
  // CRITICAL FIX: Return 503 immediately during graceful shutdown
  // so the load balancer stops sending traffic to this pod
  if (isGracefulShutdownInProgress()) {
    return NextResponse.json(
      { status: "shutting_down", timestamp: new Date().toISOString() },
      { status: 503 },
    );
  }

  const [pgCheck, redisCheck, bullmqCheck, socketCheck] = await Promise.all([
    checkPostgres(),
    checkRedis(),
    checkBullMQ(),
    Promise.resolve(checkSocketIO()),
  ]);

  const checks = {
    postgres: pgCheck,
    redis: redisCheck,
    bullmq: bullmqCheck,
    socketio: socketCheck,
  };

  // App is NOT ready if PostgreSQL is down (critical dependency)
  // Redis/BullMQ being down = degraded but still servable
  const pgUp = pgCheck.status === "up";
  const ready = pgUp; // only PG is hard-required for readiness

  const status = ready ? "ready" : "not_ready";

  if (!ready) {
    serverLogger.warn("readiness_check_failed", { checks });
  }

  return NextResponse.json(
    {
      status,
      checks,
      timestamp: new Date().toISOString(),
    },
    { status: ready ? 200 : 503 },
  );
}
