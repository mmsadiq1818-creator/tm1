-- CreateEnum
CREATE TYPE "DepositStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "WithdrawalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LedgerTransactionType" AS ENUM ('CREDIT', 'DEBIT');

-- CreateEnum
CREATE TYPE "LedgerTransactionSource" AS ENUM ('DEPOSIT', 'TOURNAMENT_ENTRY', 'TOURNAMENT_PRIZE', 'TOURNAMENT_REFUND', 'WITHDRAWAL_HOLD', 'WITHDRAWAL_APPROVED', 'WITHDRAWAL_REJECTED', 'WITHDRAWAL_CANCELLED', 'REFERRAL_BONUS', 'ADMIN_ADJUSTMENT', 'KILL_REWARD');

-- CreateTable
CREATE TABLE "wallets_v2" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "availableCoins" BIGINT NOT NULL DEFAULT 0,
    "heldCoins" BIGINT NOT NULL DEFAULT 0,
    "isFrozen" BOOLEAN NOT NULL DEFAULT false,
    "totalDeposited" BIGINT NOT NULL DEFAULT 0,
    "totalWithdrawn" BIGINT NOT NULL DEFAULT 0,
    "totalWon" BIGINT NOT NULL DEFAULT 0,
    "totalSpent" BIGINT NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "wallets_v2_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deposits" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "status" "DepositStatus" NOT NULL DEFAULT 'PENDING',
    "spacePayOrderId" TEXT NOT NULL,
    "spacePayPaymentId" TEXT,
    "qrCodeData" TEXT,
    "webhookVerifiedAt" TIMESTAMPTZ,
    "webhookSignature" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "ledgerEntryId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "completedAt" TIMESTAMPTZ,

    CONSTRAINT "deposits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "withdrawals_v2" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "status" "WithdrawalStatus" NOT NULL DEFAULT 'PENDING',
    "upiId" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMPTZ,
    "adminNote" TEXT,
    "rejectionReason" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "holdLedgerEntryId" TEXT,
    "resolveLedgerEntryId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "withdrawals_v2_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_ledger" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "depositId" TEXT,
    "tournamentId" TEXT,
    "matchId" TEXT,
    "transactionType" "LedgerTransactionType" NOT NULL,
    "transactionSource" "LedgerTransactionSource" NOT NULL,
    "amount" BIGINT NOT NULL,
    "availableBefore" BIGINT NOT NULL,
    "availableAfter" BIGINT NOT NULL,
    "heldBefore" BIGINT NOT NULL,
    "heldAfter" BIGINT NOT NULL,
    "description" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallet_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_audit_logs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "adminId" TEXT,
    "transactionId" TEXT,
    "depositId" TEXT,
    "withdrawalId" TEXT,
    "tournamentId" TEXT,
    "action" TEXT NOT NULL,
    "availableBefore" BIGINT NOT NULL,
    "availableAfter" BIGINT NOT NULL,
    "heldBefore" BIGINT NOT NULL,
    "heldAfter" BIGINT NOT NULL,
    "ipAddress" TEXT,
    "deviceInfo" JSONB,
    "reason" TEXT,
    "metadata" JSONB,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "operationType" TEXT NOT NULL,
    "userId" TEXT,
    "result" JSONB,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "wallets_v2_userId_key" ON "wallets_v2"("userId");

-- CreateIndex
CREATE INDEX "wallets_v2_isFrozen_idx" ON "wallets_v2"("isFrozen");

