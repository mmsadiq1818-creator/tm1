// =====================================================================
// TournamentHub Pro — BullMQ Worker Process
// =====================================================================
//
// Standalone Node.js process that runs all BullMQ workers.
// Runs separately from the Next.js app so workers can scale
// independently (e.g. 1 web server + 3 worker processes).
//
// Startup:
//   node --import tsx src/server-worker.ts
//   (or via npm script: npm run worker:dev)
//
// Configuration (env vars):
//   REDIS_URL                          — Redis connection string
//   WORKER_CONCURRENCY                 — jobs per worker (default 5)
//   WORKER_TOURNAMENT_COMPLETION_CONCURRENCY  — per-queue override
//   WORKER_PRIZE_DISTRIBUTION_CONCURRENCY
//   WORKER_REFUND_PROCESSING_CONCURRENCY
//   WORKER_NOTIFICATIONS_CONCURRENCY
//   WORKER_PAYMENT_CLEANUP_CONCURRENCY
//   WORKER_AUDIT_ARCHIVE_CONCURRENCY
//
// Horizontal scaling:
//   Run multiple instances of this process. BullMQ distributes jobs
//   across workers automatically (only one worker processes each job).
// =====================================================================

import { Worker, type Job } from "bullmq";
import { getConnectionOptionsPublic, closeAllQueues, QUEUE_NAMES, type QueueName } from "./lib/queue";
import { serverLogger } from "./lib/logger";
import { initTransports, installGlobalErrorHandlers } from "./lib/structured-logger";
import { installShutdownHandlers, registerDefaultShutdownHandlers } from "./lib/graceful-shutdown";

// CRITICAL FIX: Initialize infrastructure for worker process
initTransports();
installGlobalErrorHandlers();
installShutdownHandlers();
registerDefaultShutdownHandlers();
import {
  handleTournamentCompletion,
  handlePrizeDistribution,
  handleRefundProcessing,
  handleNotification,
  handlePaymentCleanup,
  handleAuditArchive,
} from "./lib/job-handlers";
import type {
  TournamentCompletionJobData,
  PrizeDistributionJobData,
  RefundProcessingJobData,
  NotificationJobData,
  PaymentCleanupJobData,
  AuditArchiveJobData,
} from "./lib/job-definitions";

// ---------------------------------------------------------------------
// Worker configuration
// ---------------------------------------------------------------------

const DEFAULT_CONCURRENCY = Number(process.env.WORKER_CONCURRENCY ?? "5");

interface WorkerConfig {
  name: QueueName;
  concurrency: number;
  handler: (job: Job) => Promise<unknown>;
}

const workerConfigs: WorkerConfig[] = [
  {
    name: QUEUE_NAMES.TOURNAMENT_COMPLETION,
    concurrency: Number(process.env.WORKER_TOURNAMENT_COMPLETION_CONCURRENCY ?? DEFAULT_CONCURRENCY),
    handler: handleTournamentCompletion as (job: Job) => Promise<unknown>,
  },
  {
    name: QUEUE_NAMES.PRIZE_DISTRIBUTION,
    concurrency: Number(process.env.WORKER_PRIZE_DISTRIBUTION_CONCURRENCY ?? DEFAULT_CONCURRENCY),
    handler: handlePrizeDistribution as (job: Job) => Promise<unknown>,
  },
  {
    name: QUEUE_NAMES.REFUND_PROCESSING,
    concurrency: Number(process.env.WORKER_REFUND_PROCESSING_CONCURRENCY ?? DEFAULT_CONCURRENCY),
    handler: handleRefundProcessing as (job: Job) => Promise<unknown>,
  },
  {
    name: QUEUE_NAMES.NOTIFICATIONS,
    concurrency: Number(process.env.WORKER_NOTIFICATIONS_CONCURRENCY ?? 10), // notifications can be higher
    handler: handleNotification as (job: Job) => Promise<unknown>,
  },
  {
    name: QUEUE_NAMES.PAYMENT_CLEANUP,
    concurrency: Number(process.env.WORKER_PAYMENT_CLEANUP_CONCURRENCY ?? 2),
    handler: handlePaymentCleanup as (job: Job) => Promise<unknown>,
  },
  {
    name: QUEUE_NAMES.AUDIT_ARCHIVE,
    concurrency: Number(process.env.WORKER_AUDIT_ARCHIVE_CONCURRENCY ?? 1),
    handler: handleAuditArchive as (job: Job) => Promise<unknown>,
  },
];

