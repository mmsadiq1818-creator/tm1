// =====================================================================
// TournamentHub Pro — Idempotency helpers
// =====================================================================
//
// Every financial operation MUST have a unique idempotency key. If the
// same key is seen twice, the second request returns the cached result
// instead of re-processing.
//
// How it works:
//   1. Before processing, we INSERT a row into IdempotencyKey with the
//      key + operationType + a 30-day expiry. The unique constraint on
//      `key` guarantees only ONE insert succeeds.
//   2. If the INSERT succeeds → we own the operation, proceed.
//   3. If the INSERT fails with P2002 (unique violation) → the
//      operation was already processed; return the cached result.
//
// This protects against:
//   - Admin double-clicks on approve/reject buttons
//   - Client retries on network timeout
//   - Duplicate webhook deliveries from Space Pay
//   - Replay attacks
// =====================================================================

import { db } from "./db";

// ---------------------------------------------------------------------
// Key generation
// ---------------------------------------------------------------------

/**
 * Build a deterministic idempotency key from operation + identifiers.
 * Same inputs → same key → dedup.
 */
export function buildIdempotencyKey(
  operation: string,
  identifiers: Record<string, string | number>,
): string {
  const parts = [operation];
  for (const k of Object.keys(identifiers).sort()) {
    parts.push(`${k}:${identifiers[k]}`);
  }
  return parts.join("|");
}

/**
 * Build a key for webhook-driven operations (deposit credit).
 * Uses the Space Pay payment ID so duplicate webhook deliveries dedup.
 */
export function webhookIdempotencyKey(
  spacePayPaymentId: string,
  eventType: string,
): string {
  return buildIdempotencyKey("webhook", { paymentId: spacePayPaymentId, eventType });
}

/**
 * Build a key for user-initiated operations (withdrawal request).
 * Includes a client-provided nonce so the same user can make multiple
 * distinct withdrawals, but the same nonce dedups retries.
 */
export function userOpIdempotencyKey(
  operation: string,
  userId: string,
  nonce: string,
): string {
  return buildIdempotencyKey(operation, { userId, nonce });
}

/**
 * Build a key for admin operations (approve/reject).
 * Includes the withdrawal ID so the same admin can't approve twice.
 */
export function adminOpIdempotencyKey(
  operation: string,
  withdrawalId: string,
  adminId: string,
): string {
  return buildIdempotencyKey(operation, { withdrawalId, adminId });
}

// ---------------------------------------------------------------------
// Claim + record
// ---------------------------------------------------------------------

const IDEMPOTENCY_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

/**
 * Attempt to claim an idempotency key.
 * Returns `true` if this is the first time the key is seen (caller
 * should process the operation). Returns `false` if the key was
 * already claimed (caller should return the cached result).
 */
export async function claimIdempotencyKey(
  key: string,
  operationType: string,
  userId?: string,
): Promise<{ claimed: boolean; result?: any }> {
  try {
    await db.idempotencyKey.create({
      data: {
        key,
        operationType,
        userId,
        expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
      },
    });
    return { claimed: true };
  } catch (err: any) {
    // P2002 = unique constraint violation → already claimed
    if (err?.code === "P2002") {
      const existing = await db.idempotencyKey.findUnique({
        where: { key },
        select: { result: true },
      });
      // CRITICAL FIX: If result is null/undefined, the prior attempt failed
      // mid-flight. Delete the key so this attempt can re-claim it.
      if (existing && existing.result === null) {
        await db.idempotencyKey.delete({ where: { key } }).catch(() => {});
        // Re-claim
        try {
          await db.idempotencyKey.create({
            data: {
              key,
              operationType,
              userId,
              expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
            },
          });
          return { claimed: true };
        } catch {
          // Another concurrent retry won the race — return as not claimed
          return { claimed: false, result: undefined };
        }
      }
      return { claimed: false, result: existing?.result };
    }
    throw err;
  }
}

/**
 * Record the result of an idempotent operation so the next caller
 * with the same key gets the same response.
 */
export async function recordIdempotencyResult(
  key: string,
  result: any,
): Promise<void> {
  try {
    await db.idempotencyKey.update({
      where: { key },
      data: { result: result as any },
    });
  } catch (err: any) {
    // P2025 = record not found (key was deleted between claim and record)
    // Log but don't throw — the operation already succeeded
    if (err?.code === "P2025") {
      // Key was cleaned up — not an error, just log
      return;
    }
    throw err;
  }
}

/**
 * CRITICAL FIX: Release an idempotency key on operation failure.
 *
 * When a financial operation fails (transaction rollback, error, etc.),
 * the idempotency key must be released so retries can re-claim it.
 * Without this, a transient failure permanently bricks the operation
 * for 30 days (idempotency key TTL), and the user's money is stuck.
 */
export async function releaseIdempotencyKey(key: string): Promise<void> {
  try {
    await db.idempotencyKey.delete({ where: { key } });
  } catch {
    // Key may already be deleted — ignore
  }
}

// ---------------------------------------------------------------------
// Reference ID generation (for WalletLedger.referenceId)
// ---------------------------------------------------------------------

/**
 * Generate a human-readable global transaction reference.
 * Format: TXN-<timestamp36>-<random6>
 * Example: TXN-LXY2K4-AB12CD
 */
export function generateReferenceId(prefix = "TXN"): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

/**
 * Generate a Space Pay order ID.
 */
export function generateSpacePayOrderId(): string {
  return generateReferenceId("SP");
}
