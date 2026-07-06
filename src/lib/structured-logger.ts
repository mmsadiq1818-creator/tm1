// =====================================================================
// TournamentHub Pro — Structured Logger (production-grade)
// =====================================================================
//
// Replaces the basic logger with a production-ready structured logging
// system that supports:
//   - Structured JSON output (every field is searchable)
//   - 6 log levels (TRACE, DEBUG, INFO, WARN, ERROR, FATAL)
//   - Request correlation (Request ID, Correlation ID via AsyncLocalStorage)
//   - Financial context (wallet/deposit/withdrawal/payment/tournament IDs)
//   - Sensitive data masking (passwords, tokens, secrets auto-redacted)
//   - Asynchronous writes (never blocks API responses)
//   - Pluggable transports (console, file with rotation, external webhook)
//   - Stack traces (dev only — never in production)
//   - Service/environment/hostname/pid in every log entry
//
// Usage:
//   import { log } from "@/lib/structured-logger";
//
//   log.info("user_logged_in", { userId: "u1", method: "password" });
//   log.warn("rate_limit_exceeded", { endpoint: "login", ip: "1.2.3.4" });
//   log.error("payment_failed", { depositId: "d1", error: err.message });
//   log.fatal("database_connection_lost", { error: err.message });
//
// With financial context:
//   log.info("deposit_credited", {
//     depositId: deposit.id,
//     amount: 500,
//     paymentReference: order.orderId,
//   });
// =====================================================================

import { hostname } from "os";
import { sanitize } from "./log-sanitizer";
import {
  getLogContext,
  type LogContext,
} from "./log-context";
import {
  addTransport,
  getTransports,
  ConsoleTransport,
  type LogEntry,
} from "./log-transport";

// ---------------------------------------------------------------------
// Log levels
// ---------------------------------------------------------------------

export type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal";

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  trace: 0,
  debug: 1,
  info: 2,
  warn: 3,
  error: 4,
  fatal: 5,
};

const DEFAULT_LEVEL: LogLevel =
  (process.env.LOG_LEVEL as LogLevel) ??
  (process.env.NODE_ENV === "production" ? "info" : "debug");

let currentMinLevel: LogLevel = DEFAULT_LEVEL;

export function setLogLevel(level: LogLevel): void {
  currentMinLevel = level;
}

export function getLogLevel(): LogLevel {
  return currentMinLevel;
}

function shouldLog(level: LogLevel): boolean {
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[currentMinLevel];
}

// ---------------------------------------------------------------------
// Static fields (computed once at startup)
// ---------------------------------------------------------------------

const SERVICE_NAME = process.env.LOG_SERVICE_NAME ?? "tournamenthub-api";
const ENVIRONMENT = process.env.NODE_ENV ?? "development";
const HOSTNAME = hostname();
const PID = process.pid;
const IS_DEV = ENVIRONMENT !== "production";

// ---------------------------------------------------------------------
// Async write queue
// ---------------------------------------------------------------------
//
// Logs are pushed to a queue and flushed by a background timer.
// This ensures logging NEVER blocks the API response.
// ---------------------------------------------------------------------

interface QueuedLog {
  level: LogLevel;
  entry: LogEntry;
  formattedLine: string;
}

const logQueue: QueuedLog[] = [];
let flushInProgress = false;
const FLUSH_INTERVAL_MS = 100; // flush every 100ms

function enqueueLog(level: LogLevel, entry: LogEntry, formattedLine: string): void {
  logQueue.push({ level, entry, formattedLine });
  // Trigger async flush (non-blocking)
  void flushLogs();
}

async function flushLogs(): Promise<void> {
  if (flushInProgress || logQueue.length === 0) return;
  flushInProgress = true;

  try {
    const batch = logQueue.splice(0, 500); // process up to 500 at a time
    const transports = getTransports();

    for (const { level, formattedLine, entry } of batch) {
      for (const transport of transports) {
        try {
          await transport.write(level, formattedLine, entry);
        } catch {
          // Transport error — don't let it crash the app
          // (the transport itself should handle errors gracefully)
        }
      }
    }
  } finally {
    flushInProgress = false;

    // If more logs accumulated during flush, flush again
    if (logQueue.length > 0) {
      setTimeout(() => void flushLogs(), 0);
    }
  }
}

// Periodic flush safety net (catches any logs that didn't trigger flush)
setInterval(() => {
  if (logQueue.length > 0) {
    void flushLogs();
  }
}, FLUSH_INTERVAL_MS).unref(); // .unref() so the timer doesn't keep the process alive

// ---------------------------------------------------------------------
// Build a log entry
// ---------------------------------------------------------------------

function buildEntry(
  level: LogLevel,
  event: string,
  message: string,
  data?: Record<string, unknown>,
): LogEntry {
  const context = getLogContext();

  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level: level.toUpperCase(),
    service: SERVICE_NAME,
    environment: ENVIRONMENT,
    hostname: HOSTNAME,
    pid: PID,
    event,
    message,
  };

  // Add request correlation context
  if (context.requestId) entry.requestId = context.requestId;
  if (context.correlationId) entry.correlationId = context.correlationId;
  if (context.traceId) entry.traceId = context.traceId;

  // Add auth context
  if (context.userId) entry.userId = context.userId;
  if (context.adminId) entry.adminId = context.adminId;

  // Add HTTP context
  if (context.ipAddress) entry.ipAddress = context.ipAddress;
  if (context.httpMethod) entry.httpMethod = context.httpMethod;
  if (context.requestPath) entry.requestPath = context.requestPath;

  // Add financial context (for traceability)
  if (context.walletTransactionId) entry.walletTransactionId = context.walletTransactionId;
  if (context.depositId) entry.depositId = context.depositId;
  if (context.withdrawalId) entry.withdrawalId = context.withdrawalId;
  if (context.paymentReference) entry.paymentReference = context.paymentReference;
  if (context.spacepayTransactionId) entry.spacepayTransactionId = context.spacepayTransactionId;
  if (context.tournamentId) entry.tournamentId = context.tournamentId;
  if (context.joinReferenceId) entry.joinReferenceId = context.joinReferenceId;

  // Add custom data (sanitized — sensitive fields auto-masked)
  if (data) {
    const sanitized = sanitize(data) as Record<string, unknown>;
    for (const [key, value] of Object.entries(sanitized)) {
      // Don't overwrite core fields
      if (!(key in entry)) {
        entry[key] = value;
      }
    }
  }

  return entry;
}

