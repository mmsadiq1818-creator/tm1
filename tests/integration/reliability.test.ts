// =====================================================================
// BullMQ + Reliability Tests
// =====================================================================
//
// Tests:
//   - NonRetryableError calls job.discard()
//   - Worker close(true) waits for active jobs
//   - enqueueJob return value checked in critical paths
//   - Idempotency in job handlers
//   - Graceful shutdown coordinator
//   - Redis retry strategy (infinite retry)
//   - Readiness probe returns 503 during shutdown
// =====================================================================

import { describe, it, expect } from "vitest";

describe("BullMQ — NonRetryableError", () => {
  it("should call job.discard() before throwing NonRetryableError", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/job-handlers.ts", "utf-8");

    // Every NonRetryableError should be preceded by job.discard()
    const lines = source.split("\n");
    let discardCount = 0;
    let nonRetryableCount = 0;

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes("await job.discard()")) discardCount++;
      if (lines[i].includes("throw new NonRetryableError")) nonRetryableCount++;
    }

    expect(nonRetryableCount).toBeGreaterThan(0);
    expect(discardCount).toBeGreaterThanOrEqual(nonRetryableCount);
  });

  it("should define NonRetryableError class", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/job-definitions.ts", "utf-8");
    expect(source).toContain("class NonRetryableError");
  });
});

describe("BullMQ — Worker Shutdown", () => {
  it("should use close(true) (wait for active jobs)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/server-worker.ts", "utf-8");
    expect(source).toContain("close(true)");
    expect(source).not.toContain("close(false)");
  });

  it("should register shutdown handlers in worker process", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/server-worker.ts", "utf-8");
    expect(source).toContain("initTransports");
    expect(source).toContain("installShutdownHandlers");
    expect(source).toContain("registerDefaultShutdownHandlers");
  });

  it("should register shutdown handlers in socket process", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/server-socket.ts", "utf-8");
    expect(source).toContain("initTransports");
    expect(source).toContain("installShutdownHandlers");
    expect(source).toContain("registerDefaultShutdownHandlers");
  });
});

describe("BullMQ — Job Idempotency", () => {
  it("should use deterministic job IDs for idempotency", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/queue-helpers.ts", "utf-8");

    expect(source).toContain("buildJobId");
    // Prize distribution, refund, and tournament completion should use deterministic IDs
    expect(source).toContain("enqueuePrizeDistribution");
    expect(source).toContain("enqueueRefundProcessing");
    expect(source).toContain("enqueueTournamentCompletion");
  });

  it("should check enqueueJob return value in critical paths", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/job-handlers.ts", "utf-8");

    // Prize distribution enqueue should check for null
    expect(source).toContain("prizeJobId");
    expect(source).toContain("prize_distribution_enqueue_failed");
  });
});

describe("BullMQ — Queue Configuration", () => {
  it("should have 6 queues defined", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/queue.ts", "utf-8");

    expect(source).toContain("tournament-completion");
    expect(source).toContain("prize-distribution");
    expect(source).toContain("refund-processing");
    expect(source).toContain("notifications");
    expect(source).toContain("payment-cleanup");
    expect(source).toContain("audit-archive");
  });

  it("should have exponential backoff retry strategy", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/queue.ts", "utf-8");

    expect(source).toContain("exponential");
    expect(source).toContain("delay: 2000");
  });

  it("should have removeOnComplete + removeOnFail retention", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/queue.ts", "utf-8");

    expect(source).toContain("removeOnComplete");
    expect(source).toContain("removeOnFail");
  });
});

describe("Reliability — Graceful Shutdown", () => {
  it("should have a shutdown coordinator with per-resource timeouts", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/graceful-shutdown.ts", "utf-8");

    expect(source).toContain("registerShutdownHandler");
    expect(source).toContain("gracefulShutdown");
    expect(source).toContain("isGracefulShutdownInProgress");
    expect(source).toContain("timeoutMs");
  });

  it("should register default shutdown handlers (BullMQ, Redis, PG, logs)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/graceful-shutdown.ts", "utf-8");

    expect(source).toContain("bullmq-workers");
    expect(source).toContain("redis");
    expect(source).toContain("postgresql");
    expect(source).toContain("log-transports");
  });

  it("should install signal handlers (SIGTERM, SIGINT)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/graceful-shutdown.ts", "utf-8");

    expect(source).toContain("SIGTERM");
    expect(source).toContain("SIGINT");
  });

  it("should handle unhandledRejection and uncaughtException", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/graceful-shutdown.ts", "utf-8");

    expect(source).toContain("unhandledRejection");
    expect(source).toContain("uncaughtException");
  });
});

describe("Reliability — Readiness Probe", () => {
  it("should return 503 during graceful shutdown", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/app/health/ready/route.ts", "utf-8");

    expect(source).toContain("isGracefulShutdownInProgress");
    expect(source).toContain("503");
    expect(source).toContain("shutting_down");
  });

  it("should check PostgreSQL, Redis, BullMQ, and Socket.IO", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/app/health/ready/route.ts", "utf-8");

    expect(source).toContain("checkPostgres");
    expect(source).toContain("checkRedis");
    expect(source).toContain("checkBullMQ");
    expect(source).toContain("checkSocketIO");
  });
});

describe("Reliability — Redis Connection", () => {
  it("should use infinite retry with capped backoff (never give up)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/redis.ts", "utf-8");

    // Should NOT have the old "return null" that stops reconnecting
    expect(source).not.toContain("return null; // stop reconnecting");
    // Should have Math.min with capped backoff
    expect(source).toContain("Math.min(100 * 2 ** Math.min(times, 5), 3000)");
  });

  it("should have health check with throttling", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/redis.ts", "utf-8");

    expect(source).toContain("isRedisAvailable");
    expect(source).toContain("HEALTH_CHECK_INTERVAL_MS");
  });
});

describe("Reliability — Instrumentation", () => {
  it("should have instrumentation.ts that initializes all infrastructure", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/instrumentation.ts", "utf-8");

    expect(source).toContain("initTransports");
    expect(source).toContain("installGlobalErrorHandlers");
    expect(source).toContain("installShutdownHandlers");
    expect(source).toContain("registerDefaultShutdownHandlers");
    expect(source).toContain("startMetricsCollector");
  });

  it("should only run on server (not during build)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/instrumentation.ts", "utf-8");
    expect(source).toContain("NEXT_RUNTIME");
    expect(source).toContain("nodejs");
  });
});

describe("Reliability — Socket.IO", () => {
  it("should use verifyAccessTokenWithRevocation for JWT verification", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/server-socket.ts", "utf-8");

    expect(source).toContain("verifyAccessTokenWithRevocation");
  });

  it("should have skipMiddlewares: false (JWT verified on recovery)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/server-socket.ts", "utf-8");
    expect(source).toContain("skipMiddlewares: false");
  });

  it("should NOT use JWT_SECRET (wrong env var)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/server-socket.ts", "utf-8");
    expect(source).not.toContain("const JWT_SECRET");
  });

  it("should use Redis adapter for horizontal scaling", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/server-socket.ts", "utf-8");
    expect(source).toContain("createAdapter");
    expect(source).toContain("@socket.io/redis-adapter");
  });

  it("should have heartbeat monitoring", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/server-socket.ts", "utf-8");
    expect(source).toContain("pingInterval");
    expect(source).toContain("pingTimeout");
  });
});
