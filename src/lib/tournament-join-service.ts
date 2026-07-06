// =====================================================================
// TournamentHub Pro — Tournament Join Service (production-grade)
// =====================================================================
//
// Handles tournament join operations with strong transactional consistency
// and concurrency protection.
//
// Guarantees (per spec):
//   - No slot overbooking (row-level lock on tournament)
//   - No duplicate joins (DB unique constraint + app validation)
//   - No duplicate wallet deductions (idempotency keys)
//   - No race conditions (SERIALIZABLE isolation + FOR UPDATE)
//   - No negative balances (DB CHECK + app validation)
//   - Consistent tournament capacity (atomic slot increment)
//   - Immutable wallet ledger (append-only, DB triggers)
//   - Complete audit trail (immutable FinancialAuditLog)
//
// PostgreSQL is the single source of truth.
// =====================================================================

import { db, runSerializableTx, rupeesToPaisa, paisaToRupees, type TxClient } from "./db";
import { serverLogger } from "./logger";
import {
  claimIdempotencyKey,
  recordIdempotencyResult,
  releaseIdempotencyKey,
  userOpIdempotencyKey,
  generateReferenceId,
} from "./idempotency";
import {
  publishTournamentJoined,
  publishTournamentSlotUpdated,
  publishTournamentFull,
  publishWalletUpdated,
  publishNotification,
} from "./socket-publish";
import type { Tournament, WalletV2, WalletLedger, FinancialAuditLog } from "@prisma/client";
import type { TournamentError } from "./tournament-errors";
import { TournamentErrors } from "./tournament-errors";

// ---------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------

export interface JoinTournamentParams {
  userId: string;
  tournamentId: string;
  entryFeeRupees: number; // client-provided, verified against tournament
  clientNonce: string; // for idempotency (dedups retries/double-clicks)
  ctx?: {
    ipAddress?: string | null;
    userAgent?: string | null;
    deviceInfo?: Record<string, unknown>;
  };
}

export interface JoinTournamentResult {
  success: boolean;
  error?: TournamentError;
  // On success:
  participantId?: string;
  ledgerEntryId?: string;
  slotsFilled?: number;
  slotsTotal?: number;
  isFull?: boolean;
  newWallet?: {
    availableCoins: number;
    heldCoins: number;
  };
  idempotent?: boolean; // true if this was a duplicate request
}

// ---------------------------------------------------------------------
// Lock helpers (SELECT ... FOR UPDATE)
// ---------------------------------------------------------------------

async function lockTournament(
  tx: TxClient,
  tournamentId: string,
): Promise<Tournament | null> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "tournaments" WHERE "id" = ${tournamentId} FOR UPDATE
  `;
  if (rows.length === 0) return null;
  return tx.tournament.findUnique({ where: { id: tournamentId } });
}

async function lockWallet(
  tx: TxClient,
  userId: string,
): Promise<WalletV2 | null> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "wallets_v2" WHERE "userId" = ${userId} FOR UPDATE
  `;
  if (rows.length === 0) return null;
  return tx.walletV2.findUnique({ where: { userId } });
}

// ---------------------------------------------------------------------
// Pre-validation (outside transaction — fail fast before locking)
// ---------------------------------------------------------------------
//
// Checks that don't require locks are done BEFORE starting the transaction.
// This reduces lock contention and improves throughput under high load.
// ---------------------------------------------------------------------

