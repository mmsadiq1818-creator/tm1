// =====================================================================
// TournamentHub Pro — Wallet Service (production-grade, v2)
// =====================================================================
//
// All financial operations live here. Each one:
//   - Runs inside a SERIALIZABLE PostgreSQL transaction
//   - Acquires a row-level lock on the wallet (SELECT ... FOR UPDATE)
//   - Records an immutable WalletLedger entry
//   - Records an immutable FinancialAuditLog entry
//   - Sends a user-scoped notification (Socket.IO + push)
//   - Is idempotent (safe to retry)
//   - Verifies wallet consistency after the operation
//
// Money is stored in PAISA (1 INR = 100 paisa) as BigInt. Convert
// at the API boundary with rupeesToPaisa / paisaToRupees from db.ts.
// =====================================================================

import { db, runSerializableTx, rupeesToPaisa, paisaToRupees, type TxClient } from "./db";
import {
  claimIdempotencyKey,
  recordIdempotencyResult,
  releaseIdempotencyKey,
  userOpIdempotencyKey,
  adminOpIdempotencyKey,
  webhookIdempotencyKey,
  generateReferenceId,
  generateSpacePayOrderId,
} from "./idempotency";
import { notifyUser } from "./notification-service";
import { serverLogger } from "./logger";
import { createOrder as createSpacePayOrder } from "./spacepay-client";
import type {
  WalletV2,
  WalletLedger,
  Deposit,
  Withdrawal,
  FinancialAuditLog,
  LedgerTransactionSource,
  LedgerTransactionType,
} from "@prisma/client";

// ---------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------

export interface WalletSnapshot {
  userId: string;
  availableCoins: number; // rupees
  heldCoins: number; // rupees
  totalDeposited: number;
  totalWithdrawn: number;
  totalWon: number;
  totalSpent: number;
  isFrozen: boolean;
}

export interface OperationContext {
  ipAddress?: string | null;
  userAgent?: string | null;
  deviceInfo?: Record<string, unknown>;
  reason?: string;
}

export interface WithdrawalRequestResult {
  success: boolean;
  error?: string;
  withdrawalId?: string;
  newWallet?: WalletSnapshot;
}

export interface DepositResult {
  success: boolean;
  error?: string;
  depositId?: string;
  ledgerEntryId?: string;
  newWallet?: WalletSnapshot;
}

export interface AdminAdjustResult {
  success: boolean;
  error?: string;
  ledgerEntryId?: string;
  newWallet?: WalletSnapshot;
}

// ---------------------------------------------------------------------
// Wallet helpers
// ---------------------------------------------------------------------

/**
 * Lock a wallet row for the duration of the transaction.
 * SELECT ... FOR UPDATE prevents concurrent writers from modifying
 * the same wallet simultaneously.
 */
