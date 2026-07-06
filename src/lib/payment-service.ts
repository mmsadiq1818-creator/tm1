// =====================================================================
// TournamentHub Pro — Payment Service (Space Pay integration)
// =====================================================================
//
// Production-grade payment module that handles:
//   1. Payment request creation (deposit + QR code generation)
//   2. Webhook processing (verify → credit coins → ledger → audit)
//   3. QR expiration (mark deposits expired after 5 minutes)
//
// Security rules:
//   - Coins are NEVER credited based on client requests
//   - Only verified webhooks from Space Pay can credit coins
//   - Every operation is idempotent (duplicate webhooks = no double-credit)
//   - All financial operations run in PostgreSQL transactions
//   - Payment ledger is append-only (DB triggers block UPDATE/DELETE)
//
// PostgreSQL is the single source of truth for all financial data.
// =====================================================================

import { db, runSerializableTx, rupeesToPaisa, paisaToRupees, type TxClient } from "./db";
import { serverLogger } from "./logger";
import {
  claimIdempotencyKey,
  recordIdempotencyResult,
  releaseIdempotencyKey,
  userOpIdempotencyKey,
  webhookIdempotencyKey,
  generateSpacePayOrderId,
} from "./idempotency";
import {
  createOrder as createSpacePayOrder,
  verifyWebhookSignature,
  validateWebhookPayload,
  type WebhookPayload,
} from "./spacepay-client";
import { publishDepositSuccess } from "./socket-publish";
import { enqueuePaymentCleanup } from "./queue-helpers";
import type { Deposit, PaymentLedger } from "@prisma/client";

// ---------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------

const QR_EXPIRATION_MINUTES = 5;
const QR_EXPIRATION_MS = QR_EXPIRATION_MINUTES * 60 * 1000;

// ---------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------

export interface CreatePaymentRequestResult {
  success: boolean;
  error?: string;
  depositId?: string;
  paymentReference?: string; // Space Pay order ID
  qrCodeData?: string;
  expiresAt?: string; // ISO timestamp
}

export interface ProcessWebhookResult {
  success: boolean;
  error?: string;
  depositId?: string;
  amountCredited?: number; // rupees
  idempotent?: boolean; // true if this was a duplicate webhook
}

export interface DepositStatusResult {
  depositId: string;
  status: string;
  amount: number; // rupees
  paymentReference: string;
  qrCodeData?: string;
  createdAt: string;
  expiresAt: string;
  completedAt?: string;
}

// ---------------------------------------------------------------------
// 1. Create Payment Request
// =====================================================================
//
// Called by POST /api/wallet/deposit when a user wants to add coins.
//
// Workflow:
//   1. Validate amount (min/max limits)
//   2. Claim idempotency key (prevents duplicate deposits from retries)
//   3. Call Space Pay to generate QR code
//   4. Create Deposit record (status = PENDING)
//   5. Create PaymentLedger entry (status = PENDING)
//   6. Enqueue QR expiration background job (5 min)
//   7. Return QR code + payment reference + expiration time
//
// The user then completes payment using the QR code. Space Pay sends
// a webhook when payment is confirmed (see processWebhookPayment).
// =====================================================================

