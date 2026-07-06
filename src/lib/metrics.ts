// =====================================================================
// TournamentHub Pro — Prometheus Metrics Registry
// =====================================================================
//
// Centralized metric definitions for the entire backend. Uses prom-client
// (the official Prometheus client for Node.js).
//
// Metric categories (per spec):
//   1. Application Metrics (API RPS, latency, error rate, percentiles)
//   2. Database Metrics (query latency, connections, deadlocks)
//   3. Redis Metrics (latency, memory, cache hit/miss, errors)
//   4. BullMQ Metrics (waiting/active/completed/failed jobs, DLQ size)
//   5. Payment Metrics (deposits, webhooks, processing time)
//   6. Wallet Metrics (credits, debits, withdrawals)
//   7. Tournament Metrics (joins, completion, refunds, prizes)
//   8. System Metrics (CPU, memory, event loop, uptime)
//
// Security: metrics NEVER expose user balances, tokens, API keys, or
// any PII. Only aggregate counts + durations.
// =====================================================================

import { Registry, Counter, Gauge, Histogram, collectDefaultMetrics } from "prom-client";

// ---------------------------------------------------------------------
// Create a custom registry (don't use the global default so we control
// exactly what's exposed)
// ---------------------------------------------------------------------

export const registry = new Registry();

// Collect default Node.js metrics (CPU, memory, event loop, GC, etc.)
collectDefaultMetrics({
  register: registry,
  prefix: "nodejs_",
  // Labels applied to all default metrics
  labels: {
    service: process.env.METRICS_SERVICE_NAME ?? "tournamenthub-api",
    environment: process.env.NODE_ENV ?? "development",
  },
});

// ---------------------------------------------------------------------
// Common labels
// ---------------------------------------------------------------------

const SERVICE_LABELS = {
  service: process.env.METRICS_SERVICE_NAME ?? "tournamenthub-api",
  environment: process.env.NODE_ENV ?? "development",
  version: process.env.npm_package_version ?? "unknown",
};

// =====================================================================
// 1. APPLICATION / API METRICS
// =====================================================================

export const httpRequestTotal = new Counter({
  name: "http_requests_total",
  help: "Total HTTP requests received",
  registers: [registry],
  labelNames: ["method", "path", "status"] as const,
});

export const httpRequestDuration = new Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  registers: [registry],
  labelNames: ["method", "path", "status"] as const,
  // Buckets optimized for API latency (0.5ms → 10s)
  buckets: [0.0005, 0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
});

export const httpRequestsInFlight = new Gauge({
  name: "http_requests_in_flight",
  help: "Number of HTTP requests currently being processed",
  registers: [registry],
});

export const apiErrorTotal = new Counter({
  name: "api_errors_total",
  help: "Total API errors (5xx responses)",
  registers: [registry],
  labelNames: ["method", "path"] as const,
});

export const activeConnections = new Gauge({
  name: "active_connections",
  help: "Number of active TCP connections to the server",
  registers: [registry],
});

export const activeUsers = new Gauge({
  name: "active_users",
  help: "Number of authenticated users active in the last 5 minutes",
  registers: [registry],
});

// =====================================================================
// 2. DATABASE METRICS (PostgreSQL)
// =====================================================================

export const dbQueryDuration = new Histogram({
  name: "db_query_duration_seconds",
  help: "PostgreSQL query duration in seconds",
  registers: [registry],
  labelNames: ["operation", "model"] as const,
  buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 5],
});

export const dbQueryTotal = new Counter({
  name: "db_queries_total",
  help: "Total PostgreSQL queries executed",
  registers: [registry],
  labelNames: ["operation", "model", "status"] as const,
});

export const dbActiveConnections = new Gauge({
  name: "db_active_connections",
  help: "Number of active PostgreSQL connections in the pool",
  registers: [registry],
});

export const dbPoolSize = new Gauge({
  name: "db_pool_size",
  help: "Maximum PostgreSQL connection pool size",
  registers: [registry],
});

export const dbPoolWaiting = new Gauge({
  name: "db_pool_waiting",
  help: "Number of requests waiting for a PostgreSQL connection",
  registers: [registry],
});

export const dbSlowQueries = new Counter({
  name: "db_slow_queries_total",
  help: "Total PostgreSQL queries exceeding the slow query threshold (1s)",
  registers: [registry],
  labelNames: ["operation", "model"] as const,
});

export const dbTransactionDuration = new Histogram({
  name: "db_transaction_duration_seconds",
  help: "PostgreSQL transaction duration in seconds",
  registers: [registry],
  labelNames: ["type"] as const, // e.g. "wallet", "tournament_join", "deposit"
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
});

export const dbFailedTransactions = new Counter({
  name: "db_failed_transactions_total",
  help: "Total PostgreSQL transactions that failed (rolled back)",
  registers: [registry],
  labelNames: ["type", "reason"] as const,
});

export const dbDeadlocks = new Counter({
  name: "db_deadlocks_total",
  help: "Total PostgreSQL deadlocks detected",
  registers: [registry],
});

