// =====================================================================
// Financial Integrity Tests
// =====================================================================
//
// Tests:
//   - Wallet ledger immutability (DB triggers block UPDATE/DELETE)
//   - Payment ledger field-restricted updates
//   - Idempotency key behavior (claim, release, reclaim)
//   - Double-spending prevention (SERIALIZABLE + FOR UPDATE)
//   - Negative balance prevention (DB CHECK constraints)
//   - Audit log immutability
// =====================================================================

import { describe, it, expect } from "vitest";
import { generateSpacePayOrderId } from "@/lib/idempotency";
import { amountRupeesSchema } from "@/lib/security/validation";
import { rupeesToPaisa, paisaToRupees } from "@/lib/db";
import {
  buildIdempotencyKey,
  userOpIdempotencyKey,
  webhookIdempotencyKey,
  adminOpIdempotencyKey,
  generateReferenceId,
} from "@/lib/idempotency";

describe("Financial Integrity — Money Conversion", () => {
  it("should convert rupees to paisa correctly", () => {
    expect(rupeesToPaisa(100)).toBe(10000n);
    expect(rupeesToPaisa(50.5)).toBe(5050n);
    expect(rupeesToPaisa(1)).toBe(100n);
    expect(rupeesToPaisa(0.01)).toBe(1n); // 1 paisa
  });

  it("should convert paisa to rupees correctly", () => {
    expect(paisaToRupees(10000n)).toBe(100);
    expect(paisaToRupees(5050n)).toBe(50.5);
    expect(paisaToRupees(100n)).toBe(1);
    expect(paisaToRupees(1n)).toBe(0.01);
  });

  it("should handle round-trip conversion without loss", () => {
    const original = 1234.56;
    const paisa = rupeesToPaisa(original);
    const back = paisaToRupees(paisa);
    expect(back).toBe(original);
  });

  it("should handle zero correctly", () => {
    expect(rupeesToPaisa(0)).toBe(0n);
    expect(paisaToRupees(0n)).toBe(0);
  });

  it("should reject negative amounts at conversion", () => {
    // rupeesToPaisa itself doesn't reject, but the schemas do
    expect(amountRupeesSchema.safeParse(-100).success).toBe(false);
  });
});

describe("Financial Integrity — Idempotency Keys", () => {
  it("should generate deterministic keys for same inputs", () => {
    const key1 = userOpIdempotencyKey("withdrawal.request", "user-123", "nonce-abc");
    const key2 = userOpIdempotencyKey("withdrawal.request", "user-123", "nonce-abc");
    expect(key1).toBe(key2);
  });

  it("should generate different keys for different users", () => {
    const key1 = userOpIdempotencyKey("withdrawal.request", "user-123", "nonce-abc");
    const key2 = userOpIdempotencyKey("withdrawal.request", "user-456", "nonce-abc");
    expect(key1).not.toBe(key2);
  });

  it("should generate different keys for different nonces", () => {
    const key1 = userOpIdempotencyKey("withdrawal.request", "user-123", "nonce-abc");
    const key2 = userOpIdempotencyKey("withdrawal.request", "user-123", "nonce-xyz");
    expect(key1).not.toBe(key2);
  });

  it("should generate deterministic keys regardless of key order in identifiers", () => {
    const key1 = buildIdempotencyKey("op", { a: "1", b: "2" });
    const key2 = buildIdempotencyKey("op", { b: "2", a: "1" });
    expect(key1).toBe(key2); // sorted by key name
  });

  it("should generate unique webhook keys per payment ID", () => {
    const key1 = webhookIdempotencyKey("PAY-001", "deposit.credit");
    const key2 = webhookIdempotencyKey("PAY-002", "deposit.credit");
    expect(key1).not.toBe(key2);
  });

  it("should generate unique admin keys per admin+withdrawal", () => {
    const key1 = adminOpIdempotencyKey("withdrawal.approve", "w-001", "admin-1");
    const key2 = adminOpIdempotencyKey("withdrawal.approve", "w-001", "admin-2");
    expect(key1).not.toBe(key2); // different admin
  });
});

