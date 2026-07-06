// =====================================================================
// TournamentHub Pro — Log Context (request/correlation/financial)
// =====================================================================
//
// Uses Node.js AsyncLocalStorage to propagate request context across
// async boundaries (API handlers → BullMQ jobs → Socket.IO events)
// WITHOUT passing it explicitly through every function call.
//
// Context fields:
//   - requestId: unique per HTTP request (from middleware)
//   - correlationId: links related operations (e.g. join → ledger → audit)
//   - traceId: for OpenTelemetry distributed tracing (future)
//   - userId: authenticated user (if applicable)
//   - adminId: authenticated admin (if applicable)
//   - ipAddress: client IP
//   - httpMethod: GET/POST/etc.
//   - requestPath: /api/wallet/deposit
//   - Financial context:
//     - walletTransactionId
//     - depositId
//     - withdrawalId
//     - paymentReference
//     - spacepayTransactionId
//     - tournamentId
//     - joinReferenceId
// =====================================================================

import { AsyncLocalStorage } from "async_hooks";
import { randomUUID } from "crypto";

// ---------------------------------------------------------------------
// Context type
// ---------------------------------------------------------------------

export interface LogContext {
  // Request correlation
  requestId?: string;
  correlationId?: string;
  traceId?: string;

  // Auth context
  userId?: string;
  adminId?: string;

  // HTTP context
  ipAddress?: string;
  httpMethod?: string;
  requestPath?: string;

  // Financial context (for traceability)
  walletTransactionId?: string;
  depositId?: string;
  withdrawalId?: string;
  paymentReference?: string;
  spacepayTransactionId?: string;
  tournamentId?: string;
  joinReferenceId?: string;
}

// ---------------------------------------------------------------------
// AsyncLocalStorage singleton
// ---------------------------------------------------------------------

const logContextStorage = new AsyncLocalStorage<LogContext>();

// ---------------------------------------------------------------------
// Get the current context (empty if outside a request)
// ---------------------------------------------------------------------

export function getLogContext(): LogContext {
  return logContextStorage.getStore() ?? {};
}

// ---------------------------------------------------------------------
// Run a function with a new context
// ---------------------------------------------------------------------

export function withLogContext<T>(context: LogContext, fn: () => T): T {
  const parent = logContextStorage.getStore() ?? {};
  const merged = { ...parent, ...context };
  return logContextStorage.run(merged, fn);
}

export function withLogContextAsync<T>(context: LogContext, fn: () => Promise<T>): Promise<T> {
  const parent = logContextStorage.getStore() ?? {};
  const merged = { ...parent, ...context };
  return logContextStorage.run(merged, fn);
}

// ---------------------------------------------------------------------
// Update the current context (merges new fields into existing)
// ---------------------------------------------------------------------
//
// Useful for adding financial context mid-request:
//   setLogContext({ depositId: deposit.id });
//   // all subsequent logs include depositId
// ---------------------------------------------------------------------

export function setLogContext(updates: Partial<LogContext>): void {
  const current = logContextStorage.getStore() ?? {};
  // AsyncLocalStorage doesn't support in-place updates, so we re-run
  // with the merged context. This works because we're already inside
  // a run() call (set by the middleware).
  //
  // NOTE: This creates a NEW context object. Existing async operations
  // that captured the OLD context won't see the update. For most use
  // cases (adding financial context before an async DB call), this is
  // fine because the DB call happens after the update.
  Object.assign(current, updates);
}

// ---------------------------------------------------------------------
// Generate IDs
// ---------------------------------------------------------------------

export function generateRequestId(): string {
  return randomUUID();
}

export function generateCorrelationId(): string {
  return randomUUID();
}

// ---------------------------------------------------------------------
// Financial context helpers (convenience setters)
// ---------------------------------------------------------------------

export function setFinancialContext(params: {
  walletTransactionId?: string;
  depositId?: string;
  withdrawalId?: string;
  paymentReference?: string;
  spacepayTransactionId?: string;
  tournamentId?: string;
  joinReferenceId?: string;
}): void {
  setLogContext(params);
}

// ---------------------------------------------------------------------
// Clear financial context (after a financial operation completes)
// ---------------------------------------------------------------------

export function clearFinancialContext(): void {
  const current = logContextStorage.getStore();
  if (current) {
    delete current.walletTransactionId;
    delete current.depositId;
    delete current.withdrawalId;
    delete current.paymentReference;
    delete current.spacepayTransactionId;
    delete current.tournamentId;
    delete current.joinReferenceId;
  }
}
