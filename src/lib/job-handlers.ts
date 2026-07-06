// =====================================================================
// TournamentHub Pro — BullMQ job handlers
// =====================================================================
//
// Processors for each background job type. Each handler:
//   - Is idempotent (safe to retry — uses idempotency keys)
//   - Uses PostgreSQL transactions for financial operations
//   - Logs failures + processing time
//   - Throws NonRetryableError for permanent failures (no retry)
//   - Lets transient failures (DB down, etc.) propagate for retry
// =====================================================================

import type { Job } from "bullmq";
import { db } from "./db";
import { serverLogger } from "./logger";
import { creditTournamentPrize, creditTournamentRefund } from "./wallet-service";
import { notifyUser } from "./notification-service";
import {
  invalidateOnTournamentComplete,
  invalidateOnPrizeDistribution,
} from "./cache-invalidation";
import {
  NonRetryableError,
  type TournamentCompletionJobData,
  type PrizeDistributionJobData,
  type RefundProcessingJobData,
  type NotificationJobData,
  type PaymentCleanupJobData,
  type AuditArchiveJobData,
} from "./job-definitions";

// ---------------------------------------------------------------------
// Helper — track processing time
// ---------------------------------------------------------------------

function logJobStart(jobName: string, jobId: string | undefined, data: any) {
  serverLogger.info("bullmq_job_started", { jobName, jobId, data });
}

function logJobComplete(jobName: string, jobId: string | undefined, durationMs: number, result?: any) {
  serverLogger.info("bullmq_job_completed", {
    jobName, jobId, durationMs, result,
  });
}

function logJobFailed(jobName: string, jobId: string | undefined, err: any, attempt: number) {
  serverLogger.error("bullmq_job_failed", {
    jobName, jobId, attempt,
    message: err.message,
    nonRetryable: err instanceof NonRetryableError,
  });
}

// =====================================================================
// 1. Tournament Completion Handler
// =====================================================================

export async function handleTournamentCompletion(
  job: Job<TournamentCompletionJobData>,
): Promise<{ winnersCount: number; tournamentStatus: string }> {
  const { tournamentId, triggeredBy, endedAt } = job.data;
  logJobStart("tournament-completion", job.id, { tournamentId, triggeredBy });

  const start = Date.now();

  try {
    // 1. Validate tournament exists + is in a completable state
    const tournament = await db.tournament.findUnique({
      where: { id: tournamentId },
    });

    if (!tournament) {
      await job.discard();
      throw new NonRetryableError(`Tournament ${tournamentId} not found`);
    }

    if (tournament.status === "COMPLETED") {
      // Already completed — idempotent no-op
      serverLogger.info("tournament_already_completed", { tournamentId });
      return { winnersCount: 0, tournamentStatus: "COMPLETED" };
    }

    if (tournament.status === "CANCELLED") {
      await job.discard();
      throw new NonRetryableError(
        `Tournament ${tournamentId} is CANCELLED — cannot complete. Process refund instead.`,
      );
    }

    // 2. Calculate winners from participants (sorted by kills desc)
    const participants = await db.tournamentParticipant.findMany({
      where: { tournamentId },
      orderBy: { kills: "desc" },
      take: 10, // top 10
    });

    // 3. Mark tournament as COMPLETED
    await db.tournament.update({
      where: { id: tournamentId },
      data: {
        status: "COMPLETED",
        winnerCount: participants.length,
        endTime: new Date(endedAt),
      },
    });

    // 4. If there are winners with prize distribution configured,
    //    enqueue a prize distribution job (handled by another queue)
    const prizeDistribution = tournament.prizeDistribution as Array<{
      rank: number;
      amount: number;
      percentage: number;
    }> | null;

    if (prizeDistribution && participants.length > 0) {
      const winners = prizeDistribution
        .map((tier) => {
          const participant = participants[tier.rank - 1];
          if (!participant) return null;
          return {
            userId: participant.userId,
            amountRupees: tier.amount,
            rank: tier.rank,
          };
        })
        .filter((w): w is { userId: string; amountRupees: number; rank: number } => w !== null);

      if (winners.length > 0) {
        // Enqueue prize distribution job (async — don't block completion)
        const { enqueueJob, buildJobId } = await import("./queue");
        const prizeJobId = await enqueueJob(
          "prize-distribution",
          "distribute-prizes",
          {
            tournamentId,
            winners,
            nonce: `completion-${endedAt}`,
          } satisfies PrizeDistributionJobData,
          buildJobId("prize-distribution", "distribute-prizes", {
            tournamentId,
            nonce: `completion-${endedAt}`,
          }),
        );
        // CRITICAL FIX: Log error if enqueue failed (prize distribution is critical)
        if (!prizeJobId) {
          serverLogger.error("prize_distribution_enqueue_failed", {
            tournamentId,
            winnersCount: winners.length,
          });
        }
      }
    }

    // 5. Invalidate caches (tournament list, leaderboard)
    await invalidateOnTournamentComplete();

    // 6. Notify all participants
    const participantUserIds = participants.map((p) => p.userId);
    for (const userId of participantUserIds) {
      const { enqueueJob } = await import("./queue");
      await enqueueJob(
        "notifications",
        "send-notification",
        {
          payload: {
            userId,
            event: "wallet.tournament.prize",
            title: "Tournament Completed",
            body: `Tournament "${tournament.name}" has ended. Check your final rank!`,
            data: { tournamentId },
          },
          queuedAt: new Date().toISOString(),
        } satisfies NotificationJobData,
      );
    }

    const durationMs = Date.now() - start;
    logJobComplete("tournament-completion", job.id, durationMs, {
      winnersCount: participants.length,
    });

    return {
      winnersCount: participants.length,
      tournamentStatus: "COMPLETED",
    };
  } catch (err: any) {
    logJobFailed("tournament-completion", job.id, err, job.attemptsMade);
    throw err;
  }
}