async function lockWalletV2(tx: TxClient, userId: string): Promise<WalletV2 | null> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "wallets_v2" WHERE "userId" = ${userId} FOR UPDATE
  `;
  if (rows.length === 0) return null;
  return tx.walletV2.findUnique({ where: { userId } });
}

/**
 * Convert the DB WalletV2 row to the API-facing snapshot (rupees).
 */
function toSnapshot(w: WalletV2): WalletSnapshot {
  return {
    userId: w.userId,
    availableCoins: paisaToRupees(w.availableCoins),
    heldCoins: paisaToRupees(w.heldCoins),
    totalDeposited: paisaToRupees(w.totalDeposited),
    totalWithdrawn: paisaToRupees(w.totalWithdrawn),
    totalWon: paisaToRupees(w.totalWon),
    totalSpent: paisaToRupees(w.totalSpent),
    isFrozen: w.isFrozen,
  };
}

/**
 * Verify wallet consistency after an operation.
 * Invariants:
 *   1. availableCoins >= 0 (also enforced by DB CHECK)
 *   2. heldCoins >= 0 (also enforced by DB CHECK)
 *   3. The ledger entry's availableAfter/heldAfter match the wallet's
 *      current balances.
 *
 * If verification fails, the transaction is aborted (caller will roll
 * back via the SERIALIZABLE txn wrapper).
 */
function verifyConsistency(wallet: WalletV2, ledger: WalletLedger): void {
  if (wallet.availableCoins < 0n) {
    throw new Error(`Wallet consistency violation: availableCoins < 0 for user ${wallet.userId}`);
  }
  if (wallet.heldCoins < 0n) {
    throw new Error(`Wallet consistency violation: heldCoins < 0 for user ${wallet.userId}`);
  }
  if (wallet.availableCoins !== ledger.availableAfter) {
    throw new Error(
      `Wallet consistency violation: availableCoins (${wallet.availableCoins}) != ledger.availableAfter (${ledger.availableAfter})`,
    );
  }
  if (wallet.heldCoins !== ledger.heldAfter) {
    throw new Error(
      `Wallet consistency violation: heldCoins (${wallet.heldCoins}) != ledger.heldAfter (${ledger.heldAfter})`,
    );
  }
}

/**
 * Append a ledger entry. Append-only — the DB trigger will reject
 * any UPDATE or DELETE attempt.
 */
async function appendLedger(
  tx: TxClient,
  params: {
    userId: string;
    depositId?: string;
    tournamentId?: string;
    matchId?: string;
    transactionType: LedgerTransactionType;
    transactionSource: LedgerTransactionSource;
    amount: bigint; // paisa, signed
    availableBefore: bigint;
    availableAfter: bigint;
    heldBefore: bigint;
    heldAfter: bigint;
    description: string;
    idempotencyKey: string;
  },
): Promise<WalletLedger> {
  return tx.walletLedger.create({
    data: {
      referenceId: generateReferenceId(),
      userId: params.userId,
      depositId: params.depositId,
      tournamentId: params.tournamentId,
      matchId: params.matchId,
      transactionType: params.transactionType,
      transactionSource: params.transactionSource,
      amount: params.amount,
      availableBefore: params.availableBefore,
      availableAfter: params.availableAfter,
      heldBefore: params.heldBefore,
      heldAfter: params.heldAfter,
      description: params.description,
      idempotencyKey: params.idempotencyKey,
    },
  });
}

/**
 * Append an audit log entry. Append-only.
 */
async function appendAuditLog(
  tx: TxClient,
  params: {
    userId: string;
    adminId?: string;
    transactionId?: string;
    depositId?: string;
    withdrawalId?: string;
    tournamentId?: string;
    action: string;
    availableBefore: bigint;
    availableAfter: bigint;
    heldBefore: bigint;
    heldAfter: bigint;
    ctx?: OperationContext;
    idempotencyKey: string;
  },
): Promise<FinancialAuditLog> {
  return tx.financialAuditLog.create({
    data: {
      userId: params.userId,
      adminId: params.adminId,
      transactionId: params.transactionId,
      depositId: params.depositId,
      withdrawalId: params.withdrawalId,
      tournamentId: params.tournamentId,
      action: params.action,
      availableBefore: params.availableBefore,
      availableAfter: params.availableAfter,
      heldBefore: params.heldBefore,
      heldAfter: params.heldAfter,
      ipAddress: params.ctx?.ipAddress ?? null,
      deviceInfo: (params.ctx?.deviceInfo ?? {}) as any,
      reason: params.ctx?.reason ?? null,
      metadata: { userAgent: params.ctx?.userAgent } as any,
      idempotencyKey: params.idempotencyKey,
    },
  });
}

// ---------------------------------------------------------------------
// 1. CREATE / GET WALLET
// ---------------------------------------------------------------------

/**
 * Ensure a WalletV2 row exists for the user. Creates one if missing.
 * Idempotent — safe to call multiple times.
 */
export async function ensureWallet(userId: string): Promise<WalletV2> {
  // Try to find first
  const existing = await db.walletV2.findUnique({ where: { userId } });
  if (existing) return existing;

  // Create — may race with another caller; the unique constraint on
  // userId will dedup, so we catch P2002 and refetch.
  try {
    return await db.walletV2.create({
      data: { userId },
    });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return (await db.walletV2.findUnique({ where: { userId } }))!;
    }
    throw err;
  }
}

export async function getWallet(userId: string): Promise<WalletSnapshot | null> {
  const w = await db.walletV2.findUnique({ where: { userId } });
  return w ? toSnapshot(w) : null;
}

// =====================================================================
// 2. WITHDRAWAL REQUEST
// =====================================================================
//
// User submits a withdrawal request.
//
// Step 1: Validate user exists, wallet exists, sufficient available
//         coins, amount satisfies platform rules.
// Step 2: Execute inside ONE PostgreSQL transaction:
//         - Move coins: available → held
//         - Create Withdrawal record (status = PENDING)
//         - Append WalletLedger entry (source = WITHDRAWAL_HOLD)
//         - Append FinancialAuditLog entry
//         - Verify wallet consistency
// =====================================================================

export async function requestWithdrawal(params: {
  userId: string;
  amountRupees: number;
  upiId: string;
  accountName: string;
  clientNonce: string; // unique per user request (prevents double-submit)
  ctx?: OperationContext;
}): Promise<WithdrawalRequestResult> {
  const { userId, amountRupees, upiId, accountName, clientNonce, ctx } = params;
  const amount = rupeesToPaisa(amountRupees);

  // ---- Step 1: pre-validation (outside txn) ----
  if (amount <= 0n) return { success: false, error: "Amount must be positive" };
  if (!upiId || !upiId.includes("@")) return { success: false, error: "Invalid UPI ID" };
  if (!accountName?.trim()) return { success: false, error: "Account name required" };

  // Platform rules (configurable via env)
  const minWithdrawalPaisa = rupeesToPaisa(Number(process.env.MIN_WITHDRAWAL_RUPEES ?? 100));
  const maxWithdrawalDailyPaisa = rupeesToPaisa(Number(process.env.MAX_WITHDRAWAL_DAILY_RUPEES ?? 10000));
  if (amount < minWithdrawalPaisa) {
    return { success: false, error: `Minimum withdrawal is ₹${paisaToRupees(minWithdrawalPaisa)}` };
  }

  // CRITICAL FIX: Daily limit check moved INSIDE the transaction (after wallet lock)
  // to prevent concurrent requests from bypassing the limit.
  // (Previously checked outside the txn — two concurrent requests both passed.)

  // ---- Idempotency check ----
  const idemKey = userOpIdempotencyKey("withdrawal.request", userId, clientNonce);
  const claim = await claimIdempotencyKey(idemKey, "withdrawal.request", userId);
  if (!claim.claimed) {
    serverLogger.info("withdrawal_request_dedup", { userId, idemKey });
    return claim.result ?? { success: false, error: "Duplicate request" };
  }

  // ---- Step 2: execute inside a serializable txn ----
  try {
    const result = await runSerializableTx(async (tx) => {
      const wallet = await lockWalletV2(tx, userId);
      if (!wallet) throw new Error("Wallet not found");
      if (wallet.isFrozen) throw new Error("Wallet is frozen");
      if (wallet.availableCoins < amount) {
        throw new Error(
          `Insufficient available coins (have ₹${paisaToRupees(wallet.availableCoins)}, need ₹${paisaToRupees(amount)})`,
        );
      }

      // CRITICAL FIX: Daily withdrawal limit check — INSIDE the transaction
      // (after wallet lock) so concurrent requests can't bypass it.
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const todayWithdrawals = await tx.withdrawal.aggregate({
        where: {
          userId,
          createdAt: { gte: dayAgo },
          status: { in: ["PENDING", "APPROVED"] },
        },
        _sum: { amount: true },
      });
      const todayTotal = todayWithdrawals._sum.amount ?? 0n;
      if (todayTotal + amount > maxWithdrawalDailyPaisa) {
        throw new Error(`Daily withdrawal limit is ₹${paisaToRupees(maxWithdrawalDailyPaisa)}`);
      }

      const availableBefore = wallet.availableCoins;
      const heldBefore = wallet.heldCoins;
      const availableAfter = availableBefore - amount;
      const heldAfter = heldBefore + amount;

      // Move coins: available → held
      const updatedWallet = await tx.walletV2.update({
        where: { userId },
        data: {
          availableCoins: availableAfter,
          heldCoins: heldAfter,
          version: { increment: 1 },
        },
      });

      // Create withdrawal record (status = PENDING)
      const withdrawal = await tx.withdrawal.create({
        data: {
          userId,
          amount,
          status: "PENDING",
          upiId,
          accountName,
          idempotencyKey: idemKey,
        },
      });

      // Append ledger entry
      const ledger = await appendLedger(tx, {
        userId,
        transactionType: "DEBIT",
        transactionSource: "WITHDRAWAL_HOLD",
        amount: -amount, // negative = debit from available
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        description: `Withdrawal request to ${upiId} (held)`,
        idempotencyKey: `${idemKey}|ledger`,
      });

      // Link withdrawal to the hold ledger entry
      await tx.withdrawal.update({
        where: { id: withdrawal.id },
        data: { holdLedgerEntryId: ledger.id },
      });

      // Append audit log
      await appendAuditLog(tx, {
        userId,
        withdrawalId: withdrawal.id,
        transactionId: ledger.id,
        action: "withdrawal.request",
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        ctx,
        idempotencyKey: `${idemKey}|audit`,
      });

      // Verify consistency
      verifyConsistency(updatedWallet, ledger);

      return { withdrawalId: withdrawal.id, wallet: toSnapshot(updatedWallet) };
    });

    // Record idempotency result
    await recordIdempotencyResult(idemKey, result);

    // Notify user (best-effort, after commit)
    void notifyUser({
      userId,
      event: "wallet.admin.adjustment", // we'll add a withdrawal.requested event later
      title: "Withdrawal Requested",
      body: `Your withdrawal of ₹${amountRupees} is pending admin review.`,
      data: { withdrawalId: result.withdrawalId },
      wallet: result.wallet,
    }).catch(() => {});

    serverLogger.info("withdrawal_requested", {
      userId,
      withdrawalId: result.withdrawalId,
      amount: amountRupees,
    });

    return { success: true, ...result };
  } catch (err: any) {
    serverLogger.error("withdrawal_request_failed", {
      userId,
      message: err.message,
      idemKey,
    });
    await releaseIdempotencyKey(idemKey).catch(() => {});

    return { success: false, error: err.message };
  }
}

// =====================================================================
// 3. WITHDRAWAL APPROVE (admin)
// =====================================================================

export async function approveWithdrawal(params: {
  withdrawalId: string;
  adminId: string;
  adminNote?: string;
  ctx?: OperationContext;
}): Promise<WithdrawalRequestResult> {
  const { withdrawalId, adminId, adminNote, ctx } = params;

  // Idempotency — same admin can't approve twice
  const idemKey = adminOpIdempotencyKey("withdrawal.approve", withdrawalId, adminId);
  const claim = await claimIdempotencyKey(idemKey, "withdrawal.approve", adminId);
  if (!claim.claimed) {
    serverLogger.info("withdrawal_approve_dedup", { withdrawalId, adminId, idemKey });
    return claim.result ?? { success: false, error: "Duplicate approve" };
  }

  try {
    const result = await runSerializableTx(async (tx) => {
      // Lock the withdrawal row
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "withdrawals_v2" WHERE "id" = ${withdrawalId} FOR UPDATE
      `;
      if (rows.length === 0) throw new Error("Withdrawal not found");
      const withdrawal = await tx.withdrawal.findUnique({ where: { id: withdrawalId } });
      if (!withdrawal) throw new Error("Withdrawal not found");
      if (withdrawal.status !== "PENDING") {
        throw new Error(`Cannot approve withdrawal in status ${withdrawal.status}`);
      }

      // Lock the wallet
      const wallet = await lockWalletV2(tx, withdrawal.userId);
      if (!wallet) throw new Error("Wallet not found");

      const availableBefore = wallet.availableCoins;
      const heldBefore = wallet.heldCoins;
      const heldAfter = heldBefore - withdrawal.amount;
      // Available doesn't change — coins were already moved to held during request
      const availableAfter = availableBefore;

      if (heldAfter < 0n) throw new Error("Held coins would go negative");

      // Permanently deduct held coins
      const updatedWallet = await tx.walletV2.update({
        where: { userId: withdrawal.userId },
        data: {
          heldCoins: heldAfter,
          totalWithdrawn: { increment: withdrawal.amount },
          version: { increment: 1 },
        },
      });

      // Update withdrawal status
      await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: {
          status: "APPROVED",
          reviewedBy: adminId,
          reviewedAt: new Date(),
          adminNote,
        },
      });

      // Append ledger entry
      const ledger = await appendLedger(tx, {
        userId: withdrawal.userId,
        transactionType: "DEBIT",
        transactionSource: "WITHDRAWAL_APPROVED",
        amount: -withdrawal.amount,
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        description: `Withdrawal approved to ${withdrawal.upiId}`,
        idempotencyKey: `${idemKey}|ledger`,
      });

      // Link resolve ledger entry
      await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: { resolveLedgerEntryId: ledger.id },
      });

      // Append audit log
      await appendAuditLog(tx, {
        userId: withdrawal.userId,
        adminId,
        withdrawalId: withdrawal.id,
        transactionId: ledger.id,
        action: "withdrawal.approve",
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        ctx: { ...ctx, reason: adminNote },
        idempotencyKey: `${idemKey}|audit`,
      });

      // Verify consistency
      verifyConsistency(updatedWallet, ledger);

      return { withdrawalId, wallet: toSnapshot(updatedWallet) };
    });

    await recordIdempotencyResult(idemKey, result);

    // Notify user
    void notifyUser({
      userId: (await db.withdrawal.findUnique({ where: { id: withdrawalId } }))!.userId,
      event: "wallet.withdrawal.approved",
      title: "Withdrawal Approved",
      body: `Your withdrawal of ₹${paisaToRupees((await db.withdrawal.findUnique({ where: { id: withdrawalId } }))!.amount)} has been approved. Funds are being transferred to your UPI ID.`,
      data: { withdrawalId },
      wallet: result.wallet,
    }).catch(() => {});

    serverLogger.info("withdrawal_approved", { withdrawalId, adminId });
    return { success: true, ...result };
  } catch (err: any) {
    serverLogger.error("withdrawal_approve_failed", {
      withdrawalId,
      adminId,
      message: err.message,
    });
    await releaseIdempotencyKey(idemKey).catch(() => {});

    return { success: false, error: err.message };
  }
}

