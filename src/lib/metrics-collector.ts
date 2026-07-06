// =====================================================================
// TournamentHub Pro — Metrics Collector
// =====================================================================
//
// Periodically collects metrics from external services (PostgreSQL,
// Redis, BullMQ, Socket.IO) and updates the Prometheus gauges.
//
// Runs on a configurable interval (default: every 15 seconds, aligned
// with Prometheus's default scrape interval).
//
// All collection is best-effort — if a service is unavailable, the
// collector logs a warning and skips that metric (doesn't crash).
// =====================================================================

import { performance, monitorEventLoopDelay } from "perf_hooks";
import { serverLogger } from "./logger";
import {
  // DB metrics
  dbActiveConnections,
  // Redis metrics
  redisConnectedClients,
  redisMemoryUsed,
  redisMemoryMax,
  // BullMQ metrics
  bullmqWaitingJobs,
  bullmqActiveJobs,
  bullmqDlqSize,
  bullmqWorkerConcurrency,
  // Tournament metrics
  activeTournaments,
  tournamentSlotFillRate,
  // Wallet metrics
  walletAvailableCoinsInCirculation,
  walletHeldCoins,
  // System metrics
  processUptime,
  // Socket.IO metrics
  socketIoConnectedSockets,
  socketIoUniqueUsers,
} from "./metrics";
import { db } from "./db";
import { redis, isRedisAvailable } from "./redis";
import { getQueue, QUEUE_NAMES } from "./queue";

// ---------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------

const COLLECTION_INTERVAL_MS = Number(process.env.METRICS_COLLECTION_INTERVAL_MS ?? "15000");

// ---------------------------------------------------------------------
// Database metrics collection
// ---------------------------------------------------------------------