// =====================================================================
// 2. Prize Distribution Handler
// =====================================================================

export async function handlePrizeDistribution(
  job: Job<PrizeDistributionJobData>,
): Promise<{ distributed: number; failed: number }> {
  const { tournamentId, winners, adminId, nonce } = job.data;
  logJobStart("prize-distribution", job.id, { tournamentId, winnersCount: winners.length });

  const start = Date.now();
  let distributed = 0;
  let failed = 0;

  try {
    // Validate tournament exists
    const tournament = await db.tournament.findUnique({
      where: { id: tournamentId },
    });
    if (!tournament) {
      await job.discard();
      throw new NonRetryableError(`Tournament ${tournamentId} not found`);
    }

    // Process each winner — creditTournamentPrize is idempotent (uses
    // the nonce as part of the idempotency key), so retries are safe.
    for (const winner of winners) {
      const result = await creditTournamentPrize({
        userId: winner.userId,
        tournamentId,
        amountRupees: winner.amountRupees,
        rank: winner.rank,
        clientNonce: nonce,
        ctx: {
          deviceInfo: { source: "bullmq:prize-distribution", adminId },
        },
      });

      if (result.success) {
        distributed++;
      } else {
        failed++;
        serverLogger.warn("prize_distribution_winner_failed", {
          tournamentId,
          userId: winner.userId,
          error: result.error,
        });
      }
    }

    // Invalidate leaderboard cache (rankings changed)
    await invalidateOnPrizeDistribution();

    const durationMs = Date.now() - start;
    logJobComplete("prize-distribution", job.id, durationMs, { distributed, failed });

    return { distributed, failed };
  } catch (err: any) {
    logJobFailed("prize-distribution", job.id, err, job.attemptsMade);
    throw err;
  }
}

// =====================================================================
// 3. Refund Processing Handler
// =====================================================================

export async function handleRefundProcessing(
  job: Job<RefundProcessingJobData>,
): Promise<{ refunded: number; failed: number }> {
  const { tournamentId, refunds, reason, adminId, nonce } = job.data;
  logJobStart("refund-processing", job.id, { tournamentId, refundCount: refunds.length });

  const start = Date.now();
  let refunded = 0;
  let failed = 0;

  try {
    for (const refund of refunds) {
      const result = await creditTournamentRefund({
        userId: refund.userId,
        tournamentId,
        amountRupees: refund.amountRupees,
        reason,
        clientNonce: nonce,
        ctx: {
          deviceInfo: { source: "bullmq:refund-processing", adminId },
        },
      });

      if (result.success) {
        refunded++;
      } else {
        failed++;
        serverLogger.warn("refund_user_failed", {
          tournamentId,
          userId: refund.userId,
          error: result.error,
        });
      }
    }

    const durationMs = Date.now() - start;
    logJobComplete("refund-processing", job.id, durationMs, { refunded, failed });

    return { refunded, failed };
  } catch (err: any) {
    logJobFailed("refund-processing", job.id, err, job.attemptsMade);
    throw err;
  }
}