// =====================================================================
// 4. WITHDRAWAL REJECT (admin)
// =====================================================================

export async function rejectWithdrawal(params: {
  withdrawalId: string;
  adminId: string;
  rejectionReason: string;
  ctx?: OperationContext;
}): Promise<WithdrawalRequestResult> {
  const { withdrawalId, adminId, rejectionReason, ctx } = params;

  const idemKey = adminOpIdempotencyKey("withdrawal.reject", withdrawalId, adminId);
  const claim = await claimIdempotencyKey(idemKey, "withdrawal.reject", adminId);
  if (!claim.claimed) {
    serverLogger.info("withdrawal_reject_dedup", { withdrawalId, adminId, idemKey });
    return claim.result ?? { success: false, error: "Duplicate reject" };
  }

  try {
    const result = await runSerializableTx(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "withdrawals_v2" WHERE "id" = ${withdrawalId} FOR UPDATE
      `;
      if (rows.length === 0) throw new Error("Withdrawal not found");
      const withdrawal = await tx.withdrawal.findUnique({ where: { id: withdrawalId } });
      if (!withdrawal) throw new Error("Withdrawal not found");
      if (withdrawal.status !== "PENDING") {
        throw new Error(`Cannot reject withdrawal in status ${withdrawal.status}`);
      }

      const wallet = await lockWalletV2(tx, withdrawal.userId);
      if (!wallet) throw new Error("Wallet not found");

      const availableBefore = wallet.availableCoins;
      const heldBefore = wallet.heldCoins;
      const heldAfter = heldBefore - withdrawal.amount;
      const availableAfter = availableBefore + withdrawal.amount;

      // Return held coins → available
      const updatedWallet = await tx.walletV2.update({
        where: { userId: withdrawal.userId },
        data: {
          availableCoins: availableAfter,
          heldCoins: heldAfter,
          version: { increment: 1 },
        },
      });

      await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: {
          status: "REJECTED",
          reviewedBy: adminId,
          reviewedAt: new Date(),
          rejectionReason,
        },
      });

      const ledger = await appendLedger(tx, {
        userId: withdrawal.userId,
        transactionType: "CREDIT",
        transactionSource: "WITHDRAWAL_REJECTED",
        amount: withdrawal.amount, // positive = credit back to available
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        description: `Withdrawal rejected: ${rejectionReason}`,
        idempotencyKey: `${idemKey}|ledger`,
      });

      await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: { resolveLedgerEntryId: ledger.id },
      });

      await appendAuditLog(tx, {
        userId: withdrawal.userId,
        adminId,
        withdrawalId: withdrawal.id,
        transactionId: ledger.id,
        action: "withdrawal.reject",
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        ctx: { ...ctx, reason: rejectionReason },
        idempotencyKey: `${idemKey}|audit`,
      });

      verifyConsistency(updatedWallet, ledger);

      return { withdrawalId, wallet: toSnapshot(updatedWallet) };
    });

    await recordIdempotencyResult(idemKey, result);

    // Notify user
    const w = await db.withdrawal.findUnique({ where: { id: withdrawalId } });
    if (w) {
      void notifyUser({
        userId: w.userId,
        event: "wallet.withdrawal.rejected",
        title: "Withdrawal Rejected",
        body: `Your withdrawal of ₹${paisaToRupees(w.amount)} was rejected. Reason: ${rejectionReason}. Funds returned to your available balance.`,
        data: { withdrawalId },
        wallet: result.wallet,
      }).catch(() => {});
    }

    serverLogger.info("withdrawal_rejected", { withdrawalId, adminId });
    return { success: true, ...result };
  } catch (err: any) {
    serverLogger.error("withdrawal_reject_failed", {
      withdrawalId,
      adminId,
      message: err.message,
    });
    await releaseIdempotencyKey(idemKey).catch(() => {});

    return { success: false, error: err.message };
  }
}

// =====================================================================
// 5. WITHDRAWAL CANCEL (user-initiated)
// =====================================================================

export async function cancelWithdrawal(params: {
  withdrawalId: string;
  userId: string;
  ctx?: OperationContext;
}): Promise<WithdrawalRequestResult> {
  const { withdrawalId, userId, ctx } = params;

  const idemKey = userOpIdempotencyKey("withdrawal.cancel", userId, withdrawalId);
  const claim = await claimIdempotencyKey(idemKey, "withdrawal.cancel", userId);
  if (!claim.claimed) {
    return claim.result ?? { success: false, error: "Duplicate cancel" };
  }

  try {
    const result = await runSerializableTx(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "withdrawals_v2" WHERE "id" = ${withdrawalId} FOR UPDATE
      `;
      if (rows.length === 0) throw new Error("Withdrawal not found");
      const withdrawal = await tx.withdrawal.findUnique({ where: { id: withdrawalId } });
      if (!withdrawal) throw new Error("Withdrawal not found");
      if (withdrawal.userId !== userId) throw new Error("Not your withdrawal");
      if (withdrawal.status !== "PENDING") {
        throw new Error(`Cannot cancel withdrawal in status ${withdrawal.status}`);
      }

      const wallet = await lockWalletV2(tx, userId);
      if (!wallet) throw new Error("Wallet not found");

      const availableBefore = wallet.availableCoins;
      const heldBefore = wallet.heldCoins;
      const heldAfter = heldBefore - withdrawal.amount;
      const availableAfter = availableBefore + withdrawal.amount;

      const updatedWallet = await tx.walletV2.update({
        where: { userId },
        data: {
          availableCoins: availableAfter,
          heldCoins: heldAfter,
          version: { increment: 1 },
        },
      });

      await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: { status: "CANCELLED" },
      });

      const ledger = await appendLedger(tx, {
        userId,
        transactionType: "CREDIT",
        transactionSource: "WITHDRAWAL_CANCELLED",
        amount: withdrawal.amount,
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        description: "Withdrawal cancelled by user",
        idempotencyKey: `${idemKey}|ledger`,
      });

      await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: { resolveLedgerEntryId: ledger.id },
      });

      await appendAuditLog(tx, {
        userId,
        withdrawalId: withdrawal.id,
        transactionId: ledger.id,
        action: "withdrawal.cancel",
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        ctx,
        idempotencyKey: `${idemKey}|audit`,
      });

      verifyConsistency(updatedWallet, ledger);

      return { withdrawalId, wallet: toSnapshot(updatedWallet) };
    });

    await recordIdempotencyResult(idemKey, result);
    serverLogger.info("withdrawal_cancelled", { withdrawalId, userId });
    return { success: true, ...result };
  } catch (err: any) {
    serverLogger.error("withdrawal_cancel_failed", {
      withdrawalId,
      userId,
      message: err.message,
    });
    await releaseIdempotencyKey(idemKey).catch(() => {});

    return { success: false, error: err.message };
  }
}