export const dbLockWaitDuration = new Histogram({
  name: "db_lock_wait_seconds",
  help: "Time spent waiting for PostgreSQL row locks",
  registers: [registry],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 5],
});

// =====================================================================
// 3. REDIS METRICS
// =====================================================================

export const redisCommandDuration = new Histogram({
  name: "redis_command_duration_seconds",
  help: "Redis command duration in seconds",
  registers: [registry],
  labelNames: ["command"] as const,
  buckets: [0.0001, 0.0005, 0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
});

export const redisConnectedClients = new Gauge({
  name: "redis_connected_clients",
  help: "Number of clients connected to Redis",
  registers: [registry],
});

export const redisMemoryUsed = new Gauge({
  name: "redis_memory_used_bytes",
  help: "Redis memory usage in bytes",
  registers: [registry],
});

export const redisMemoryMax = new Gauge({
  name: "redis_memory_max_bytes",
  help: "Redis maximum memory limit in bytes",
  registers: [registry],
});

export const redisCacheHits = new Counter({
  name: "redis_cache_hits_total",
  help: "Total Redis cache hits",
  registers: [registry],
  labelNames: ["entity"] as const, // e.g. "leaderboard", "tournaments"
});

export const redisCacheMisses = new Counter({
  name: "redis_cache_misses_total",
  help: "Total Redis cache misses",
  registers: [registry],
  labelNames: ["entity"] as const,
});

export const redisCacheEvictions = new Counter({
  name: "redis_cache_evictions_total",
  help: "Total Redis cache key evictions",
  registers: [registry],
});

export const redisErrors = new Counter({
  name: "redis_errors_total",
  help: "Total Redis errors",
  registers: [registry],
  labelNames: ["type"] as const, // e.g. "connection", "command", "auth"
});

// =====================================================================
// 4. BULLMQ METRICS
// =====================================================================

export const bullmqWaitingJobs = new Gauge({
  name: "bullmq_waiting_jobs",
  help: "Number of BullMQ jobs waiting to be processed",
  registers: [registry],
  labelNames: ["queue"] as const,
});

export const bullmqActiveJobs = new Gauge({
  name: "bullmq_active_jobs",
  help: "Number of BullMQ jobs currently being processed",
  registers: [registry],
  labelNames: ["queue"] as const,
});

export const bullmqCompletedJobs = new Counter({
  name: "bullmq_completed_jobs_total",
  help: "Total BullMQ jobs completed successfully",
  registers: [registry],
  labelNames: ["queue"] as const,
});

export const bullmqFailedJobs = new Counter({
  name: "bullmq_failed_jobs_total",
  help: "Total BullMQ jobs that failed (after all retries)",
  registers: [registry],
  labelNames: ["queue"] as const,
});

export const bullmqRetryCount = new Counter({
  name: "bullmq_retries_total",
  help: "Total BullMQ job retry attempts",
  registers: [registry],
  labelNames: ["queue"] as const,
});

export const bullmqDlqSize = new Gauge({
  name: "bullmq_dlq_size",
  help: "Dead Letter Queue size (failed jobs retained for review)",
  registers: [registry],
  labelNames: ["queue"] as const,
});

export const bullmqJobDuration = new Histogram({
  name: "bullmq_job_duration_seconds",
  help: "BullMQ job processing duration in seconds",
  registers: [registry],
  labelNames: ["queue", "job"] as const,
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60],
});

export const bullmqWorkerConcurrency = new Gauge({
  name: "bullmq_worker_concurrency",
  help: "Configured worker concurrency per queue",
  registers: [registry],
  labelNames: ["queue"] as const,
});

// =====================================================================
// 5. PAYMENT METRICS
// =====================================================================

export const paymentDepositsTotal = new Counter({
  name: "payment_deposits_total",
  help: "Total deposit attempts",
  registers: [registry],
  labelNames: ["status"] as const, // "success", "failed", "expired", "cancelled"
});

export const paymentWebhooksTotal = new Counter({
  name: "payment_webhooks_total",
  help: "Total webhooks received from Space Pay",
  registers: [registry],
  labelNames: ["event", "status"] as const, // event: payment.success/failed/expired
});

export const paymentDuplicateWebhooks = new Counter({
  name: "payment_duplicate_webhooks_total",
  help: "Total duplicate webhooks detected (idempotency dedup)",
  registers: [registry],
});

export const paymentWebhookVerificationFailures = new Counter({
  name: "payment_webhook_verification_failures_total",
  help: "Total webhook signature verification failures",
  registers: [registry],
  labelNames: ["reason"] as const, // "invalid_signature", "missing_secret"
});

export const paymentProcessingDuration = new Histogram({
  name: "payment_processing_seconds",
  help: "Payment processing (wallet credit) duration in seconds",
  registers: [registry],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});

export const paymentAmountTotal = new Counter({
  name: "payment_amount_total_paisa",
  help: "Total payment amount processed (in paisa)",
  registers: [registry],
  labelNames: ["status"] as const,
});

// =====================================================================
// 6. WALLET METRICS
// =====================================================================