async function preValidate(params: JoinTournamentParams): Promise<TournamentError | null> {
  const { userId, tournamentId, entryFeeRupees } = params;

  // 1. User exists
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, isBanned: true },
  });
  if (!user) return TournamentErrors.USER_NOT_FOUND();
  if (user.isBanned) {
    return TournamentErrors.INVALID_TOURNAMENT({ reason: "user_banned" });
  }

  // 2. Tournament exists
  const tournament = await db.tournament.findUnique({
    where: { id: tournamentId },
  });
  if (!tournament) return TournamentErrors.TOURNAMENT_NOT_FOUND();

  // 3. Tournament is active (registration_open)
  if (tournament.status === "CANCELLED") {
    return TournamentErrors.TOURNAMENT_CANCELLED();
  }
  if (tournament.status === "LIVE" || tournament.status === "COMPLETED") {
    return TournamentErrors.TOURNAMENT_STARTED({
      currentStatus: tournament.status,
    });
  }
  if (tournament.status !== "REGISTRATION_OPEN") {
    return TournamentErrors.TOURNAMENT_NOT_ACTIVE({
      currentStatus: tournament.status,
    });
  }

  // 4. Entry fee matches (client can't manipulate the fee)
  const expectedFeePaisa = tournament.entryFee;
  const providedFeePaisa = rupeesToPaisa(entryFeeRupees);
  if (providedFeePaisa !== expectedFeePaisa) {
    return TournamentErrors.INVALID_ENTRY_FEE({
      expected: paisaToRupees(expectedFeePaisa),
      provided: entryFeeRupees,
    });
  }

  // 5. Tournament not full (pre-check — re-validated under lock)
  if (tournament.currentParticipants >= tournament.maxParticipants) {
    return TournamentErrors.TOURNAMENT_FULL({
      current: tournament.currentParticipants,
      max: tournament.maxParticipants,
    });
  }

  // 6. User not already joined (pre-check — re-validated via unique constraint)
  const existing = await db.tournamentParticipant.findUnique({
    where: { tournamentId_userId: { tournamentId, userId } },
  });
  if (existing) {
    return TournamentErrors.ALREADY_JOINED({
      tournamentId,
      userId,
    });
  }

  // 7. Wallet exists + has sufficient balance (pre-check — re-validated under lock)
  const wallet = await db.walletV2.findUnique({
    where: { userId },
  });
  if (!wallet) return TournamentErrors.WALLET_NOT_FOUND();
  if (wallet.isFrozen) {
    return TournamentErrors.INVALID_TOURNAMENT({ reason: "wallet_frozen" });
  }
  if (wallet.availableCoins < expectedFeePaisa) {
    return TournamentErrors.INSUFFICIENT_BALANCE({
      available: paisaToRupees(wallet.availableCoins),
      required: entryFeeRupees,
    });
  }

  return null; // all pre-checks passed
}

// ---------------------------------------------------------------------
// Core join function
// ---------------------------------------------------------------------