// =====================================================================
// 6. DEPOSIT — create pending deposit + QR (called by /api/wallet/deposit)
// =====================================================================

export async function createDepositRequest(params: {
  userId: string;
  amountRupees: number;
  clientNonce: string;
  ctx?: OperationContext;
}): Promise<
  | { success: true; depositId: string; spacePayOrderId: string; qrCodeData: string }
  | { success: false; error: string }
> {
  const { userId, amountRupees, clientNonce } = params;
  const amount = rupeesToPaisa(amountRupees);

  if (amount <= 0n) return { success: false, error: "Amount must be positive" };
  const minDeposit = rupeesToPaisa(Number(process.env.MIN_DEPOSIT_RUPEES ?? 50));
  const maxDeposit = rupeesToPaisa(Number(process.env.MAX_DEPOSIT_RUPEES ?? 100000));
  if (amount < minDeposit) return { success: false, error: `Minimum deposit is ₹${paisaToRupees(minDeposit)}` };
  if (amount > maxDeposit) return { success: false, error: `Maximum deposit is ₹${paisaToRupees(maxDeposit)}` };

  const idemKey = userOpIdempotencyKey("deposit.create", userId, clientNonce);
  const claim = await claimIdempotencyKey(idemKey, "deposit.create", userId);
  if (!claim.claimed) {
    return claim.result ?? { success: false, error: "Duplicate request" };
  }

  try {
    const spacePayOrderId = generateSpacePayOrderId();

    // Call Space Pay API to generate the QR code
    // (falls back to mock QR when SPACEPAY_API_KEY is not set)
    const spacePayResult = await createSpacePayOrder({
      orderId: spacePayOrderId,
      amountPaisa: amount,
      userId,
      description: `Wallet deposit — ₹${amountRupees}`,
    });

    if (!spacePayResult.success) {
      // Failed to create Space Pay order — record the deposit as FAILED
      // so we have an audit trail, then return the error.
      await db.deposit.create({
        data: {
          userId,
          amount,
          status: "FAILED",
          spacePayOrderId,
          idempotencyKey: idemKey,
          note: `Space Pay order creation failed: ${spacePayResult.error}`,
        },
      });
      return { success: false, error: spacePayResult.error ?? "Space Pay order creation failed" };
    }

    // Create the pending deposit record (with the real QR from Space Pay)
    const deposit = await db.deposit.create({
      data: {
        userId,
        amount,
        status: "PENDING",
        spacePayOrderId,
        spacePayPaymentId: spacePayResult.paymentId,
        idempotencyKey: idemKey,
        qrCodeData: spacePayResult.qrCodeData ?? `spacepay://pay?order=${spacePayOrderId}`,
      },
    });
    const result = {
      depositId: deposit.id,
      spacePayOrderId,
      qrCodeData: deposit.qrCodeData!,
    };
    await recordIdempotencyResult(idemKey, { success: true, ...result });

    serverLogger.info("deposit_created", { userId, depositId: deposit.id, amount: amountRupees });
    return { success: true, ...result };
  } catch (err: any) {
    serverLogger.error("deposit_create_failed", { userId, message: err.message });
    await releaseIdempotencyKey(idemKey).catch(() => {});

    return { success: false, error: err.message };
  }
}

