// =====================================================================
// TournamentHub Pro — Queue enqueue helpers
// =====================================================================
//
// High-level functions that API routes call to enqueue background jobs.
// Each helper:
//   - Builds a deterministic jobId for idempotency (BullMQ dedupes)
//   - Calls enqueueJob() from queue.ts
//   - Returns the job ID (or null if the queue is unavailable)
//
// Usage from API routes:
//   import { enqueuePrizeDistribution } from "@/lib/queue-helpers";
//   await enqueuePrizeDistribution({
//     tournamentId: "t1",
//     winners: [...],
//     adminId: "admin-123",
//     nonce: "client-uuid",
//   });
// =====================================================================

import { enqueueJob, buildJobId, QUEUE_NAMES } from "./queue";
import type {
  TournamentCompletionJobData,
  PrizeDistributionJobData,
  RefundProcessingJobData,
  NotificationJobData,
  PaymentCleanupJobData,
  AuditArchiveJobData,
} from "./job-definitions";
import type { WalletNotificationPayload } from "./notification-service";

// ---------------------------------------------------------------------
// 1. Tournament Completion
// ---------------------------------------------------------------------

export async function enqueueTournamentCompletion(params: {
  tournamentId: string;
  triggeredBy: "scheduled" | "admin" | "system";
}): Promise<string | null> {
  const jobId = buildJobId(
    QUEUE_NAMES.TOURNAMENT_COMPLETION,
    "process-tournament-completion",
    { tournamentId: params.tournamentId, endedAt: new Date().toISOString().slice(0, 10) },
  );

  return enqueueJob(
    QUEUE_NAMES.TOURNAMENT_COMPLETION,
    "process-tournament-completion",
    {
      tournamentId: params.tournamentId,
      triggeredBy: params.triggeredBy,
      endedAt: new Date().toISOString(),
    } satisfies TournamentCompletionJobData,
    jobId,
  );
}

// ---------------------------------------------------------------------
// 2. Prize Distribution
// ---------------------------------------------------------------------

export async function enqueuePrizeDistribution(params: {
  tournamentId: string;
  winners: Array<{ userId: string; amountRupees: number; rank: number }>;
  adminId?: string;
  nonce: string;
}): Promise<string | null> {
  const jobId = buildJobId(
    QUEUE_NAMES.PRIZE_DISTRIBUTION,
    "distribute-prizes",
    { tournamentId: params.tournamentId, nonce: params.nonce },
  );

  return enqueueJob(
    QUEUE_NAMES.PRIZE_DISTRIBUTION,
    "distribute-prizes",
    {
      tournamentId: params.tournamentId,
      winners: params.winners,
      adminId: params.adminId,
      nonce: params.nonce,
    } satisfies PrizeDistributionJobData,
    jobId,
  );
}

// ---------------------------------------------------------------------
// 3. Refund Processing
// ---------------------------------------------------------------------

export async function enqueueRefundProcessing(params: {
  tournamentId: string;
  refunds: Array<{ userId: string; amountRupees: number }>;
  reason: string;
  adminId?: string;
  nonce: string;
}): Promise<string | null> {
  const jobId = buildJobId(
    QUEUE_NAMES.REFUND_PROCESSING,
    "process-refunds",
    { tournamentId: params.tournamentId, nonce: params.nonce },
  );

  return enqueueJob(
    QUEUE_NAMES.REFUND_PROCESSING,
    "process-refunds",
    {
      tournamentId: params.tournamentId,
      refunds: params.refunds,
      reason: params.reason,
      adminId: params.adminId,
      nonce: params.nonce,
    } satisfies RefundProcessingJobData,
    jobId,
  );
}

// ---------------------------------------------------------------------
// 4. Notification
// ---------------------------------------------------------------------

export async function enqueueNotification(
  payload: WalletNotificationPayload,
): Promise<string | null> {
  // Notifications don't use a deterministic jobId — we want every
  // notification to be delivered (even if duplicated, notifyUser is
  // idempotent via the wallet service's idempotency keys).
  return enqueueJob(
    QUEUE_NAMES.NOTIFICATIONS,
    "send-notification",
    {
      payload,
      queuedAt: new Date().toISOString(),
    } satisfies NotificationJobData,
  );
}

// ---------------------------------------------------------------------
// 5. Payment Cleanup
// ---------------------------------------------------------------------

export async function enqueuePaymentCleanup(params: {
  spacePayOrderId: string;
  depositId: string;
  userId: string;
}): Promise<string | null> {
  const jobId = buildJobId(
    QUEUE_NAMES.PAYMENT_CLEANUP,
    "expire-payment",
    { orderId: params.spacePayOrderId },
  );

  return enqueueJob(
    QUEUE_NAMES.PAYMENT_CLEANUP,
    "expire-payment",
    {
      spacePayOrderId: params.spacePayOrderId,
      depositId: params.depositId,
      userId: params.userId,
      createdAt: new Date().toISOString(),
    } satisfies PaymentCleanupJobData,
    jobId,
  );
}

// ---------------------------------------------------------------------
// 6. Audit Archive (optional — scheduled job)
// ---------------------------------------------------------------------

export async function enqueueAuditArchive(params: {
  olderThanDays: number;
  batchSize?: number;
}): Promise<string | null> {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const jobId = buildJobId(
    QUEUE_NAMES.AUDIT_ARCHIVE,
    "archive-old-logs",
    { olderThanDays: params.olderThanDays, date: today },
  );

  return enqueueJob(
    QUEUE_NAMES.AUDIT_ARCHIVE,
    "archive-old-logs",
    {
      olderThanDays: params.olderThanDays,
      batchSize: params.batchSize ?? 1000,
    } satisfies AuditArchiveJobData,
    jobId,
  );
}