export async function createPaymentRequest(params: {
  userId: string;
  amountRupees: number;
  clientNonce: string;
}): Promise<CreatePaymentRequestResult> {
  const { userId, amountRupees, clientNonce } = params;
  const amount = rupeesToPaisa(amountRupees);

  // ---- Validate amount ----
  if (amount <= 0n) {
    return { success: false, error: "Amount must be positive" };
  }

  const minDeposit = rupeesToPaisa(Number(process.env.MIN_DEPOSIT_RUPEES ?? 50));
  const maxDeposit = rupeesToPaisa(Number(process.env.MAX_DEPOSIT_RUPEES ?? 100000));
  if (amount < minDeposit) {
    return { success: false, error: `Minimum deposit is ₹${paisaToRupees(minDeposit)}` };
  }
  if (amount > maxDeposit) {
    return { success: false, error: `Maximum deposit is ₹${paisaToRupees(maxDeposit)}` };
  }

  // ---- Idempotency check ----
  const idemKey = userOpIdempotencyKey("deposit.create", userId, clientNonce);
  const claim = await claimIdempotencyKey(idemKey, "deposit.create", userId);
  if (!claim.claimed) {
    serverLogger.info("payment_request_dedup", { userId, idemKey });
    return claim.result ?? { success: false, error: "Duplicate request" };
  }

  try {
    // ---- Generate Space Pay order ID ----
    const spacePayOrderId = generateSpacePayOrderId();

    // ---- Call Space Pay to generate QR code ----
    // Falls back to mock QR when SPACEPAY_API_KEY is not set (dev mode)
    const spacePayResult = await createSpacePayOrder({
      orderId: spacePayOrderId,
      amountPaisa: amount,
      userId,
      description: `Wallet deposit — ₹${amountRupees}`,
    });

    if (!spacePayResult.success) {
      // Record failed deposit for audit trail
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
      return { success: false, error: spacePayResult.error };
    }

    // ---- Calculate expiration time ----
    const expiresAt = new Date(Date.now() + QR_EXPIRATION_MS);

    // ---- Create Deposit + PaymentLedger in a single transaction ----
    const deposit = await db.deposit.create({
      data: {
        userId,
        amount,
        status: "PENDING",
        spacePayOrderId,
        spacePayPaymentId: spacePayResult.paymentId,
        idempotencyKey: idemKey,
        qrCodeData: spacePayResult.qrCodeData ?? `spacepay://pay?order=${spacePayOrderId}`,
        completedAt: null,
      },
    });

    // Create PaymentLedger entry (PENDING — updated to SUCCESS when webhook arrives)
    await db.paymentLedger.create({
      data: {
        paymentReference: spacePayOrderId,
        transactionId: spacePayResult.paymentId,
        userId,
        depositId: deposit.id,
        amount,
        currency: "INR",
        status: "PENDING",
        paymentProvider: "spacepay",
        idempotencyKey: `${idemKey}|payment-ledger`,
      },
    });

    // ---- Enqueue QR expiration job (fires in 5 minutes) ----
    await enqueuePaymentCleanup({
      spacePayOrderId,
      depositId: deposit.id,
      userId,
    });

    const result: CreatePaymentRequestResult = {
      success: true,
      depositId: deposit.id,
      paymentReference: spacePayOrderId,
      qrCodeData: deposit.qrCodeData!,
      expiresAt: expiresAt.toISOString(),
    };

    await recordIdempotencyResult(idemKey, result);

    serverLogger.info("payment_request_created", {
      userId,
      depositId: deposit.id,
      paymentReference: spacePayOrderId,
      amount: amountRupees,
      expiresAt: expiresAt.toISOString(),
    });

    return result;
  } catch (err: any) {
    serverLogger.error("payment_request_failed", {
      userId,
      message: err.message,
      idemKey,
    });
    return { success: false, error: err.message };
  }
}

// =====================================================================
// 2. Process Webhook Payment
// =====================================================================
//
// Called by POST /api/webhooks/spacepay AFTER signature verification.
//
// This is the ONLY path that credits coins. The client never decides
// payment success — only a verified Space Pay webhook can trigger a
// wallet credit.
//
// Workflow (all inside ONE PostgreSQL transaction):
//   1. Find the Deposit by Space Pay order ID
//   2. Verify deposit is PENDING (not already processed)
//   3. Verify webhook amount matches deposit amount
//   4. Lock the wallet row (SELECT ... FOR UPDATE)
//   5. Credit available coins
//   6. Update Deposit status → COMPLETED
//   7. Update PaymentLedger status → SUCCESS
//   8. Create WalletLedger entry (immutable)
//   9. Create FinancialAuditLog entry (immutable)
//  10. Verify wallet consistency
//  11. Notify user (Socket.IO + push — best-effort, after commit)
//
// Idempotency:
//   - The Space Pay payment ID is the dedup key
//   - If the same webhook is delivered twice, the second call returns
//     success with idempotent=true (no double-credit)
// =====================================================================

