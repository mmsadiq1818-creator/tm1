// =====================================================================
// TournamentHub Pro — BullMQ queue registry
// =====================================================================
//
// Defines all background job queues and their shared Redis connection.
// Each queue has:
//   - A unique name (used as the Redis key namespace)
//   - Default job options (retries, backoff, retention)
//   - A connection to the same Redis instance used by the cache +
//     rate limiter (configured in redis.ts)
//
// Queues (per spec):
//   1. tournament-completion  — post-tournament processing
//   2. prize-distribution     — credit winners
//   3. refund-processing      — tournament refunds
//   4. notifications          — push + Socket.IO delivery
//   5. payment-cleanup        — expire stale Space Pay payments
//   6. audit-archive          — archive old audit logs (optional)
//
// Connection:
//   BullMQ uses ioredis under the hood. We create a SEPARATE ioredis
//   instance for BullMQ (not the singleton from redis.ts) because:
//   - BullMQ needs `maxRetriesPerRequest: null` (it manages its own
//     retry logic via blocking commands like BRPOPLPUSH)
//   - The cache/rate-limiter connection has `maxRetriesPerRequest: 2`
//     which would break BullMQ's blocking reads
//
// Job persistence:
//   BullMQ stores jobs in Redis (not PostgreSQL) by design — Redis is
//   the right tool for transient job state. PostgreSQL remains the
//   source of truth for permanent data (wallet, ledger, etc.); jobs
//   only orchestrate writes to PG.
// =====================================================================

import { Queue, QueueEvents, type ConnectionOptions } from "bullmq";
import Redis from "ioredis";
import { serverLogger } from "./logger";

// ---------------------------------------------------------------------
// Queue names
// ---------------------------------------------------------------------

export const QUEUE_NAMES = {
  TOURNAMENT_COMPLETION: "tournament-completion",
  PRIZE_DISTRIBUTION: "prize-distribution",
  REFUND_PROCESSING: "refund-processing",
  NOTIFICATIONS: "notifications",
  PAYMENT_CLEANUP: "payment-cleanup",
  AUDIT_ARCHIVE: "audit-archive",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

// ---------------------------------------------------------------------
// Redis connection for BullMQ
// ---------------------------------------------------------------------
//
// BullMQ requires maxRetriesPerRequest: null because it uses blocking
// commands (BRPOPLPUSH) that don't have a natural "retry" semantic.
// We also use a dedicated connection so BullMQ's blocking reads don't
// starve the cache/rate-limiter connection pool.
// ---------------------------------------------------------------------

const REDIS_URL = process.env.REDIS_URL;
const REDIS_KEY_PREFIX = process.env.REDIS_KEY_PREFIX ?? "th:";
const REDIS_CONNECT_TIMEOUT_MS = Number(process.env.REDIS_CONNECT_TIMEOUT_MS ?? "5000");

/**
 * BullMQ connection options.
 *
 * We pass the URL + options (not a Redis instance) because BullMQ bundles
 * its own version of ioredis — passing an ioredis instance from the
 * top-level package causes type incompatibilities.
 */
function getConnectionOptions(): ConnectionOptions | null {
  if (!REDIS_URL) {
    serverLogger.warn("bullmq_redis_url_missing", {
      message: "REDIS_URL not set — background jobs will not be processed",
    });
    return null;
  }

  return {
    url: REDIS_URL,
    keyPrefix: REDIS_KEY_PREFIX,
    maxRetriesPerRequest: null, // REQUIRED by BullMQ
    enableReadyCheck: true,
    connectTimeout: REDIS_CONNECT_TIMEOUT_MS,
    retryStrategy: (times: number) => {
      if (times > 20) {
        serverLogger.error("bullmq_redis_retry_exhausted", { attempts: times });
        return null;
      }
      return Math.min(100 * 2 ** times, 3000);
    },
  };
}

export function getConnectionOptionsPublic(): ConnectionOptions | null {
  return getConnectionOptions();
}

// Keep a reference for legacy callers that expect a Redis instance
// (none currently, but exported for future use).
let connection: Redis | null = null;

function createConnection(): Redis | null {
  if (!REDIS_URL) return null;
  const conn = new Redis(REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    connectTimeout: REDIS_CONNECT_TIMEOUT_MS,
    retryStrategy: (times) => {
      if (times > 20) {
        serverLogger.error("bullmq_redis_retry_exhausted", { attempts: times });
        return null;
      }
      return Math.min(100 * 2 ** times, 3000);
    },
    keyPrefix: REDIS_KEY_PREFIX,
  });

  conn.on("connect", () => serverLogger.info("bullmq_redis_connecting", {}));
  conn.on("ready", () => serverLogger.info("bullmq_redis_ready", {}));
  conn.on("error", (err) => serverLogger.error("bullmq_redis_error", { message: err.message }));

  return conn;
}

export function getConnection(): Redis | null {
  if (connection === null) {
    connection = createConnection();
  }
  return connection;
}

// ---------------------------------------------------------------------
// Default job options per queue
// ---------------------------------------------------------------------
//
// Retry strategy: exponential backoff, only for retryable failures.
// Permanent failures (e.g. validation errors) are thrown with a
// non-retryable marker so the handler can skip retries.
// ---------------------------------------------------------------------

const DEFAULT_BACKOFF = {
  type: "exponential" as const,
  delay: 2000, // start at 2s, doubles each retry
};

