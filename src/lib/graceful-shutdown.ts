// =====================================================================
// TournamentHub Pro — Graceful Shutdown Coordinator
// =====================================================================
//
// Ensures zero data loss during deployments by orchestrating the
// shutdown of all resources in the correct order:
//
//   1. Stop accepting new HTTP requests (Next.js handles this)
//   2. Finish active HTTP requests (drain with timeout)
//   3. Stop accepting new BullMQ jobs (worker.close(false))
//   4. Finish active BullMQ jobs (wait with timeout)
//   5. Close Socket.IO connections (disconnect all sockets)
//   6. Close Redis connections (cache, rate limiter, BullMQ, Socket.IO)
//   7. Close PostgreSQL connection pool
//   8. Flush logs (ensure all buffered logs are written)
//   9. Exit process
//
// Used by:
//   - Next.js API server (via SIGTERM/SIGINT handlers)
//   - BullMQ worker process (src/server-worker.ts)
//   - Socket.IO server process (src/server-socket.ts)
//
// Each resource registers a shutdown handler; the coordinator calls
// them in order with a per-resource timeout.
// =====================================================================

import { serverLogger } from "./logger";

// ---------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------

export interface ShutdownHandler {
  name: string;
  handler: () => Promise<void>;
  timeoutMs: number; // max time to wait for this handler
}

export interface ShutdownContext {
  signal: string;
  startTime: number;
}

// ---------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------

const handlers: ShutdownHandler[] = [];
let isShuttingDown = false;
let shutdownStartTime = 0;

/**
 * Register a shutdown handler. Handlers are called in registration order.
 * Call this during module initialization to ensure your resource is
 * cleaned up on shutdown.
 */
export function registerShutdownHandler(
  name: string,
  handler: () => Promise<void>,
  timeoutMs: number = 10000,
): void {
  handlers.push({ name, handler, timeoutMs });
  serverLogger.info("shutdown_handler_registered", { name, timeoutMs });
}

/**
 * Check if the process is currently shutting down.
 * Useful for health check endpoints — return 503 during shutdown so
 * the load balancer stops sending traffic.
 */
export function isGracefulShutdownInProgress(): boolean {
  return isShuttingDown;
}

/**
 * Get shutdown duration so far (in ms).
 */
export function getShutdownDuration(): number {
  if (!isShuttingDown) return 0;
  return Date.now() - shutdownStartTime;
}

// ---------------------------------------------------------------------
// Execute shutdown
// ---------------------------------------------------------------------

async function executeHandler(handler: ShutdownHandler): Promise<void> {
  const start = Date.now();
  serverLogger.info("shutdown_handler_starting", {
    name: handler.name,
    timeoutMs: handler.timeoutMs,
  });

  try {
    // Race the handler against a timeout
    await Promise.race([
      handler.handler(),
      new Promise<void>((_, reject) =>
        setTimeout(
          () => reject(new Error(`Handler '${handler.name}' timed out after ${handler.timeoutMs}ms`)),
          handler.timeoutMs,
        ),
      ),
    ]);

    const duration = Date.now() - start;
    serverLogger.info("shutdown_handler_completed", {
      name: handler.name,
      durationMs: duration,
    });
  } catch (err: any) {
    const duration = Date.now() - start;
    serverLogger.error("shutdown_handler_failed", {
      name: handler.name,
      durationMs: duration,
      message: err.message,
    });
    // Don't rethrow — continue with other handlers
  }
}

/**
 * Perform graceful shutdown.
 *
 * @param signal — the signal that triggered the shutdown (SIGTERM, SIGINT)
 * @param exitCode — process exit code (default 0)
 */
export async function gracefulShutdown(signal: string = "SIGTERM", exitCode: number = 0): Promise<void> {
  if (isShuttingDown) {
    serverLogger.warn("shutdown_already_in_progress", { signal });
    return;
  }

  isShuttingDown = true;
  shutdownStartTime = Date.now();

  serverLogger.info("graceful_shutdown_started", {
    signal,
    handlerCount: handlers.length,
    pid: process.pid,
  });

  // Mark the process as not ready (health/ready will return 503)
  // This tells the load balancer to stop sending new traffic
  // (Next.js + Kubernetes will handle this via the readiness probe)

  // Execute handlers in order
  for (const handler of handlers) {
    await executeHandler(handler);
  }

  const totalDuration = Date.now() - shutdownStartTime;
  serverLogger.info("graceful_shutdown_complete", {
    signal,
    totalDurationMs: totalDuration,
    pid: process.pid,
  });

  // Flush logs before exit
  try {
    const { flushAllTransports } = await import("./log-transport");
    await flushAllTransports();
  } catch {
    // ignore — best effort
  }

  // Small delay to ensure logs are written
  setTimeout(() => process.exit(exitCode), 100);
}

// ---------------------------------------------------------------------
// Install signal handlers
// ---------------------------------------------------------------------

let handlersInstalled = false;

export function installShutdownHandlers(): void {
  if (handlersInstalled) return;
  handlersInstalled = true;

  // SIGTERM — Kubernetes sends this during pod termination
  process.on("SIGTERM", () => {
    void gracefulShutdown("SIGTERM", 0);
  });

  // SIGINT — Ctrl+C in terminal
  process.on("SIGINT", () => {
    void gracefulShutdown("SIGINT", 0);
  });

  // Unhandled promise rejection — log + shutdown (don't leave process in undefined state)
  process.on("unhandledRejection", (reason) => {
    serverLogger.error("unhandled_promise_rejection", {
      reason: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
    });
    void gracefulShutdown("unhandledRejection", 1);
  });

  // Uncaught exception — log + shutdown (process state is compromised)
  process.on("uncaughtException", (err: Error) => {
    serverLogger.error("uncaught_exception", {
      error: err.message,
      stack: err.stack,
    });
    void gracefulShutdown("uncaughtException", 1);
  });

  serverLogger.info("shutdown_handlers_installed", { pid: process.pid });
}

// ---------------------------------------------------------------------
// Default resource handlers
// ---------------------------------------------------------------------
//
// Register handlers for the standard resources. These are safe to call
// even if the resource wasn't initialized (they check for null/undefined).
// ---------------------------------------------------------------------

export function registerDefaultShutdownHandlers(): void {
  // 1. BullMQ workers — stop accepting new jobs, finish active ones
  registerShutdownHandler("bullmq-workers", async () => {
    try {
      const { closeAllQueues } = await import("./queue");
      await closeAllQueues();
    } catch {
      // queues not initialized — skip
    }
  }, 15000); // 15s — allow active jobs to finish

  // 2. Redis connections — close gracefully
  registerShutdownHandler("redis", async () => {
    try {
      const { redis } = await import("./redis");
      if (redis) {
        await redis.quit();
      }
    } catch {
      // ignore
    }
  }, 5000);

  // 3. PostgreSQL — close connection pool
  registerShutdownHandler("postgresql", async () => {
    try {
      const { db } = await import("./db");
      await db.$disconnect();
    } catch {
      // ignore
    }
  }, 5000);

  // 4. Log transports — flush pending logs
  registerShutdownHandler("log-transports", async () => {
    try {
      const { closeAllTransports } = await import("./log-transport");
      await closeAllTransports();
    } catch {
      // ignore
    }
  }, 3000);
}
