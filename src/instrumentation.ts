// =====================================================================
// TournamentHub Pro — Next.js Instrumentation (bootstrap)
// =====================================================================
//
// This file is automatically loaded by Next.js on server startup.
// It initializes all the infrastructure that was previously dead code:
//   - Structured logger transports (console, file, webhook)
//   - Global error handlers (unhandledRejection, uncaughtException)
//   - Graceful shutdown handlers (SIGTERM, SIGINT)
//   - Default shutdown handlers (BullMQ, Redis, PostgreSQL, logs)
//   - Metrics collector (periodic system + DB + Redis + BullMQ metrics)
//
// Without this file, structured logs are silently discarded, no
// graceful shutdown occurs, and /api/metrics returns only Node.js
// runtime metrics.
// =====================================================================

export async function register() {
  // Only run on the server (not during build)
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Initialize structured logger transports
    const { initTransports, installGlobalErrorHandlers } = await import("./lib/structured-logger");
    initTransports();
    installGlobalErrorHandlers();

    // Initialize graceful shutdown
    const { installShutdownHandlers, registerDefaultShutdownHandlers } = await import("./lib/graceful-shutdown");
    installShutdownHandlers();
    registerDefaultShutdownHandlers();

    // Start periodic metrics collection
    const { startMetricsCollector } = await import("./lib/metrics-collector");
    startMetricsCollector();

    console.log("[instrumentation] Logger, shutdown handlers, and metrics collector initialized");
  }
}