async function collectDbMetrics(): Promise<void> {
  try {
    // Active connections — query pg_stat_activity
    // (Requires the pg_monitor or superuser role; falls back gracefully)
    try {
      const result = await db.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(*)::bigint as count FROM pg_stat_activity WHERE state IS NOT NULL
      `;
      const count = Number(result[0]?.count ?? 0);
      dbActiveConnections.set(count);
    } catch {
      // pg_stat_activity may not be accessible — skip
    }

    // Tournament metrics
    const activeCount = await db.tournament.count({
      where: {
        status: { in: ["REGISTRATION_OPEN", "LIVE"] },
      },
    });
    activeTournaments.set(activeCount);

    // Slot fill rate — average across active tournaments
    const activeTours = await db.tournament.findMany({
      where: { status: { in: ["REGISTRATION_OPEN", "LIVE"] } },
      select: { currentParticipants: true, maxParticipants: true },
    });
    if (activeTours.length > 0) {
      const totalFillRate = activeTours.reduce((sum, t) => {
        return sum + (t.maxParticipants > 0 ? t.currentParticipants / t.maxParticipants : 0);
      }, 0);
      tournamentSlotFillRate.set(totalFillRate / activeTours.length);
    }

    // Wallet aggregate metrics (NOT per-user — only totals)
    const walletAgg = await db.walletV2.aggregate({
      _sum: {
        availableCoins: true,
        heldCoins: true,
      },
    });
    walletAvailableCoinsInCirculation.set(Number(walletAgg._sum.availableCoins ?? 0n));
    walletHeldCoins.set(Number(walletAgg._sum.heldCoins ?? 0n));
  } catch (err: any) {
    serverLogger.warn("metrics_db_collection_failed", { message: err.message });
  }
}

// ---------------------------------------------------------------------
// Redis metrics collection
// ---------------------------------------------------------------------

async function collectRedisMetrics(): Promise<void> {
  if (!redis) return;

  const available = await isRedisAvailable();
  if (!available) return;

  try {
    // INFO command returns a string with key=value lines
    const info = await redis.info();
    const parsed = parseRedisInfo(info);

    redisConnectedClients.set(Number(parsed.connected_clients ?? 0));
    redisMemoryUsed.set(Number(parsed.used_memory ?? 0));
    redisMemoryMax.set(Number(parsed.maxmemory ?? 0));
  } catch (err: any) {
    serverLogger.warn("metrics_redis_collection_failed", { message: err.message });
  }
}

function parseRedisInfo(info: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of info.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colonIndex = trimmed.indexOf(":");
    if (colonIndex === -1) continue;
    const key = trimmed.slice(0, colonIndex);
    const value = trimmed.slice(colonIndex + 1);
    result[key] = value;
  }
  return result;
}

// ---------------------------------------------------------------------
// BullMQ metrics collection
// ---------------------------------------------------------------------

async function collectBullMQMetrics(): Promise<void> {
  for (const queueName of Object.values(QUEUE_NAMES)) {
    try {
      const queue = getQueue(queueName);
      if (!queue) continue;

      const counts = await queue.getJobCounts(
        "waiting",
        "active",
        "failed",
      );

      bullmqWaitingJobs.set({ queue: queueName }, counts.waiting ?? 0);
      bullmqActiveJobs.set({ queue: queueName }, counts.active ?? 0);
      bullmqDlqSize.set({ queue: queueName }, counts.failed ?? 0);

      // Worker concurrency (from env config)
      const envVar = `WORKER_${queueName.toUpperCase().replace(/-/g, "_")}_CONCURRENCY`;
      const concurrency = Number(process.env[envVar] ?? process.env.WORKER_CONCURRENCY ?? "5");
      bullmqWorkerConcurrency.set({ queue: queueName }, concurrency);
    } catch (err: any) {
      serverLogger.warn("metrics_bullmq_collection_failed", {
        queue: queueName,
        message: err.message,
      });
    }
  }
}

// ---------------------------------------------------------------------
// System metrics collection
// ---------------------------------------------------------------------

function collectSystemMetrics(): void {
  processUptime.set(process.uptime());

  // Event loop delay (prom-client already provides nodejs_eventloop_lag_seconds
  // via collectDefaultMetrics, but we can add a custom percentile gauge here
  // if needed in the future)
}

// ---------------------------------------------------------------------
// Socket.IO metrics — collected from the Socket.IO server process via
// Redis pub/sub or a shared key. For now, we set them to 0 here; the
// Socket.IO server process updates them directly if running in-process.
// ---------------------------------------------------------------------

async function collectSocketIoMetrics(): Promise<void> {
  // In a multi-process setup, the Socket.IO server would publish its
  // metrics to Redis periodically. Here we just skip if not available.
  // The Socket.IO server sets these directly when running in-process.
}

// ---------------------------------------------------------------------
// Main collection loop
// ---------------------------------------------------------------------

let collectionTimer: NodeJS.Timeout | null = null;
let isCollecting = false;

async function collectAllMetrics(): Promise<void> {
  if (isCollecting) return; // prevent overlapping collections
  isCollecting = true;

  const start = performance.now();

  try {
    await Promise.allSettled([
      collectDbMetrics(),
      collectRedisMetrics(),
      collectBullMQMetrics(),
      collectSocketIoMetrics(),
    ]);
    collectSystemMetrics();
  } finally {
    isCollecting = false;
    const duration = performance.now() - start;
    if (duration > 1000) {
      serverLogger.warn("metrics_collection_slow", { durationMs: duration });
    }
  }
}

export function startMetricsCollector(): void {
  if (collectionTimer) {
    serverLogger.warn("metrics_collector_already_running", {});
    return;
  }

  // Collect immediately on startup
  void collectAllMetrics().catch(() => {});

  // Then periodically
  collectionTimer = setInterval(() => {
    void collectAllMetrics().catch(() => {});
  }, COLLECTION_INTERVAL_MS);

  // Don't keep the process alive just for metrics collection
  collectionTimer.unref();

  serverLogger.info("metrics_collector_started", {
    intervalMs: COLLECTION_INTERVAL_MS,
  });
}

export function stopMetricsCollector(): void {
  if (collectionTimer) {
    clearInterval(collectionTimer);
    collectionTimer = null;
    serverLogger.info("metrics_collector_stopped", {});
  }
}