const DEFAULT_ATTEMPTS = 5;

const QUEUE_DEFAULT_OPTIONS = {
  [QUEUE_NAMES.TOURNAMENT_COMPLETION]: {
    attempts: DEFAULT_ATTEMPTS,
    backoff: DEFAULT_BACKOFF,
    removeOnComplete: { count: 200 }, // keep last 200 completed
    removeOnFail: { count: 500 },     // keep last 500 failed for DLQ review
  },
  [QUEUE_NAMES.PRIZE_DISTRIBUTION]: {
    attempts: DEFAULT_ATTEMPTS,
    backoff: DEFAULT_BACKOFF,
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 1000 },
  },
  [QUEUE_NAMES.REFUND_PROCESSING]: {
    attempts: DEFAULT_ATTEMPTS,
    backoff: DEFAULT_BACKOFF,
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 1000 },
  },
  [QUEUE_NAMES.NOTIFICATIONS]: {
    attempts: 3, // notifications are less critical
    backoff: DEFAULT_BACKOFF,
    removeOnComplete: { count: 1000 },
    removeOnFail: { count: 500 },
  },
  [QUEUE_NAMES.PAYMENT_CLEANUP]: {
    attempts: 3,
    backoff: DEFAULT_BACKOFF,
    removeOnComplete: { count: 200 },
    removeOnFail: { count: 200 },
  },
  [QUEUE_NAMES.AUDIT_ARCHIVE]: {
    attempts: 3,
    backoff: DEFAULT_BACKOFF,
    removeOnComplete: { count: 50 },
    removeOnFail: { count: 100 },
  },
} as const;

// ---------------------------------------------------------------------
// Queue singletons (for enqueueing from API routes)
// ---------------------------------------------------------------------

const queueCache = new Map<QueueName, Queue>();

export function getQueue(name: QueueName): Queue | null {
  if (queueCache.has(name)) {
    return queueCache.get(name)!;
  }

  const opts = getConnectionOptions();
  if (!opts) return null;

  const queue = new Queue(name, {
    connection: opts,
    defaultJobOptions: QUEUE_DEFAULT_OPTIONS[name] as any,
  });

  queueCache.set(name, queue);
  serverLogger.info("bullmq_queue_created", { queue: name });
  return queue;
}

// ---------------------------------------------------------------------
// QueueEvents — for listening to job lifecycle events (metrics)
// ---------------------------------------------------------------------

const queueEventsCache = new Map<QueueName, QueueEvents>();

export function getQueueEvents(name: QueueName): QueueEvents | null {
  if (queueEventsCache.has(name)) {
    return queueEventsCache.get(name)!;
  }

  const opts = getConnectionOptions();
  if (!opts) return null;

  const events = new QueueEvents(name, { connection: opts });

  queueEventsCache.set(name, events);
  return events;
}

// ---------------------------------------------------------------------
// Graceful shutdown
// ---------------------------------------------------------------------

export async function closeAllQueues(): Promise<void> {
  serverLogger.info("bullmq_closing_queues", {});

  await Promise.all([
    ...Array.from(queueCache.values()).map((q) => q.close()),
    ...Array.from(queueEventsCache.values()).map((e) => e.close()),
  ]);

  if (connection) {
    await connection.quit();
    connection = null;
  }

  queueCache.clear();
  queueEventsCache.clear();

  serverLogger.info("bullmq_queues_closed", {});
}
// ---------------------------------------------------------------------
// Enqueue helper — used by API routes to add jobs
// ---------------------------------------------------------------------

/**
 * Enqueue a background job.
 *
 * @param queueName  Target queue
 * @param jobName    Job type within the queue (e.g. "distribute-prizes")
 * @param data       Job payload (must be JSON-serializable)
 * @param jobId      Optional explicit job ID — used for idempotency.
 *                   If the same jobId is enqueued twice, BullMQ dedupes.
 * @returns          The job ID, or null if the queue is unavailable.
 */
export async function enqueueJob(
  queueName: QueueName,
  jobName: string,
  data: any,
  jobId?: string,
): Promise<string | null> {
  const queue = getQueue(queueName);
  if (!queue) {
    serverLogger.warn("bullmq_enqueue_failed_no_queue", {
      queue: queueName,
      job: jobName,
    });
    return null;
  }

  try {
    const job = await queue.add(jobName, data, {
      jobId,
    });
    serverLogger.debug("bullmq_job_enqueued", {
      queue: queueName,
      job: jobName,
      jobId: job.id,
    });
    return job.id ?? null;
  } catch (err: any) {
    serverLogger.error("bullmq_enqueue_error", {
      queue: queueName,
      job: jobName,
      message: err.message,
    });
    return null;
  }
}

// ---------------------------------------------------------------------
// Idempotency helper — build a deterministic job ID
// ---------------------------------------------------------------------

/**
 * Build a deterministic job ID for idempotency.
 * Same inputs → same jobId → BullMQ dedupes (won't add twice).
 */
export function buildJobId(
  queueName: QueueName,
  jobName: string,
  identifiers: Record<string, string | number>,
): string {
  const parts = [queueName, jobName];
  for (const k of Object.keys(identifiers).sort()) {
    parts.push(`${k}:${identifiers[k]}`);
  }
  return parts.join("|");
}