// =====================================================================
// 7. DEPOSIT — credit wallet after webhook verification
// =====================================================================
//
// Called by the Space Pay webhook handler AFTER verifying the webhook
// signature. This is the ONLY path that credits coins.
//
// Idempotency: the Space Pay payment ID is the dedup key. If the same
// payment webhook is delivered twice, the second call is a no-op.
// =====================================================================

export async function creditDeposit(params: {
  spacePayPaymentId: string;
  spacePayOrderId: string;
  webhookSignature: string;
  ctx?: OperationContext;
}): Promise<DepositResult> {
  const { spacePayPaymentId, spacePayOrderId, webhookSignature, ctx } = params;

  // Idempotency — key on payment ID + event type
  const idemKey = webhookIdempotencyKey(spacePayPaymentId, "deposit.credit");
  const claim = await claimIdempotencyKey(idemKey, "deposit.credit");
  if (!claim.claimed) {
    serverLogger.info("deposit_credit_dedup", { spacePayPaymentId, idemKey });
    return claim.result ?? { success: false, error: "Duplicate webhook" };
  }

  try {
    const result = await runSerializableTx(async (tx) => {
      // Find the deposit by order ID
      const deposit = await tx.deposit.findUnique({
        where: { spacePayOrderId },
      });
      if (!deposit) throw new Error("Deposit not found for order ID");
      if (deposit.status === "COMPLETED") {
        // Already credited (race with another webhook) — return success
        throw new Error("ALREADY_COMPLETED");
      }
      if (deposit.status === "EXPIRED" || deposit.status === "FAILED") {
        throw new Error(`Cannot credit deposit in status ${deposit.status}`);
      }

      // Lock the wallet
      const wallet = await lockWalletV2(tx, deposit.userId);
      if (!wallet) throw new Error("Wallet not found");

      const availableBefore = wallet.availableCoins;
      const heldBefore = wallet.heldCoins;
      const availableAfter = availableBefore + deposit.amount;
      const heldAfter = heldBefore;

      // Credit available coins
      const updatedWallet = await tx.walletV2.update({
        where: { userId: deposit.userId },
        data: {
          availableCoins: availableAfter,
          totalDeposited: { increment: deposit.amount },
          version: { increment: 1 },
        },
      });

      // Update deposit status
      const updatedDeposit = await tx.deposit.update({
        where: { id: deposit.id },
        data: {
          status: "COMPLETED",
          spacePayPaymentId,
          webhookVerifiedAt: new Date(),
          webhookSignature,
          completedAt: new Date(),
        },
      });

      // Append ledger entry
      const ledger = await appendLedger(tx, {
        userId: deposit.userId,
        depositId: deposit.id,
        transactionType: "CREDIT",
        transactionSource: "DEPOSIT",
        amount: deposit.amount,
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        description: `Deposit via Space Pay (order ${spacePayOrderId})`,
        idempotencyKey: `${idemKey}|ledger`,
      });

      // Link deposit to ledger entry
      await tx.deposit.update({
        where: { id: deposit.id },
        data: { ledgerEntryId: ledger.id },
      });

      // Append audit log
      await appendAuditLog(tx, {
        userId: deposit.userId,
        depositId: deposit.id,
        transactionId: ledger.id,
        action: "deposit.credit",
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        ctx,
        idempotencyKey: `${idemKey}|audit`,
      });

      verifyConsistency(updatedWallet, ledger);

      return {
        depositId: updatedDeposit.id,
        ledgerEntryId: ledger.id,
        wallet: toSnapshot(updatedWallet),
      };
    });

    await recordIdempotencyResult(idemKey, { success: true, ...result });

    // Notify user
    void notifyUser({
      userId: (await db.deposit.findUnique({ where: { id: result.depositId } }))!.userId,
      event: "wallet.deposit.success",
      title: "Deposit Successful",
      body: `₹${paisaToRupees((await db.deposit.findUnique({ where: { id: result.depositId } }))!.amount)} has been credited to your wallet.`,
      data: { depositId: result.depositId },
      wallet: result.wallet,
    }).catch(() => {});

    serverLogger.info("deposit_credited", {
      depositId: result.depositId,
      spacePayPaymentId,
    });
    return { success: true, ...result };
  } catch (err: any) {
    if (err.message === "ALREADY_COMPLETED") {
      // Return success for already-credited deposits (idempotent)
      const deposit = await db.deposit.findUnique({ where: { spacePayOrderId } });
      return {
        success: true,
        depositId: deposit?.id,
        error: "Already completed (idempotent)",
      };
    }
    serverLogger.error("deposit_credit_failed", {
      spacePayOrderId,
      message: err.message,
    });
    await releaseIdempotencyKey(idemKey).catch(() => {});

    return { success: false, error: err.message };
  }
}