export async function joinTournament(
  params: JoinTournamentParams,
): Promise<JoinTournamentResult> {
  const { userId, tournamentId, entryFeeRupees, clientNonce, ctx } = params;
  const entryFee = rupeesToPaisa(entryFeeRupees);

  serverLogger.info("tournament_join_started", {
    userId, tournamentId, entryFee: entryFeeRupees,
  });

  // ---- 1. Pre-validation (fail fast, no locks) ----
  const preCheckError = await preValidate(params);
  if (preCheckError) {
    serverLogger.info("tournament_join_pre_check_failed", {
      userId, tournamentId, errorCode: preCheckError.code,
    });
    return { success: false, error: preCheckError };
  }

  // ---- 2. Idempotency check ----
  // Same user + tournament + nonce = same operation (dedup retries/double-clicks)
  const idemKey = userOpIdempotencyKey(
    "tournament.join",
    userId,
    `${tournamentId}:${clientNonce}`,
  );
  const claim = await claimIdempotencyKey(idemKey, "tournament.join", userId);
  if (!claim.claimed) {
    serverLogger.info("tournament_join_dedup", { userId, tournamentId, idemKey });
    // Return the cached result from the first successful join
    const cached = claim.result as JoinTournamentResult | undefined;
    if (cached) {
      return { ...cached, idempotent: true };
    }
    // If no cached result (race condition — first request still in flight),
    // return a generic "already in progress" response
    return {
      success: false,
      error: TournamentErrors.CONCURRENT_JOIN_CONFLICT({
        reason: "join_already_in_progress",
      }),
      idempotent: true,
    };
  }

  // ---- 3. Execute the join inside a SERIALIZABLE transaction ----
  try {
    const result = await runSerializableTx(
      async (tx) => {
        // ---- 3a. Lock the tournament row (FOR UPDATE) ----
        // This prevents other transactions from modifying the tournament
        // (especially currentParticipants) while we're joining.
        const tournament = await lockTournament(tx, tournamentId);
        if (!tournament) {
          throw new JoinFailedError(TournamentErrors.TOURNAMENT_NOT_FOUND());
        }

        // ---- 3b. Re-validate tournament status (under lock) ----
        // The status may have changed between pre-check and now
        if (tournament.status === "CANCELLED") {
          throw new JoinFailedError(TournamentErrors.TOURNAMENT_CANCELLED());
        }
        if (tournament.status === "LIVE" || tournament.status === "COMPLETED") {
          throw new JoinFailedError(TournamentErrors.TOURNAMENT_STARTED({
            currentStatus: tournament.status,
          }));
        }
        if (tournament.status !== "REGISTRATION_OPEN") {
          throw new JoinFailedError(TournamentErrors.TOURNAMENT_NOT_ACTIVE({
            currentStatus: tournament.status,
          }));
        }

        // ---- 3c. Re-validate tournament capacity (under lock) ----
        // This is the CRITICAL check that prevents overbooking.
        // With the row lock, only one transaction can be here at a time,
        // so currentParticipants is guaranteed accurate.
        if (tournament.currentParticipants >= tournament.maxParticipants) {
          throw new JoinFailedError(TournamentErrors.TOURNAMENT_FULL({
            current: tournament.currentParticipants,
            max: tournament.maxParticipants,
          }));
        }

        // ---- 3d. Re-validate entry fee (under lock) ----
        if (entryFee !== tournament.entryFee) {
          throw new JoinFailedError(TournamentErrors.INVALID_ENTRY_FEE({
            expected: paisaToRupees(tournament.entryFee),
            provided: entryFeeRupees,
          }));
        }

        // ---- 3e. Lock the wallet row (FOR UPDATE) ----
        // This prevents concurrent wallet modifications (other joins,
        // withdrawals, deposits) while we're deducting.
        const wallet = await lockWallet(tx, userId);
        if (!wallet) {
          throw new JoinFailedError(TournamentErrors.WALLET_NOT_FOUND());
        }
        if (wallet.isFrozen) {
          throw new JoinFailedError(TournamentErrors.INVALID_TOURNAMENT({
            reason: "wallet_frozen",
          }));
        }

        // ---- 3f. Re-validate wallet balance (under lock) ----
        // The balance may have changed between pre-check and now
        // (e.g. user joined another tournament concurrently)
        if (wallet.availableCoins < entryFee) {
          throw new JoinFailedError(TournamentErrors.INSUFFICIENT_BALANCE({
            available: paisaToRupees(wallet.availableCoins),
            required: entryFeeRupees,
          }));
        }

        // ---- 3g. Deduct entry fee from available coins ----
        // Held coins are NEVER used for tournament entry (per spec).
        const availableBefore = wallet.availableCoins;
        const heldBefore = wallet.heldCoins;
        const availableAfter = availableBefore - entryFee;
        const heldAfter = heldBefore; // unchanged

        // DB CHECK constraint ensures availableCoins >= 0
        // If this would go negative, the UPDATE will fail (extra safety)
        const updatedWallet = await tx.walletV2.update({
          where: { userId },
          data: {
            availableCoins: availableAfter,
            totalSpent: { increment: entryFee },
            version: { increment: 1 },
          },
        });

        // ---- 3h. Create tournament participant record ----
        // The unique constraint on (tournamentId, userId) is the final
        // safety net against duplicate joins. If two transactions somehow
        // get past the pre-check, only one INSERT succeeds; the other
        // gets a P2002 unique violation.
        let participant;
        try {
          participant = await tx.tournamentParticipant.create({
            data: {
              tournamentId,
              userId,
              // Track how much was debited from each wallet type
              // (for refund support — entry fee comes from available only)
              bonusUsed: 0n,
              mainUsed: entryFee,
              winningUsed: 0n,
            },
          });
        } catch (err: any) {
          if (err?.code === "P2002") {
            throw new JoinFailedError(TournamentErrors.ALREADY_JOINED({
              tournamentId, userId,
            }));
          }
          throw err;
        }

        // ---- 3i. Increment occupied slots (atomic) ----
        // Under the tournament row lock, this is atomic — no lost updates.
        const newSlotsFilled = tournament.currentParticipants + 1;
        const isNowFull = newSlotsFilled >= tournament.maxParticipants;

        const updatedTournament = await tx.tournament.update({
          where: { id: tournamentId },
          data: {
            currentParticipants: newSlotsFilled,
            // If this was the last slot, close registration
            status: isNowFull ? "REGISTRATION_CLOSED" : tournament.status,
          },
        });

        // ---- 3j. Create immutable wallet ledger entry ----
        const ledger = await tx.walletLedger.create({
          data: {
            referenceId: generateReferenceId("JOIN"),
            userId,
            tournamentId,
            transactionType: "DEBIT",
            transactionSource: "TOURNAMENT_ENTRY",
            amount: -entryFee, // negative = debit
            availableBefore,
            availableAfter,
            heldBefore,
            heldAfter,
            description: `Tournament entry fee for "${tournament.name}"`,
            idempotencyKey: `${idemKey}|ledger`,
          },
        });

        // ---- 3k. Create immutable audit log ----
        await tx.financialAuditLog.create({
          data: {
            userId,
            tournamentId,
            transactionId: ledger.id,
            action: "tournament.join",
            availableBefore,
            availableAfter,
            heldBefore,
            heldAfter,
            ipAddress: ctx?.ipAddress ?? null,
            deviceInfo: (ctx?.deviceInfo ?? {}) as any,
            reason: `Joined tournament "${tournament.name}" (entry fee ₹${entryFeeRupees})`,
            metadata: {
              userAgent: ctx?.userAgent,
              participantId: participant.id,
              slotsFilled: newSlotsFilled,
              slotsTotal: tournament.maxParticipants,
            } as any,
            idempotencyKey: `${idemKey}|audit`,
          },
        });

        // ---- 3l. Verify wallet consistency ----
        if (updatedWallet.availableCoins < 0n) {
          throw new Error("Consistency violation: availableCoins < 0 after deduction");
        }
        if (updatedWallet.availableCoins !== availableAfter) {
          throw new Error("Consistency violation: wallet balance mismatch");
        }

        return {
          participantId: participant.id,
          ledgerEntryId: ledger.id,
          slotsFilled: newSlotsFilled,
          slotsTotal: tournament.maxParticipants,
          isFull: isNowFull,
          tournamentName: tournament.name,
          newWallet: {
            availableCoins: paisaToRupees(updatedWallet.availableCoins),
            heldCoins: paisaToRupees(updatedWallet.heldCoins),
          },
        };
      },
      {
        maxAttempts: 3, // retry on serialization failures (concurrent joins)
        timeoutMs: 10000,
      },
    );

    // ---- 4. Record idempotency result ----
    const joinResult: JoinTournamentResult = {
      success: true,
      participantId: result.participantId,
      ledgerEntryId: result.ledgerEntryId,
      slotsFilled: result.slotsFilled,
      slotsTotal: result.slotsTotal,
      isFull: result.isFull,
      newWallet: result.newWallet,
    };
    await recordIdempotencyResult(idemKey, joinResult);

    // ---- 5. Post-commit side effects (best-effort, async) ----
    // These run AFTER the transaction commits — they never affect the
    // financial outcome. Failures are logged but don't roll back.

    // 5a. Notify the user (Socket.IO — wallet update)
    if (result.newWallet) {
      void publishWalletUpdated(userId, result.newWallet).catch(() => {});
    }

    // 5b. Broadcast to tournament room (all viewers see slot update)
    void publishTournamentSlotUpdated(tournamentId, {
      currentParticipants: result.slotsFilled!,
      maxParticipants: result.slotsTotal!,
      tournamentName: result.tournamentName,
    }).catch(() => {});

    void publishTournamentJoined(tournamentId, {
      userId,
      currentParticipants: result.slotsFilled!,
      maxParticipants: result.slotsTotal!,
      tournamentName: result.tournamentName,
    }).catch(() => {});

    // 5c. If tournament is now full, broadcast the "full" event
    if (result.isFull) {
      void publishTournamentFull(tournamentId, result.tournamentName).catch(() => {});
    }

    // 5d. Send a personal notification to the user
    void publishNotification(userId, {
      type: "tournament",
      title: "Tournament Joined",
      body: `You've successfully joined "${result.tournamentName}". Be online 10 minutes before start.`,
      actionLabel: "View Tournament",
      actionView: "tournament-detail",
      data: {
        tournamentId,
        slotsFilled: result.slotsFilled,
        slotsTotal: result.slotsTotal,
      },
    }).catch(() => {});

    serverLogger.info("tournament_join_completed", {
      userId, tournamentId,
      participantId: result.participantId,
      slotsFilled: result.slotsFilled,
      slotsTotal: result.slotsTotal,
      isFull: result.isFull,
    });

    return joinResult;
  } catch (err: any) {
    // ---- Error handling ----

    // If it's a JoinFailedError, extract the standardized error
    if (err instanceof JoinFailedError) {
      serverLogger.info("tournament_join_failed", {
        userId, tournamentId,
        errorCode: err.error.code,
        message: err.error.message,
      });
      return { success: false, error: err.error };
    }

    // Serialization failure (P2034 / SQLSTATE 40001 / 40P01) —
    // the retry logic in runSerializableTx already tried 3 times.
    // If we get here, all retries failed.
    const code = err?.code ?? err?.cause?.code;
    if (code === "P2034" || code === "40001" || code === "40P01") {
      serverLogger.warn("tournament_join_serialization_exhausted", {
        userId, tournamentId,
      });
      return {
        success: false,
        error: TournamentErrors.CONCURRENT_JOIN_CONFLICT({
          reason: "serialization_failed_after_retries",
        }),
      };
    }

    // Any other error — mask as INTERNAL_ERROR (never expose internals)
    // CRITICAL FIX: Release the idempotency key so retries can re-claim
    await releaseIdempotencyKey(idemKey).catch(() => {});
    serverLogger.error("tournament_join_internal_error", {
      userId, tournamentId,
      message: err.message,
      stack: err.stack,
    });
    return {
      success: false,
      error: TournamentErrors.INTERNAL_ERROR(),
    };
  }
}

// ---------------------------------------------------------------------
// Helper: JoinFailedError (carries a TournamentError)
// ---------------------------------------------------------------------

class JoinFailedError extends Error {
  constructor(public error: TournamentError) {
    super(error.message);
    this.name = "JoinFailedError";
  }
}