export const walletCredits = new Counter({
  name: "wallet_credits_total",
  help: "Total wallet credit operations",
  registers: [registry],
  labelNames: ["source"] as const, // "deposit", "prize", "refund", "referral", "admin"
});

export const walletDebits = new Counter({
  name: "wallet_debits_total",
  help: "Total wallet debit operations",
  registers: [registry],
  labelNames: ["source"] as const, // "tournament_entry", "withdrawal_hold", "admin"
});

export const walletWithdrawalRequests = new Counter({
  name: "wallet_withdrawal_requests_total",
  help: "Total withdrawal requests submitted",
  registers: [registry],
});

export const walletWithdrawalsApproved = new Counter({
  name: "wallet_withdrawals_approved_total",
  help: "Total withdrawals approved by admin",
  registers: [registry],
});

export const walletWithdrawalsRejected = new Counter({
  name: "wallet_withdrawals_rejected_total",
  help: "Total withdrawals rejected by admin",
  registers: [registry],
});

export const walletFailedTransactions = new Counter({
  name: "wallet_failed_transactions_total",
  help: "Total wallet transactions that failed",
  registers: [registry],
  labelNames: ["type", "reason"] as const,
});

export const walletAvailableCoinsInCirculation = new Gauge({
  name: "wallet_available_coins_in_circulation_paisa",
  help: "Total available coins across all wallets (aggregate, not per-user)",
  registers: [registry],
});

export const walletHeldCoins = new Gauge({
  name: "wallet_held_coins_paisa",
  help: "Total held coins across all wallets (pending withdrawals)",
  registers: [registry],
});

// =====================================================================
// 7. TOURNAMENT METRICS
// =====================================================================

export const tournamentJoins = new Counter({
  name: "tournament_joins_total",
  help: "Total tournament join attempts",
  registers: [registry],
  labelNames: ["status"] as const, // "success", "failed"
});

export const tournamentJoinFailures = new Counter({
  name: "tournament_join_failures_total",
  help: "Total tournament join failures by reason",
  registers: [registry],
  labelNames: ["reason"] as const, // "full", "already_joined", "insufficient_balance", "started", "cancelled"
});

export const tournamentCompletions = new Counter({
  name: "tournament_completions_total",
  help: "Total tournaments completed",
  registers: [registry],
});

export const tournamentCancellations = new Counter({
  name: "tournament_cancellations_total",
  help: "Total tournaments cancelled",
  registers: [registry],
});

export const tournamentRefunds = new Counter({
  name: "tournament_refunds_total",
  help: "Total tournament refunds processed",
  registers: [registry],
  labelNames: ["reason"] as const,
});

export const tournamentPrizeDistributions = new Counter({
  name: "tournament_prize_distributions_total",
  help: "Total prize distributions processed",
  registers: [registry],
  labelNames: ["status"] as const, // "success", "failed"
});

export const activeTournaments = new Gauge({
  name: "active_tournaments",
  help: "Number of active tournaments (status = LIVE or REGISTRATION_OPEN)",
  registers: [registry],
});

export const tournamentSlotFillRate = new Gauge({
  name: "tournament_slot_fill_rate",
  help: "Average slot fill rate across active tournaments (0-1)",
  registers: [registry],
});

// =====================================================================
// 8. SYSTEM METRICS
// =====================================================================
//
// Note: prom-client's collectDefaultMetrics() already provides:
//   - nodejs_process_cpu_seconds_total
//   - nodejs_process_resident_memory_bytes
//   - nodejs_eventloop_lag_seconds
//   - nodejs_process_uptime_seconds
//   - nodejs_heap_size_used_bytes
//   - and more...
//
// Additional custom system metrics:

export const processUptime = new Gauge({
  name: "app_uptime_seconds",
  help: "Application uptime in seconds",
  registers: [registry],
});

export const appInfo = new Gauge({
  name: "app_info",
  help: "Application metadata",
  registers: [registry],
  labelNames: ["version", "environment", "service"] as const,
});

// Set static info gauge
appInfo.set(SERVICE_LABELS, 1);

// =====================================================================
// Socket.IO Metrics
// =====================================================================

export const socketIoConnectedSockets = new Gauge({
  name: "socketio_connected_sockets",
  help: "Number of currently connected Socket.IO sockets",
  registers: [registry],
});

export const socketIoUniqueUsers = new Gauge({
  name: "socketio_unique_users",
  help: "Number of unique users with active Socket.IO connections",
  registers: [registry],
});

export const socketIoEventsSent = new Counter({
  name: "socketio_events_sent_total",
  help: "Total Socket.IO events sent to clients",
  registers: [registry],
  labelNames: ["event", "room_type"] as const, // room_type: user, tournament, admin
});

export const socketIoConnectionErrors = new Counter({
  name: "socketio_connection_errors_total",
  help: "Total Socket.IO connection errors",
  registers: [registry],
  labelNames: ["reason"] as const,
});

// ---------------------------------------------------------------------
// Export the registry for the /metrics endpoint
// ---------------------------------------------------------------------

export default registry;