// =====================================================================
// 8. TOURNAMENT JOIN (debit available)
// =====================================================================

export async function debitTournamentEntry(params: {
  userId: string;
  tournamentId: string;
  amountRupees: number;
  clientNonce: string;
  ctx?: OperationContext;
}): Promise<AdminAdjustResult> {
  const { userId, tournamentId, amountRupees, clientNonce, ctx } = params;
  const amount = rupeesToPaisa(amountRupees);

  if (amount <= 0n) return { success: false, error: "Amount must be positive" };

  const idemKey = userOpIdempotencyKey("tournament.join", userId, `${tournamentId}:${clientNonce}`);
  const claim = await claimIdempotencyKey(idemKey, "tournament.join", userId);
  if (!claim.claimed) {
    return claim.result ?? { success: false, error: "Duplicate request" };
  }

  try {
    const result = await runSerializableTx(async (tx) => {
      const wallet = await lockWalletV2(tx, userId);
      if (!wallet) throw new Error("Wallet not found");
      if (wallet.isFrozen) throw new Error("Wallet is frozen");
      if (wallet.availableCoins < amount) {
        throw new Error("Insufficient available coins");
      }

      const availableBefore = wallet.availableCoins;
      const heldBefore = wallet.heldCoins;
      const availableAfter = availableBefore - amount;
      const heldAfter = heldBefore;

      const updatedWallet = await tx.walletV2.update({
        where: { userId },
        data: {
          availableCoins: availableAfter,
          totalSpent: { increment: amount },
          version: { increment: 1 },
        },
      });

      const ledger = await appendLedger(tx, {
        userId,
        tournamentId,
        transactionType: "DEBIT",
        transactionSource: "TOURNAMENT_ENTRY",
        amount: -amount,
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        description: `Tournament entry fee (tournament ${tournamentId})`,
        idempotencyKey: `${idemKey}|ledger`,
      });

      await appendAuditLog(tx, {
        userId,
        tournamentId,
        transactionId: ledger.id,
        action: "tournament.join",
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        ctx,
        idempotencyKey: `${idemKey}|audit`,
      });

      verifyConsistency(updatedWallet, ledger);

      return { ledgerEntryId: ledger.id, wallet: toSnapshot(updatedWallet) };
    });

    await recordIdempotencyResult(idemKey, { success: true, ...result });
    serverLogger.info("tournament_entry_debited", { userId, tournamentId, amount: amountRupees });
    return { success: true, ...result };
  } catch (err: any) {
    serverLogger.error("tournament_entry_failed", {
      userId,
      tournamentId,
      message: err.message,
    });
    await releaseIdempotencyKey(idemKey).catch(() => {});

    return { success: false, error: err.message };
  }
}

