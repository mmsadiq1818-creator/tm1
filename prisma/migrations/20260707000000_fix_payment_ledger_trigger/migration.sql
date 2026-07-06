-- =====================================================================
-- CRITICAL FIX: Payment ledger append-only trigger blocks all deposits
-- =====================================================================
--
-- The BEFORE UPDATE trigger on payment_ledger made every UPDATE throw,
-- which rolled back the entire SERIALIZABLE transaction — meaning no
-- deposit could ever be credited.
--
-- Fix: Drop the UPDATE trigger. Replace with a partial unique index
-- that enforces "one SUCCESS per deposit" while allowing the
-- PENDING→SUCCESS state transition.
--
-- The DELETE trigger is kept (prevents deletion of financial records).
-- =====================================================================

-- Drop the UPDATE trigger (the one that blocked all deposits)
DROP TRIGGER IF EXISTS trg_block_payment_ledger_update ON "payment_ledger";
DROP FUNCTION IF EXISTS fn_block_payment_ledger_update();

-- Keep the DELETE trigger (prevents deletion — append-only for deletes)
-- (fn_block_payment_ledger_delete + trg_block_payment_ledger_delete remain)

-- Add a partial unique index: only one SUCCESS row per deposit
-- This prevents duplicate success records while allowing PENDING→SUCCESS updates
CREATE UNIQUE INDEX IF NOT EXISTS "payment_ledger_depositId_success_unique"
  ON "payment_ledger" ("depositId")
  WHERE "status" = 'SUCCESS';