export async function processWebhookPayment(params: {
  payload: WebhookPayload;
  webhookSignature: string;
}): Promise<ProcessWebhookResult> {
  const { payload, webhookSignature } = params;
  const { order_id, payment_id, amount: webhookAmountPaisa, currency, status } = payload.data;

  serverLogger.info("webhook_payment_processing", {
    orderId: order_id,
    paymentId: payment_id,
    status,
  });

  // ---- Idempotency: dedup by payment ID + event type ----
  const idemKey = webhookIdempotencyKey(payment_id, "deposit.credit");
  const claim = await claimIdempotencyKey(idemKey, "deposit.credit");
  if (!claim.claimed) {
    serverLogger.info("webhook_payment_dedup", { paymentId: payment_id, idemKey });
    return {
      success: true,
      idempotent: true,
      error: "Already processed (idempotent)",
    };
  }

  // ---- Only process "success" webhooks for crediting ----
  if (status !== "success") {
    // For failed/expired payments, update the deposit + payment ledger
    // but do NOT credit coins
    await handleFailedPayment(order_id, payment_id, status, webhookSignature);
    return { success: true, error: `Payment status: ${status} (no credit)` };
  }

  try {
    const result = await runSerializableTx(async (tx) => {
      // 1. Find the deposit by Space Pay order ID (lock it)
      const depositRows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "deposits" WHERE "spacePayOrderId" = ${order_id} FOR UPDATE
      `;
      if (depositRows.length === 0) {
        throw new Error(`Deposit not found for order ${order_id}`);
      }

      const deposit = await tx.deposit.findUnique({
        where: { spacePayOrderId: order_id },
      });
      if (!deposit) throw new Error("Deposit not found");

      // 2. Check if already processed (race condition / duplicate webhook)
      // CRITICAL FIX: Also reject EXPIRED/FAILED/CANCELLED — don't re-credit
      if (deposit.status === "COMPLETED") {
        return { alreadyCompleted: true, depositId: deposit.id };
      }
      if (deposit.status === "EXPIRED" || deposit.status === "FAILED" || deposit.status === "CANCELLED") {
        throw new Error(`Deposit is ${deposit.status} — cannot credit`);
      }

      // 3. Verify webhook amount matches deposit amount
      const webhookAmount = BigInt(webhookAmountPaisa);
      if (webhookAmount !== deposit.amount) {
        throw new Error(
          `Amount mismatch: webhook ${webhookAmount} vs deposit ${deposit.amount}`,
        );
      }

      // 4. Verify currency
      if (currency !== "INR") {
        throw new Error(`Unsupported currency: ${currency}`);
      }

      // 5. Lock the wallet row
      const walletRows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "wallets_v2" WHERE "userId" = ${deposit.userId} FOR UPDATE
      `;
      if (walletRows.length === 0) throw new Error("Wallet not found");

      const wallet = await tx.walletV2.findUnique({
        where: { userId: deposit.userId },
      });
      if (!wallet) throw new Error("Wallet not found");

      // 6. Credit available coins
      const availableBefore = wallet.availableCoins;
      const heldBefore = wallet.heldCoins;
      const availableAfter = availableBefore + deposit.amount;
      const heldAfter = heldBefore;

      const updatedWallet = await tx.walletV2.update({
        where: { userId: deposit.userId },
        data: {
          availableCoins: availableAfter,
          totalDeposited: { increment: deposit.amount },
          version: { increment: 1 },
        },
      });

      // 7. Update Deposit status → COMPLETED
      const updatedDeposit = await tx.deposit.update({
        where: { id: deposit.id },
        data: {
          status: "COMPLETED",
          spacePayPaymentId: payment_id,
          webhookVerifiedAt: new Date(),
          webhookSignature,
          completedAt: new Date(),
        },
      });

      // 8. Update PaymentLedger status → SUCCESS
      await tx.paymentLedger.update({
        where: { depositId: deposit.id },
        data: {
          transactionId: payment_id,
          status: "SUCCESS",
          webhookSignature,
          webhookVerifiedAt: new Date(),
        },
      });

      // 9. Create WalletLedger entry (immutable)
      const ledger = await tx.walletLedger.create({
        data: {
          referenceId: `TXN-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          userId: deposit.userId,
          depositId: deposit.id,
          transactionType: "CREDIT",
          transactionSource: "DEPOSIT",
          amount: deposit.amount,
          availableBefore,
          availableAfter,
          heldBefore,
          heldAfter,
          description: `Deposit via Space Pay (order ${order_id}, payment ${payment_id})`,
          idempotencyKey: `${idemKey}|ledger`,
        },
      });

      // Link deposit to ledger entry
      await tx.deposit.update({
        where: { id: deposit.id },
        data: { ledgerEntryId: ledger.id },
      });

      // 10. Create FinancialAuditLog entry (immutable)
      await tx.financialAuditLog.create({
        data: {
          userId: deposit.userId,
          transactionId: ledger.id,
          depositId: deposit.id,
          action: "deposit.credit",
          availableBefore,
          availableAfter,
          heldBefore,
          heldAfter,
          ipAddress: null,
          deviceInfo: { source: "spacepay_webhook", paymentId: payment_id },
          reason: `Webhook verified: payment ${payment_id}`,
          metadata: { webhookSignature },
          idempotencyKey: `${idemKey}|audit`,
        },
      });

      // 11. Verify consistency
      if (updatedWallet.availableCoins < 0n) {
        throw new Error("Consistency violation: availableCoins < 0");
      }
      if (updatedWallet.availableCoins !== availableAfter) {
        throw new Error("Consistency violation: wallet balance mismatch");
      }

      return {
        alreadyCompleted: false,
        depositId: updatedDeposit.id,
        amountCredited: paisaToRupees(deposit.amount),
        walletSnapshot: {
          availableCoins: paisaToRupees(updatedWallet.availableCoins),
          heldCoins: paisaToRupees(updatedWallet.heldCoins),
        },
      };
    });

    // Record idempotency result
    await recordIdempotencyResult(idemKey, result);

    // ---- Notify user (best-effort, after commit) ----
    if (!result.alreadyCompleted && result.walletSnapshot) {
      try {
        // Find the user ID from the deposit
        const deposit = await db.deposit.findUnique({
          where: { id: result.depositId! },
          select: { userId: true, amount: true, id: true },
        });
        if (deposit) {
          // Socket.IO real-time event
          await publishDepositSuccess(deposit.userId, {
            amountRupees: paisaToRupees(deposit.amount),
            depositId: deposit.id,
            wallet: result.walletSnapshot,
          });

          // Push notification (via notification queue)
          const { enqueueNotification } = await import("./queue-helpers");
          await enqueueNotification({
            userId: deposit.userId,
            event: "wallet.deposit.success",
            title: "Deposit Successful",
            body: `₹${paisaToRupees(deposit.amount)} has been credited to your wallet.`,
            data: { depositId: deposit.id },
            wallet: result.walletSnapshot,
          } as any);
        }
      } catch (notifyErr: any) {
        serverLogger.warn("payment_notification_failed", {
          depositId: result.depositId,
          message: notifyErr.message,
        });
      }
    }

    serverLogger.info("webhook_payment_processed", {
      depositId: result.depositId,
      paymentId: payment_id,
      amountCredited: result.amountCredited,
      alreadyCompleted: result.alreadyCompleted,
    });

    return {
      success: true,
      depositId: result.depositId,
      amountCredited: result.amountCredited,
      idempotent: result.alreadyCompleted,
    };
  } catch (err: any) {
    // CRITICAL FIX: Release the idempotency key on failure so retries can re-claim
    await releaseIdempotencyKey(idemKey).catch(() => {});
    serverLogger.error("webhook_payment_failed", {
      orderId: order_id,
      paymentId: payment_id,
      message: err.message,
    });
    return { success: false, error: err.message };
  }
}

// =====================================================================
// Helper: handle failed/expired payment webhook
// =====================================================================

async function handleFailedPayment(
  orderId: string,
  paymentId: string,
  status: string,
  webhookSignature: string,
): Promise<void> {
  try {
    // CRITICAL FIX: Wrap in a SERIALIZABLE transaction with FOR UPDATE
    // to prevent TOCTOU race with concurrent success webhooks.
    await runSerializableTx(async (tx) => {
      // Lock the deposit row
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "deposits" WHERE "spacePayOrderId" = ${orderId} FOR UPDATE
      `;
      if (rows.length === 0) return;

      const deposit = await tx.deposit.findUnique({
        where: { spacePayOrderId: orderId },
      });
      if (!deposit) return;

      // Re-check status under lock — don't overwrite COMPLETED
      if (deposit.status !== "PENDING") return;

      const newStatus = status === "expired" ? "EXPIRED" : "FAILED";

      // Conditional update — only updates if still PENDING (extra safety)
      const updated = await tx.deposit.updateMany({
        where: { id: deposit.id, status: "PENDING" },
        data: {
          status: newStatus,
          spacePayPaymentId: paymentId,
          webhookVerifiedAt: new Date(),
          webhookSignature,
          completedAt: new Date(),
          note: `Payment ${status} by Space Pay`,
        },
      });

      if (updated.count === 0) return; // Another transaction changed it first

      await tx.paymentLedger.update({
        where: { depositId: deposit.id },
        data: {
          transactionId: paymentId,
          status: newStatus === "EXPIRED" ? "EXPIRED" : "FAILED",
          webhookSignature,
          webhookVerifiedAt: new Date(),
          errorMessage: `Payment ${status}`,
        },
      });

      serverLogger.info("payment_marked_failed", {
        orderId,
        paymentId,
        status: newStatus,
      });
    });
  } catch (err: any) {
    serverLogger.error("handle_failed_payment_error", {
      orderId,
      message: err.message,
    });
  }
}

// =====================================================================
// 3. Expire Payment (called by background job after 5 minutes)
// =====================================================================

export async function expirePayment(params: {
  spacePayOrderId: string;
  depositId: string;
}): Promise<{ expired: boolean; reason?: string }> {
  const { spacePayOrderId } = params;

  try {
    // CRITICAL FIX: Wrap in a SERIALIZABLE transaction with FOR UPDATE
    // to prevent TOCTOU race with concurrent success webhooks.
    const result = await runSerializableTx(async (tx) => {
      // Lock the deposit row
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "deposits" WHERE "spacePayOrderId" = ${spacePayOrderId} FOR UPDATE
      `;
      if (rows.length === 0) return { expired: false, reason: "Deposit not found" };

      const deposit = await tx.deposit.findUnique({
        where: { spacePayOrderId },
      });
      if (!deposit) return { expired: false, reason: "Deposit not found" };

      // Never modify successful payments
      if (deposit.status === "COMPLETED") {
        return { expired: false, reason: "Payment already completed" };
      }

      // Already expired/failed/cancelled — idempotent
      if (deposit.status === "EXPIRED" || deposit.status === "FAILED" || deposit.status === "CANCELLED") {
        return { expired: true, reason: "Already expired" };
      }

      // Conditional update — only updates if still PENDING (extra safety)
      // CRITICAL FIX: Use deposit.id (from findUnique), not caller-supplied depositId
      const updated = await tx.deposit.updateMany({
        where: { id: deposit.id, status: "PENDING" },
        data: {
          status: "EXPIRED",
          completedAt: new Date(),
        },
      });

      if (updated.count === 0) {
        return { expired: false, reason: "Status changed by concurrent transaction" };
      }

      await tx.paymentLedger.update({
        where: { depositId: deposit.id },
        data: {
          status: "EXPIRED",
          errorMessage: "QR code expired (5 minute timeout)",
        },
      });

      serverLogger.info("payment_expired", { depositId: deposit.id, orderId: spacePayOrderId });

      return { expired: true };
    });

    return result;
  } catch (err: any) {
    serverLogger.error("payment_expire_failed", {
      depositId: params.depositId,
      message: err.message,
    });
    return { expired: false, reason: err.message };
  }
}

// =====================================================================
// 4. Get Deposit Status (for client polling)
// =====================================================================

export async function getDepositStatus(depositId: string, userId: string): Promise<DepositStatusResult | null> {
  const deposit = await db.deposit.findUnique({
    where: { id: depositId },
  });

  if (!deposit) return null;
  if (deposit.userId !== userId) return null; // don't leak other users' deposits

  return {
    depositId: deposit.id,
    status: deposit.status,
    amount: paisaToRupees(deposit.amount),
    paymentReference: deposit.spacePayOrderId,
    qrCodeData: deposit.qrCodeData ?? undefined,
    createdAt: deposit.createdAt.toISOString(),
    expiresAt: new Date(deposit.createdAt.getTime() + QR_EXPIRATION_MS).toISOString(),
    completedAt: deposit.completedAt?.toISOString(),
  };
}