// =====================================================================
// 9. TOURNAMENT PRIZE (credit available)
// =====================================================================

export async function creditTournamentPrize(params: {
  userId: string;
  tournamentId: string;
  amountRupees: number;
  rank: number;
  clientNonce: string;
  ctx?: OperationContext;
}): Promise<AdminAdjustResult> {
  const { userId, tournamentId, amountRupees, rank, clientNonce, ctx } = params;
  const amount = rupeesToPaisa(amountRupees);

  if (amount <= 0n) return { success: false, error: "Amount must be positive" };

  const idemKey = userOpIdempotencyKey("tournament.prize", userId, `${tournamentId}:${clientNonce}`);
  const claim = await claimIdempotencyKey(idemKey, "tournament.prize", userId);
  if (!claim.claimed) {
    return claim.result ?? { success: false, error: "Duplicate request" };
  }

  try {
    const result = await runSerializableTx(async (tx) => {
      const wallet = await lockWalletV2(tx, userId);
      if (!wallet) throw new Error("Wallet not found");

      const availableBefore = wallet.availableCoins;
      const heldBefore = wallet.heldCoins;
      const availableAfter = availableBefore + amount;
      const heldAfter = heldBefore;

      const updatedWallet = await tx.walletV2.update({
        where: { userId },
        data: {
          availableCoins: availableAfter,
          totalWon: { increment: amount },
          version: { increment: 1 },
        },
      });

      const ledger = await appendLedger(tx, {
        userId,
        tournamentId,
        transactionType: "CREDIT",
        transactionSource: "TOURNAMENT_PRIZE",
        amount,
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        description: `Tournament prize for rank #${rank} (tournament ${tournamentId})`,
        idempotencyKey: `${idemKey}|ledger`,
      });

      await appendAuditLog(tx, {
        userId,
        tournamentId,
        transactionId: ledger.id,
        action: "tournament.prize",
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        ctx,
        idempotencyKey: `${idemKey}|audit`,
      });

      verifyConsistency(updatedWallet, ledger);

      return { ledgerEntryId: ledger.id, wallet: toSnapshot(updatedWallet) };
    });

    await recordIdempotencyResult(idemKey, { success: true, ...result });

    // Notify user
    void notifyUser({
      userId,
      event: "wallet.tournament.prize",
      title: "Tournament Prize Credited",
      body: `You won ₹${amountRupees} for rank #${rank}! Credited to your wallet.`,
      data: { tournamentId, rank },
      wallet: result.wallet,
    }).catch(() => {});

    serverLogger.info("tournament_prize_credited", { userId, tournamentId, amount: amountRupees });
    return { success: true, ...result };
  } catch (err: any) {
    serverLogger.error("tournament_prize_failed", {
      userId,
      tournamentId,
      message: err.message,
    });
    await releaseIdempotencyKey(idemKey).catch(() => {});

    return { success: false, error: err.message };
  }
}

// =====================================================================
// 10. ADMIN ADJUSTMENT (credit or debit)
// =====================================================================

export async function adminAdjustWallet(params: {
  userId: string;
  adminId: string;
  amountRupees: number; // positive = credit, negative = debit
  direction: "credit" | "debit";
  reason: string;
  clientNonce: string;
  ctx?: OperationContext;
}): Promise<AdminAdjustResult> {
  const { userId, adminId, direction, reason, clientNonce, ctx } = params;
  const amount = rupeesToPaisa(Math.abs(params.amountRupees));

  if (amount <= 0n) return { success: false, error: "Amount must be positive" };
  if (!reason?.trim()) return { success: false, error: "Reason required" };

  const idemKey = adminOpIdempotencyKey("admin.adjust", userId, `${adminId}:${clientNonce}`);
  const claim = await claimIdempotencyKey(idemKey, "admin.adjust", adminId);
  if (!claim.claimed) {
    return claim.result ?? { success: false, error: "Duplicate request" };
  }

  try {
    const result = await runSerializableTx(async (tx) => {
      const wallet = await lockWalletV2(tx, userId);
      if (!wallet) throw new Error("Wallet not found");

      const availableBefore = wallet.availableCoins;
      const heldBefore = wallet.heldCoins;

      let availableAfter: bigint;
      let signedAmount: bigint;
      if (direction === "credit") {
        availableAfter = availableBefore + amount;
        signedAmount = amount;
      } else {
        if (availableBefore < amount) throw new Error("Insufficient available coins");
        availableAfter = availableBefore - amount;
        signedAmount = -amount;
      }
      const heldAfter = heldBefore;

      const updatedWallet = await tx.walletV2.update({
        where: { userId },
        data: {
          availableCoins: availableAfter,
          version: { increment: 1 },
        },
      });

      const ledger = await appendLedger(tx, {
        userId,
        transactionType: direction === "credit" ? "CREDIT" : "DEBIT",
        transactionSource: "ADMIN_ADJUSTMENT",
        amount: signedAmount,
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        description: `Admin ${direction} by ${adminId}: ${reason}`,
        idempotencyKey: `${idemKey}|ledger`,
      });

      await appendAuditLog(tx, {
        userId,
        adminId,
        transactionId: ledger.id,
        action: `admin.adjust.${direction}`,
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        ctx: { ...ctx, reason },
        idempotencyKey: `${idemKey}|audit`,
      });

      verifyConsistency(updatedWallet, ledger);

      return { ledgerEntryId: ledger.id, wallet: toSnapshot(updatedWallet) };
    });

    await recordIdempotencyResult(idemKey, { success: true, ...result });

    // Notify user
    void notifyUser({
      userId,
      event: "wallet.admin.adjustment",
      title: direction === "credit" ? "Wallet Credited" : "Wallet Debited",
      body: `Admin ${direction}ed ₹${paisaToRupees(amount)}. Reason: ${reason}`,
      data: { adminId, direction },
      wallet: result.wallet,
    }).catch(() => {});

    serverLogger.info("admin_adjustment", { userId, adminId, direction, amount: params.amountRupees });
    return { success: true, ...result };
  } catch (err: any) {
    serverLogger.error("admin_adjustment_failed", {
      userId,
      adminId,
      message: err.message,
    });
    await releaseIdempotencyKey(idemKey).catch(() => {});

    return { success: false, error: err.message };
  }
}