// ---------------------------------------------------------------------
// Format entry as JSON line
// ---------------------------------------------------------------------

function formatEntry(entry: LogEntry): string {
  // In production, don't include stack traces
  // In development, include stack traces for errors
  if (!IS_DEV) {
    delete (entry as any).stack;
  }

  return JSON.stringify(entry);
}

// ---------------------------------------------------------------------
// Core log function
// ---------------------------------------------------------------------

function log(
  level: LogLevel,
  event: string,
  data?: Record<string, unknown>,
  message?: string,
): void {
  if (!shouldLog(level)) return;

  // Extract message from data if not provided
  const msg = message ?? (typeof data?.message === "string" ? data.message : event);
  const entry = buildEntry(level, event, msg, data);

  // Add stack trace for errors in development
  if ((level === "error" || level === "fatal") && IS_DEV) {
    const err = data?.error;
    if (err instanceof Error) {
      entry.stack = err.stack;
    }
  }

  const formattedLine = formatEntry(entry);
  enqueueLog(level, entry, formattedLine);
}

// ---------------------------------------------------------------------
// Public API — the `log` object
// ---------------------------------------------------------------------

export const structuredLog = {
  trace: (event: string, data?: Record<string, unknown>, message?: string) =>
    log("trace", event, data, message),

  debug: (event: string, data?: Record<string, unknown>, message?: string) =>
    log("debug", event, data, message),

  info: (event: string, data?: Record<string, unknown>, message?: string) =>
    log("info", event, data, message),

  warn: (event: string, data?: Record<string, unknown>, message?: string) =>
    log("warn", event, data, message),

  error: (event: string, data?: Record<string, unknown>, message?: string) =>
    log("error", event, data, message),

  fatal: (event: string, data?: Record<string, unknown>, message?: string) =>
    log("fatal", event, data, message),

  // Set the minimum log level at runtime
  setLevel: setLogLevel,

  // Flush pending logs (useful before process exit)
  flush: flushLogs,
};

// ---------------------------------------------------------------------
// Initialize default transports
// ---------------------------------------------------------------------
//
// On first import, add the console transport. File + webhook transports
// are added by the app's bootstrap code (see initTransports() below).
// ---------------------------------------------------------------------

let initialized = false;

export function initTransports(): void {
  if (initialized) return;
  initialized = true;

  // Always add console transport
  addTransport(new ConsoleTransport());

  // Add file transport if LOG_FILE_DIR is set
  const logFileDir = process.env.LOG_FILE_DIR;
  if (logFileDir) {
    const { FileTransport } = require("./log-transport");
    addTransport(
      new FileTransport({
        logDir: logFileDir,
        filename: process.env.LOG_FILE_NAME ?? "app.log",
        maxFileSize: Number(process.env.LOG_FILE_MAX_SIZE ?? 10 * 1024 * 1024),
        maxFiles: Number(process.env.LOG_FILE_MAX_FILES ?? 5),
      }),
    );
  }

  // Add webhook transport if LOG_WEBHOOK_URL is set
  const webhookUrl = process.env.LOG_WEBHOOK_URL;
  if (webhookUrl) {
    const { WebhookTransport } = require("./log-transport");
    addTransport(
      new WebhookTransport({
        endpoint: webhookUrl,
        apiKey: process.env.LOG_WEBHOOK_API_KEY,
        maxBatchSize: Number(process.env.LOG_WEBHOOK_BATCH_SIZE ?? 100),
        flushIntervalMs: Number(process.env.LOG_WEBHOOK_FLUSH_MS ?? 5000),
      }),
    );
  }

  structuredLog.info("logger_initialized", {
    level: currentMinLevel,
    environment: ENVIRONMENT,
    transports: getTransports().map((t) => t.name),
  });
}

// ---------------------------------------------------------------------
// Global error handlers
// ---------------------------------------------------------------------

export function installGlobalErrorHandlers(): void {
  // Unhandled promise rejection
  process.on("unhandledRejection", (reason, promise) => {
    structuredLog.fatal("unhandled_promise_rejection", {
      reason: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
    });
  });

  // Uncaught exception
  process.on("uncaughtException", (err: Error) => {
    structuredLog.fatal("uncaught_exception", {
      error: err.message,
      stack: err.stack,
    });
    // Give the logger time to flush, then exit
    setTimeout(() => process.exit(1), 1000);
  });

  // Graceful shutdown logging
  const shutdown = (signal: string) => {
    structuredLog.info("server_shutdown", { signal });
    void flushLogs().then(() => {
      void import("./log-transport").then(({ closeAllTransports }) =>
        closeAllTransports(),
      );
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  structuredLog.info("global_error_handlers_installed", {});
}

// ---------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------

export default structuredLog;