// ---------------------------------------------------------------------
// Create workers
// ---------------------------------------------------------------------

function createWorkers(): Worker[] {
  const opts = getConnectionOptionsPublic();
  if (!opts) {
    serverLogger.error("worker_no_redis_connection", {
      message: "REDIS_URL not set — workers cannot start",
    });
    process.exit(1);
  }

  const workers: Worker[] = [];

  for (const config of workerConfigs) {
    const worker = new Worker(
      config.name,
      async (job) => {
        return config.handler(job);
      },
      {
        connection: opts,
        concurrency: config.concurrency,
      },
    );

    // ---- Worker event handlers ----

    worker.on("ready", () => {
      serverLogger.info("worker_ready", {
        queue: config.name,
        concurrency: config.concurrency,
      });
    });

    worker.on("active", (job) => {
      serverLogger.debug("worker_job_active", {
        queue: config.name,
        jobId: job.id,
        jobName: job.name,
      });
    });

    worker.on("completed", (job, result) => {
      serverLogger.info("worker_job_completed", {
        queue: config.name,
        jobId: job.id,
        jobName: job.name,
        result,
      });
    });

    worker.on("failed", (job, err) => {
      serverLogger.error("worker_job_failed", {
        queue: config.name,
        jobId: job?.id,
        jobName: job?.name,
        attemptsMade: job?.attemptsMade,
        message: err.message,
        // After all retries are exhausted, the job stays in the failed set
        // (removeOnFail keeps the last N) — this is our Dead Letter Queue.
        movedToDLQ: (job?.attemptsMade ?? 0) >= (job?.opts.attempts ?? 0),
      });
    });

    worker.on("error", (err) => {
      serverLogger.error("worker_error", {
        queue: config.name,
        message: err.message,
      });
    });

    workers.push(worker);
    serverLogger.info("worker_created", {
      queue: config.name,
      concurrency: config.concurrency,
    });
  }

  return workers;
}

// ---------------------------------------------------------------------
// Start workers
// ---------------------------------------------------------------------

console.log("\n🔧 TournamentHub Pro — Background Worker Process\n");
console.log(`   Concurrency (default): ${DEFAULT_CONCURRENCY}`);
console.log(`   Redis: ${process.env.REDIS_URL ? "configured" : "NOT SET"}\n`);

const workers = createWorkers();

console.log(`   Started ${workers.length} workers:`);
for (const w of workers) {
  console.log(`     • ${w.name}`);
}
console.log("");

// ---------------------------------------------------------------------
// Graceful shutdown
// ---------------------------------------------------------------------

let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`\n${signal} received, shutting down workers...`);
  serverLogger.info("worker_shutdown_started", { signal });

  // Stop accepting new jobs — current jobs finish their current attempt
  await Promise.all(workers.map((w) => w.close(true))); // false = don't wait for active jobs

  // Close queue connections
  await closeAllQueues();

  serverLogger.info("worker_shutdown_complete", {});
  console.log("Workers shut down. Exiting.\n");
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

// ---------------------------------------------------------------------
// Keep the process alive + report metrics periodically
// ---------------------------------------------------------------------

setInterval(() => {
  for (const worker of workers) {
    // BullMQ exposes metrics via worker.getJobCounts() — but that's on the
    // Queue, not the Worker. The admin /api/admin/jobs endpoint reads
    // from the Queue. Here we just log that the worker is alive.
    serverLogger.debug("worker_heartbeat", {
      queue: worker.name,
      isRunning: worker.isRunning(),
    });
  }
}, 60000); // every 60s
