-- =====================================================================
-- Financial integrity hardening: field-restricted trigger + CHECK constraints
-- =====================================================================

-- 1. PaymentLedger field-restricted UPDATE trigger
--    Allows status/transactionId/webhookSignature/webhookVerifiedAt/errorMessage
--    to be updated (needed for PENDING→SUCCESS transition), but blocks
--    changes to paymentReference, userId, depositId, amount, currency,
--    paymentProvider, idempotencyKey (immutable financial fields).
CREATE OR REPLACE FUNCTION fn_protect_payment_ledger_fields() RETURNS TRIGGER AS $$
BEGIN
  IF NEW."paymentReference" IS DISTINCT FROM OLD."paymentReference"
     OR NEW."userId" IS DISTINCT FROM OLD."userId"
     OR NEW."depositId" IS DISTINCT FROM OLD."depositId"
     OR NEW."amount" IS DISTINCT FROM OLD."amount"
     OR NEW."currency" IS DISTINCT FROM OLD."currency"
     OR NEW."paymentProvider" IS DISTINCT FROM OLD."paymentProvider"
     OR NEW."idempotencyKey" IS DISTINCT FROM OLD."idempotencyKey" THEN
    RAISE EXCEPTION 'payment_ledger: only status/transactionId/webhookSignature/webhookVerifiedAt/errorMessage may be updated';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_protect_payment_ledger_fields
  BEFORE UPDATE ON "payment_ledger"
  FOR EACH ROW EXECUTE FUNCTION fn_protect_payment_ledger_fields();

-- 2. CHECK constraints on WalletV2 aggregate columns
ALTER TABLE "wallets_v2" ADD CONSTRAINT "wallets_v2_totalSpent_nonneg" CHECK ("totalSpent" >= 0);
ALTER TABLE "wallets_v2" ADD CONSTRAINT "wallets_v2_totalDeposited_nonneg" CHECK ("totalDeposited" >= 0);
ALTER TABLE "wallets_v2" ADD CONSTRAINT "wallets_v2_totalWithdrawn_nonneg" CHECK ("totalWithdrawn" >= 0);
ALTER TABLE "wallets_v2" ADD CONSTRAINT "wallets_v2_totalWon_nonneg" CHECK ("totalWon" >= 0);

-- 3. CHECK constraints on amount columns
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "withdrawals_v2" ADD CONSTRAINT "withdrawals_v2_amount_positive" CHECK ("amount" > 0);