// =====================================================================
// 11. LEDGER QUERIES (paginated, cursor-based)
// =====================================================================

export async function getWalletLedger(
  userId: string,
  cursor?: string,
  limit = 20,
) {
  const items = await db.walletLedger.findMany({
    where: {
      userId,
      ...(cursor ? { id: { lt: cursor } } : {}),
    },
    orderBy: { id: "desc" },
    take: limit + 1,
  });
  const hasMore = items.length > limit;
  const sliced = hasMore ? items.slice(0, limit) : items;
  return {
    items: sliced.map((l) => ({
      ...l,
      amountRupees: paisaToRupees(l.amount),
      availableBeforeRupees: paisaToRupees(l.availableBefore),
      availableAfterRupees: paisaToRupees(l.availableAfter),
      heldBeforeRupees: paisaToRupees(l.heldBefore),
      heldAfterRupees: paisaToRupees(l.heldAfter),
    })),
    nextCursor: sliced.length > 0 ? sliced[sliced.length - 1].id : null,
    hasMore,
  };
}

export async function getWithdrawals(
  userId: string,
  cursor?: string,
  limit = 20,
) {
  const items = await db.withdrawal.findMany({
    where: {
      userId,
      ...(cursor ? { id: { lt: cursor } } : {}),
    },
    orderBy: { id: "desc" },
    take: limit + 1,
  });
  const hasMore = items.length > limit;
  const sliced = hasMore ? items.slice(0, limit) : items;
  return {
    items: sliced.map((w) => ({
      ...w,
      amountRupees: paisaToRupees(w.amount),
    })),
    nextCursor: sliced.length > 0 ? sliced[sliced.length - 1].id : null,
    hasMore,
  };
}

// =====================================================================
// 12. TOURNAMENT REFUND (admin credits back entry fee)
// =====================================================================
//
// Called when a tournament is cancelled or a participant is ejected.
// Credits the entry fee back to the user's available balance.
//
// Idempotent: same tournament + user + nonce = no double-refund.
// =====================================================================

export async function creditTournamentRefund(params: {
  userId: string;
  tournamentId: string;
  amountRupees: number;
  reason: string;
  clientNonce: string;
  ctx?: OperationContext;
}): Promise<AdminAdjustResult> {
  const { userId, tournamentId, amountRupees, reason, clientNonce, ctx } = params;
  const amount = rupeesToPaisa(amountRupees);

  if (amount <= 0n) return { success: false, error: "Amount must be positive" };
  if (!reason?.trim()) return { success: false, error: "Reason required" };

  const idemKey = userOpIdempotencyKey("tournament.refund", userId, `${tournamentId}:${clientNonce}`);
  const claim = await claimIdempotencyKey(idemKey, "tournament.refund", userId);
  if (!claim.claimed) {
    return claim.result ?? { success: false, error: "Duplicate request" };
  }

  try {
    const result = await runSerializableTx(async (tx) => {
      const wallet = await lockWalletV2(tx, userId);
      if (!wallet) throw new Error("Wallet not found");

      const availableBefore = wallet.availableCoins;
      const heldBefore = wallet.heldCoins;
      const availableAfter = availableBefore + amount;
      const heldAfter = heldBefore;

      // Credit available + decrement totalSpent (refund reverses the entry fee)
      const updatedWallet = await tx.walletV2.update({
        where: { userId },
        data: {
          availableCoins: availableAfter,
          totalSpent: { decrement: amount },
          version: { increment: 1 },
        },
      });

      const ledger = await appendLedger(tx, {
        userId,
        tournamentId,
        transactionType: "CREDIT",
        transactionSource: "TOURNAMENT_REFUND",
        amount,
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        description: `Tournament refund: ${reason} (tournament ${tournamentId})`,
        idempotencyKey: `${idemKey}|ledger`,
      });

      await appendAuditLog(tx, {
        userId,
        tournamentId,
        transactionId: ledger.id,
        action: "tournament.refund",
        availableBefore,
        availableAfter,
        heldBefore,
        heldAfter,
        ctx: { ...ctx, reason },
        idempotencyKey: `${idemKey}|audit`,
      });

      verifyConsistency(updatedWallet, ledger);

      return { ledgerEntryId: ledger.id, wallet: toSnapshot(updatedWallet) };
    });

    await recordIdempotencyResult(idemKey, { success: true, ...result });

    // Notify user
    void notifyUser({
      userId,
      event: "wallet.admin.adjustment",
      title: "Tournament Refund",
      body: `₹${amountRupees} refunded for tournament cancellation. Reason: ${reason}`,
      data: { tournamentId, reason },
      wallet: result.wallet,
    }).catch(() => {});

    serverLogger.info("tournament_refund_credited", { userId, tournamentId, amount: amountRupees });
    return { success: true, ...result };
  } catch (err: any) {
    serverLogger.error("tournament_refund_failed", {
      userId,
      tournamentId,
      message: err.message,
    });
    await releaseIdempotencyKey(idemKey).catch(() => {});

    return { success: false, error: err.message };
  }
}