// =====================================================================
// 4. Notification Handler
// =====================================================================

export async function handleNotification(
  job: Job<NotificationJobData>,
): Promise<{ delivered: boolean }> {
  const { payload, queuedAt } = job.data;
  logJobStart("notification", job.id, { event: payload.event, userId: payload.userId });

  const start = Date.now();

  try {
    // notifyUser handles Socket.IO + push + DB persistence (all best-effort)
    await notifyUser(payload);

    const durationMs = Date.now() - start;
    const queueLatency = Date.now() - new Date(queuedAt).getTime();

    logJobComplete("notification", job.id, durationMs, {
      queueLatencyMs: queueLatency,
    });

    return { delivered: true };
  } catch (err: any) {
    // Notifications are best-effort — don't retry permanent failures
    // (e.g. invalid user ID). Only retry transient failures (Redis down).
    if (err.message.includes("not found") || err.message.includes("invalid")) {
      await job.discard();
      throw new NonRetryableError(err.message);
    }
    logJobFailed("notification", job.id, err, job.attemptsMade);
    throw err;
  }
}

// =====================================================================
// 5. Payment Cleanup Handler
// =====================================================================

export async function handlePaymentCleanup(
  job: Job<PaymentCleanupJobData>,
): Promise<{ expired: boolean }> {
  const { spacePayOrderId, depositId, userId } = job.data;
  logJobStart("payment-cleanup", job.id, { spacePayOrderId, depositId });

  const start = Date.now();

  try {
    // 1. Find the deposit
    const deposit = await db.deposit.findUnique({
      where: { spacePayOrderId },
    });

    if (!deposit) {
      await job.discard();
      throw new NonRetryableError(`Deposit with order ${spacePayOrderId} not found`);
    }

    // 2. Never modify successful payments
    if (deposit.status === "COMPLETED") {
      serverLogger.info("payment_cleanup_skip_completed", { depositId });
      return { expired: false };
    }

    // 3. If already expired/failed, no-op (idempotent)
    if (deposit.status === "EXPIRED" || deposit.status === "FAILED") {
      return { expired: true };
    }

    // 4. Mark as EXPIRED
    await db.deposit.update({
      where: { id: depositId },
      data: {
        status: "EXPIRED",
        completedAt: new Date(),
      },
    });

    // 5. Notify the user (async via notification queue)
    const { enqueueJob } = await import("./queue");
    await enqueueJob(
      "notifications",
      "send-notification",
      {
        payload: {
          userId,
          event: "wallet.admin.adjustment",
          title: "Payment Expired",
          body: `Your payment of ₹${Number(deposit.amount) / 100} expired. Please try again.`,
          data: { depositId, orderId: spacePayOrderId },
        },
        queuedAt: new Date().toISOString(),
      } satisfies NotificationJobData,
    );

    const durationMs = Date.now() - start;
    logJobComplete("payment-cleanup", job.id, durationMs, { expired: true });

    return { expired: true };
  } catch (err: any) {
    logJobFailed("payment-cleanup", job.id, err, job.attemptsMade);
    throw err;
  }
}

// =====================================================================
// 6. Audit Archive Handler (optional)
// =====================================================================

export async function handleAuditArchive(
  job: Job<AuditArchiveJobData>,
): Promise<{ archived: number }> {
  const { olderThanDays, batchSize = 1000 } = job.data;
  logJobStart("audit-archive", job.id, { olderThanDays, batchSize });

  const start = Date.now();
  let totalArchived = 0;

  try {
    const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);

    // Note: the financial_audit_logs table has triggers that block
    // DELETE. For archiving, we'd typically:
    //   1. Copy old rows to an archive table (audit_logs_archive)
    //   2. Then disable the trigger + delete + re-enable
    //
    // For now, this is a stub that counts how many rows would be archived.
    // A future migration can add the archive table + trigger toggle.

    const count = await db.financialAuditLog.count({
      where: { createdAt: { lt: cutoff } },
    });

    totalArchived = count;
    serverLogger.info("audit_archive_count", {
      olderThanDays,
      cutoff: cutoff.toISOString(),
      count,
    });

    const durationMs = Date.now() - start;
    logJobComplete("audit-archive", job.id, durationMs, { archived: count });

    return { archived: count };
  } catch (err: any) {
    logJobFailed("audit-archive", job.id, err, job.attemptsMade);
    throw err;
  }
}
