-- CreateEnum
CREATE TYPE "PaymentLedgerStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'EXPIRED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "DepositStatus" ADD VALUE 'CANCELLED';

-- CreateTable
CREATE TABLE "payment_ledger" (
    "id" TEXT NOT NULL,
    "paymentReference" TEXT NOT NULL,
    "transactionId" TEXT,
    "userId" TEXT NOT NULL,
    "depositId" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "PaymentLedgerStatus" NOT NULL DEFAULT 'PENDING',
    "paymentProvider" TEXT NOT NULL DEFAULT 'spacepay',
    "webhookSignature" TEXT,
    "webhookVerifiedAt" TIMESTAMPTZ,
    "errorMessage" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_ledger_paymentReference_key" ON "payment_ledger"("paymentReference");

-- CreateIndex
CREATE UNIQUE INDEX "payment_ledger_transactionId_key" ON "payment_ledger"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_ledger_depositId_key" ON "payment_ledger"("depositId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_ledger_idempotencyKey_key" ON "payment_ledger"("idempotencyKey");

-- CreateIndex
CREATE INDEX "payment_ledger_paymentReference_idx" ON "payment_ledger"("paymentReference");

-- CreateIndex
CREATE INDEX "payment_ledger_transactionId_idx" ON "payment_ledger"("transactionId");

-- CreateIndex
CREATE INDEX "payment_ledger_userId_createdAt_idx" ON "payment_ledger"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "payment_ledger_depositId_idx" ON "payment_ledger"("depositId");

-- CreateIndex
CREATE INDEX "payment_ledger_status_createdAt_idx" ON "payment_ledger"("status", "createdAt");

-- CreateIndex
CREATE INDEX "payment_ledger_paymentProvider_createdAt_idx" ON "payment_ledger"("paymentProvider", "createdAt");

-- CreateIndex
CREATE INDEX "payment_ledger_idempotencyKey_idx" ON "payment_ledger"("idempotencyKey");

-- CreateIndex
CREATE INDEX "payment_ledger_createdAt_idx" ON "payment_ledger"("createdAt");

-- AddForeignKey
ALTER TABLE "payment_ledger" ADD CONSTRAINT "payment_ledger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_ledger" ADD CONSTRAINT "payment_ledger_depositId_fkey" FOREIGN KEY ("depositId") REFERENCES "deposits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- =====================================================================
-- Payment ledger immutability: prevent UPDATE / DELETE on payment_ledger
-- (same pattern as wallet_ledger and financial_audit_logs)
-- =====================================================================
CREATE OR REPLACE FUNCTION fn_block_payment_ledger_update() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'payment_ledger is append-only: UPDATE is not allowed';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_block_payment_ledger_delete() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'payment_ledger is append-only: DELETE is not allowed';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_block_payment_ledger_update
  BEFORE UPDATE ON "payment_ledger"
  FOR EACH ROW EXECUTE FUNCTION fn_block_payment_ledger_update();

CREATE TRIGGER trg_block_payment_ledger_delete
  BEFORE DELETE ON "payment_ledger"
  FOR EACH ROW EXECUTE FUNCTION fn_block_payment_ledger_delete();