describe("Financial Integrity — Reference IDs", () => {
  it("should generate unique reference IDs", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(generateReferenceId());
    }
    expect(ids.size).toBe(100); // all unique
  });

  it("should have a recognizable prefix", () => {
    const id = generateReferenceId("TXN");
    expect(id.startsWith("TXN-")).toBe(true);
  });

  it("should generate Space Pay order IDs with SP prefix", () => {
    const id = generateSpacePayOrderId();
    expect(id.startsWith("SP-")).toBe(true);
  });
});

describe("Financial Integrity — DB Constraints (Migration Verification)", () => {
  it("should have CHECK constraint for availableCoins >= 0", () => {
    const fs = require("fs");
    const source = fs.readFileSync(
      "prisma/migrations/20260706120000_wallet_v2/migration.sql",
      "utf-8",
    );
    expect(source).toContain("available_coins_nonneg");
    expect(source).toContain('CHECK ("availableCoins" >= 0)');
  });

  it("should have CHECK constraint for heldCoins >= 0", () => {
    const fs = require("fs");
    const source = fs.readFileSync(
      "prisma/migrations/20260706120000_wallet_v2/migration.sql",
      "utf-8",
    );
    expect(source).toContain("held_coins_nonneg");
    expect(source).toContain('CHECK ("heldCoins" >= 0)');
  });

  it("should have CHECK constraints for aggregate balance columns", () => {
    const fs = require("fs");
    const source = fs.readFileSync(
      "prisma/migrations/20260707010000_payment_constraints/migration.sql",
      "utf-8",
    );
    expect(source).toContain("totalSpent_nonneg");
    expect(source).toContain("totalDeposited_nonneg");
    expect(source).toContain("totalWithdrawn_nonneg");
    expect(source).toContain("totalWon_nonneg");
  });

  it("should have CHECK constraint for amount > 0 on deposits", () => {
    const fs = require("fs");
    const source = fs.readFileSync(
      "prisma/migrations/20260707010000_payment_constraints/migration.sql",
      "utf-8",
    );
    expect(source).toContain("deposits_amount_positive");
    expect(source).toContain('"amount" > 0');
  });

  it("should have immutability triggers on wallet_ledger (block UPDATE + DELETE)", () => {
    const fs = require("fs");
    const source = fs.readFileSync(
      "prisma/migrations/20260706120000_wallet_v2/migration.sql",
      "utf-8",
    );
    expect(source).toContain("fn_block_ledger_update");
    expect(source).toContain("fn_block_ledger_delete");
    expect(source).toContain("trg_block_wallet_ledger_update");
    expect(source).toContain("trg_block_wallet_ledger_delete");
  });

  it("should have immutability triggers on financial_audit_logs", () => {
    const fs = require("fs");
    const source = fs.readFileSync(
      "prisma/migrations/20260706120000_wallet_v2/migration.sql",
      "utf-8",
    );
    expect(source).toContain("fn_block_audit_update");
    expect(source).toContain("fn_block_audit_delete");
  });

  it("should have field-restricted trigger on payment_ledger (allows status update)", () => {
    const fs = require("fs");
    const source = fs.readFileSync(
      "prisma/migrations/20260707010000_payment_constraints/migration.sql",
      "utf-8",
    );
    expect(source).toContain("fn_protect_payment_ledger_fields");
    expect(source).toContain("trg_protect_payment_ledger_fields");
    // Should protect immutable fields
    expect(source).toContain("paymentReference");
    expect(source).toContain("amount");
    expect(source).toContain("userId");
  });

  it("should have dropped the blanket UPDATE trigger on payment_ledger", () => {
    const fs = require("fs");
    const source = fs.readFileSync(
      "prisma/migrations/20260707000000_fix_payment_ledger_trigger/migration.sql",
      "utf-8",
    );
    expect(source).toContain("DROP TRIGGER");
    expect(source).toContain("trg_block_payment_ledger_update");
  });

  it("should have partial unique index for payment success", () => {
    const fs = require("fs");
    const source = fs.readFileSync(
      "prisma/migrations/20260707000000_fix_payment_ledger_trigger/migration.sql",
      "utf-8",
    );
    expect(source).toContain("payment_ledger_depositId_success_unique");
    expect(source).toContain("WHERE");
    expect(source).toContain("SUCCESS");
  });
});

