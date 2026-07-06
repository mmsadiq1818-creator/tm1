// =====================================================================
// TournamentHub Pro — BullMQ job definitions (types + payloads)
// =====================================================================
//
// Strongly-typed job payloads for each background job. The worker
// process imports these to type-check its handlers.
// =====================================================================

import type { WalletNotificationPayload } from "./notification-service";

// ---------------------------------------------------------------------
// 1. Tournament Completion Queue
// ---------------------------------------------------------------------

export interface TournamentCompletionJobData {
  tournamentId: string;
  /** Triggered by: 'scheduled' | 'admin' | 'system' */
  triggeredBy: string;
  /** Timestamp when the tournament ended */
  endedAt: string;
}

export const TOURNAMENT_COMPLETION_JOB = "process-tournament-completion";

// ---------------------------------------------------------------------
// 2. Prize Distribution Queue
// ---------------------------------------------------------------------

export interface PrizeWinner {
  userId: string;
  amountRupees: number;
  rank: number;
}

export interface PrizeDistributionJobData {
  tournamentId: string;
  winners: PrizeWinner[];
  /** Admin who triggered the distribution (null if automated) */
  adminId?: string;
  /** Nonce for idempotency — same nonce = same job = no double-credit */
  nonce: string;
}

export const PRIZE_DISTRIBUTION_JOB = "distribute-prizes";

// ---------------------------------------------------------------------
// 3. Refund Processing Queue
// ---------------------------------------------------------------------

export interface RefundEntry {
  userId: string;
  amountRupees: number;
}

export interface RefundProcessingJobData {
  tournamentId: string;
  refunds: RefundEntry[];
  reason: string;
  /** Admin who triggered the refund (null if automated) */
  adminId?: string;
  /** Nonce for idempotency */
  nonce: string;
}

export const REFUND_PROCESSING_JOB = "process-refunds";

// ---------------------------------------------------------------------
// 4. Notifications Queue
// ---------------------------------------------------------------------

export interface NotificationJobData {
  /** The wallet notification payload (event, title, body, etc.) */
  payload: WalletNotificationPayload;
  /** When the notification was queued (for latency tracking) */
  queuedAt: string;
}

export const NOTIFICATION_JOB = "send-notification";

// ---------------------------------------------------------------------
// 5. Payment Cleanup Queue
// ---------------------------------------------------------------------

export interface PaymentCleanupJobData {
  /** Space Pay order ID to expire */
  spacePayOrderId: string;
  /** Deposit ID in our DB */
  depositId: string;
  /** User ID (for notification) */
  userId: string;
  /** When the payment was created */
  createdAt: string;
}

export const PAYMENT_CLEANUP_JOB = "expire-payment";

// ---------------------------------------------------------------------
// 6. Audit Archive Queue (optional)
// ---------------------------------------------------------------------

export interface AuditArchiveJobData {
  /** Archive logs older than this many days */
  olderThanDays: number;
  /** Batch size for deletion */
  batchSize?: number;
}

export const AUDIT_ARCHIVE_JOB = "archive-old-logs";

// ---------------------------------------------------------------------
// Non-retryable error marker
// ---------------------------------------------------------------------
//
// Throw an instance of this class to signal that a job should NOT be
// retried (e.g. validation error, missing entity). BullMQ will move
// it directly to the failed/DLQ set.
// ---------------------------------------------------------------------

export class NonRetryableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NonRetryableError";
  }
}