-- CreateIndex
CREATE UNIQUE INDEX "deposits_spacePayOrderId_key" ON "deposits"("spacePayOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "deposits_spacePayPaymentId_key" ON "deposits"("spacePayPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "deposits_idempotencyKey_key" ON "deposits"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "deposits_ledgerEntryId_key" ON "deposits"("ledgerEntryId");

-- CreateIndex
CREATE INDEX "deposits_userId_createdAt_idx" ON "deposits"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "deposits_status_createdAt_idx" ON "deposits"("status", "createdAt");

-- CreateIndex
CREATE INDEX "deposits_spacePayPaymentId_idx" ON "deposits"("spacePayPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "withdrawals_v2_idempotencyKey_key" ON "withdrawals_v2"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "withdrawals_v2_holdLedgerEntryId_key" ON "withdrawals_v2"("holdLedgerEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "withdrawals_v2_resolveLedgerEntryId_key" ON "withdrawals_v2"("resolveLedgerEntryId");

-- CreateIndex
CREATE INDEX "withdrawals_v2_userId_createdAt_idx" ON "withdrawals_v2"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "withdrawals_v2_status_createdAt_idx" ON "withdrawals_v2"("status", "createdAt");

-- CreateIndex
CREATE INDEX "withdrawals_v2_reviewedBy_idx" ON "withdrawals_v2"("reviewedBy");

-- CreateIndex
CREATE UNIQUE INDEX "wallet_ledger_referenceId_key" ON "wallet_ledger"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "wallet_ledger_depositId_key" ON "wallet_ledger"("depositId");

-- CreateIndex
CREATE UNIQUE INDEX "wallet_ledger_idempotencyKey_key" ON "wallet_ledger"("idempotencyKey");

-- CreateIndex
CREATE INDEX "wallet_ledger_userId_createdAt_idx" ON "wallet_ledger"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "wallet_ledger_referenceId_idx" ON "wallet_ledger"("referenceId");

-- CreateIndex
CREATE INDEX "wallet_ledger_depositId_idx" ON "wallet_ledger"("depositId");

-- CreateIndex
CREATE INDEX "wallet_ledger_tournamentId_idx" ON "wallet_ledger"("tournamentId");

-- CreateIndex
CREATE INDEX "wallet_ledger_matchId_idx" ON "wallet_ledger"("matchId");

-- CreateIndex
CREATE INDEX "wallet_ledger_transactionType_createdAt_idx" ON "wallet_ledger"("transactionType", "createdAt");

-- CreateIndex
CREATE INDEX "wallet_ledger_transactionSource_createdAt_idx" ON "wallet_ledger"("transactionSource", "createdAt");

-- CreateIndex
CREATE INDEX "wallet_ledger_idempotencyKey_idx" ON "wallet_ledger"("idempotencyKey");

-- CreateIndex
CREATE INDEX "wallet_ledger_createdAt_idx" ON "wallet_ledger"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "financial_audit_logs_transactionId_key" ON "financial_audit_logs"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "financial_audit_logs_idempotencyKey_key" ON "financial_audit_logs"("idempotencyKey");

-- CreateIndex
CREATE INDEX "financial_audit_logs_userId_createdAt_idx" ON "financial_audit_logs"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "financial_audit_logs_adminId_createdAt_idx" ON "financial_audit_logs"("adminId", "createdAt");

-- CreateIndex
CREATE INDEX "financial_audit_logs_action_createdAt_idx" ON "financial_audit_logs"("action", "createdAt");

-- CreateIndex
CREATE INDEX "financial_audit_logs_depositId_idx" ON "financial_audit_logs"("depositId");

-- CreateIndex
CREATE INDEX "financial_audit_logs_withdrawalId_idx" ON "financial_audit_logs"("withdrawalId");

-- CreateIndex
CREATE INDEX "financial_audit_logs_tournamentId_idx" ON "financial_audit_logs"("tournamentId");

-- CreateIndex
CREATE INDEX "financial_audit_logs_transactionId_idx" ON "financial_audit_logs"("transactionId");

-- CreateIndex
CREATE INDEX "financial_audit_logs_idempotencyKey_idx" ON "financial_audit_logs"("idempotencyKey");

-- CreateIndex
CREATE INDEX "financial_audit_logs_createdAt_idx" ON "financial_audit_logs"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_key_key" ON "idempotency_keys"("key");

-- CreateIndex
CREATE INDEX "idempotency_keys_key_idx" ON "idempotency_keys"("key");

-- CreateIndex
CREATE INDEX "idempotency_keys_operationType_createdAt_idx" ON "idempotency_keys"("operationType", "createdAt");

-- CreateIndex
CREATE INDEX "idempotency_keys_userId_createdAt_idx" ON "idempotency_keys"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "idempotency_keys_expiresAt_idx" ON "idempotency_keys"("expiresAt");

-- AddForeignKey
ALTER TABLE "wallets_v2" ADD CONSTRAINT "wallets_v2_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_wallet_fkey" FOREIGN KEY ("userId") REFERENCES "wallets_v2"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_ledgerEntryId_fkey" FOREIGN KEY ("ledgerEntryId") REFERENCES "wallet_ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals_v2" ADD CONSTRAINT "withdrawals_v2_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals_v2" ADD CONSTRAINT "withdrawals_v2_wallet_fkey" FOREIGN KEY ("userId") REFERENCES "wallets_v2"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals_v2" ADD CONSTRAINT "withdrawals_v2_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals_v2" ADD CONSTRAINT "withdrawals_v2_holdLedgerEntryId_fkey" FOREIGN KEY ("holdLedgerEntryId") REFERENCES "wallet_ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals_v2" ADD CONSTRAINT "withdrawals_v2_resolveLedgerEntryId_fkey" FOREIGN KEY ("resolveLedgerEntryId") REFERENCES "wallet_ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_ledger" ADD CONSTRAINT "wallet_ledger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_ledger" ADD CONSTRAINT "wallet_ledger_wallet_fkey" FOREIGN KEY ("userId") REFERENCES "wallets_v2"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_ledger" ADD CONSTRAINT "wallet_ledger_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "tournaments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_audit_logs" ADD CONSTRAINT "financial_audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_audit_logs" ADD CONSTRAINT "financial_audit_logs_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_audit_logs" ADD CONSTRAINT "financial_audit_logs_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "wallet_ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_audit_logs" ADD CONSTRAINT "financial_audit_logs_depositId_fkey" FOREIGN KEY ("depositId") REFERENCES "deposits"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_audit_logs" ADD CONSTRAINT "financial_audit_logs_withdrawalId_fkey" FOREIGN KEY ("withdrawalId") REFERENCES "withdrawals_v2"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_audit_logs" ADD CONSTRAINT "financial_audit_logs_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "tournaments"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- =====================================================================
-- Database-level constraints: available_coins >= 0, held_coins >= 0
-- These are enforced at the DB layer so NO operation can ever produce
-- a negative balance, even if the application has a bug.
-- =====================================================================
ALTER TABLE "wallets_v2" ADD CONSTRAINT "wallets_v2_available_coins_nonneg" CHECK ("availableCoins" >= 0);
ALTER TABLE "wallets_v2" ADD CONSTRAINT "wallets_v2_held_coins_nonneg" CHECK ("heldCoins" >= 0);

-- =====================================================================
-- Ledger immutability: prevent UPDATE / DELETE on wallet_ledger and
-- financial_audit_logs. These triggers raise an error if anyone tries
-- to modify or delete a row after it's been inserted.
-- =====================================================================
CREATE OR REPLACE FUNCTION fn_block_ledger_update() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'wallet_ledger is append-only: UPDATE is not allowed';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_block_ledger_delete() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'wallet_ledger is append-only: DELETE is not allowed';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_block_audit_update() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'financial_audit_logs is append-only: UPDATE is not allowed';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_block_audit_delete() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'financial_audit_logs is append-only: DELETE is not allowed';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_block_wallet_ledger_update
  BEFORE UPDATE ON "wallet_ledger"
  FOR EACH ROW EXECUTE FUNCTION fn_block_ledger_update();

CREATE TRIGGER trg_block_wallet_ledger_delete
  BEFORE DELETE ON "wallet_ledger"
  FOR EACH ROW EXECUTE FUNCTION fn_block_ledger_delete();

CREATE TRIGGER trg_block_financial_audit_update
  BEFORE UPDATE ON "financial_audit_logs"
  FOR EACH ROW EXECUTE FUNCTION fn_block_audit_update();

CREATE TRIGGER trg_block_financial_audit_delete
  BEFORE DELETE ON "financial_audit_logs"
  FOR EACH ROW EXECUTE FUNCTION fn_block_audit_delete();