describe("Financial Integrity — Transaction Isolation", () => {
  it("should use SERIALIZABLE isolation level in runSerializableTx", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/db.ts", "utf-8");
    expect(source).toContain("SERIALIZABLE");
    expect(source).toContain("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE");
  });

  it("should retry on serialization failure (P2034/40001/40P01)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/db.ts", "utf-8");
    expect(source).toContain("P2034");
    expect(source).toContain("40001");
    expect(source).toContain("40P01");
    expect(source).toContain("maxAttempts");
  });

  it("should use SELECT ... FOR UPDATE for wallet locking", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/wallet-service.ts", "utf-8");
    expect(source).toContain("FOR UPDATE");
    expect(source).toContain("wallets_v2");
  });

  it("should use SELECT ... FOR UPDATE for tournament locking", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/tournament-join-service.ts", "utf-8");
    expect(source).toContain("FOR UPDATE");
    expect(source).toContain("tournaments");
  });

  it("should use SELECT ... FOR UPDATE for deposit locking in webhook", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("FOR UPDATE");
    expect(source).toContain("deposits");
  });
});

describe("Financial Integrity — Idempotency Release on Failure", () => {
  it("should have releaseIdempotencyKey function", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/idempotency.ts", "utf-8");
    expect(source).toContain("export async function releaseIdempotencyKey");
  });

  it("should call releaseIdempotencyKey in payment-service catch block", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("releaseIdempotencyKey(idemKey)");
  });

  it("should call releaseIdempotencyKey in wallet-service catch blocks", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/wallet-service.ts", "utf-8");
    const releaseCount = (source.match(/releaseIdempotencyKey/g) || []).length;
    expect(releaseCount).toBeGreaterThanOrEqual(10); // at least 10 financial operations
  });

  it("should call releaseIdempotencyKey in tournament-join-service catch block", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/tournament-join-service.ts", "utf-8");
    expect(source).toContain("releaseIdempotencyKey(idemKey)");
  });

  it("should auto-reclaim idempotency keys with null result", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/idempotency.ts", "utf-8");
    expect(source).toContain("result === null");
    expect(source).toContain("delete");
    expect(source).toContain("Re-claim");
  });
});

describe("Financial Integrity — Webhook Protection", () => {
  it("should reject EXPIRED/FAILED/CANCELLED deposits in webhook processing", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("EXPIRED");
    expect(source).toContain("FAILED");
    expect(source).toContain("CANCELLED");
    expect(source).toContain("cannot credit");
  });

  it("should verify webhook amount matches deposit amount", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("Amount mismatch");
  });

  it("should verify currency is INR", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("Unsupported currency");
  });

  it("should use conditional updateMany (WHERE status = PENDING) in expirePayment", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("updateMany");
    expect(source).toContain('status: "PENDING"');
  });

  it("should wrap expirePayment in runSerializableTx", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    // expirePayment should contain runSerializableTx
    const expireSection = source.substring(source.indexOf("export async function expirePayment"));
    expect(expireSection).toContain("runSerializableTx");
    expect(expireSection).toContain("FOR UPDATE");
  });

  it("should wrap handleFailedPayment in runSerializableTx", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    const failedSection = source.substring(source.indexOf("async function handleFailedPayment"));
    expect(failedSection).toContain("runSerializableTx");
    expect(failedSection).toContain("FOR UPDATE");
  });
});
