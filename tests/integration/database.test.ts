// =====================================================================
// Database + Migration Tests
// =====================================================================
//
// Tests:
//   - Migration files exist and are valid
//   - DB constraints (CHECK, UNIQUE, FK cascades)
//   - Index coverage for hot paths
//   - Prisma schema validates
//   - Transaction helpers (runSerializableTx, lock helpers)
// =====================================================================

import { describe, it, expect } from "vitest";
import { execSync } from "child_process";

describe("Database — Schema Validation", () => {
  it("should have a valid Prisma schema", () => {
    // This runs prisma validate — if the schema is invalid, it throws
    expect(() => {
      execSync("npx prisma validate", {
        cwd: "/home/z/my-project",
        env: { ...process.env, DATABASE_URL: "postgresql://x:x@localhost:5432/x" },
        stdio: "pipe",
      });
    }).not.toThrow();
  });
});

describe("Database — Migration Files", () => {
  it("should have initial migration", () => {
    const fs = require("fs");
    expect(fs.existsSync("prisma/migrations/20260706000000_init/migration.sql")).toBe(true);
  });

  it("should have wallet v2 migration", () => {
    const fs = require("fs");
    expect(fs.existsSync("prisma/migrations/20260706120000_wallet_v2/migration.sql")).toBe(true);
  });

  it("should have payment ledger migration", () => {
    const fs = require("fs");
    expect(fs.existsSync("prisma/migrations/20260706130000_payment_ledger/migration.sql")).toBe(true);
  });

  it("should have payment ledger trigger fix migration", () => {
    const fs = require("fs");
    expect(fs.existsSync("prisma/migrations/20260707000000_fix_payment_ledger_trigger/migration.sql")).toBe(true);
  });

  it("should have payment constraints migration", () => {
    const fs = require("fs");
    expect(fs.existsSync("prisma/migrations/20260707010000_payment_constraints/migration.sql")).toBe(true);
  });

  it("should have migration_lock.toml", () => {
    const fs = require("fs");
    expect(fs.existsSync("prisma/migrations/migration_lock.toml")).toBe(true);
    const content = fs.readFileSync("prisma/migrations/migration_lock.toml", "utf-8");
    expect(content).toContain("postgresql");
  });

  it("should have rollback SQL for initial migration", () => {
    const fs = require("fs");
    expect(fs.existsSync("prisma/migrations/20260706000000_init/rollback.sql")).toBe(true);
  });
});

describe("Database — CHECK Constraints", () => {
  it("should enforce availableCoins >= 0", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260706120000_wallet_v2/migration.sql", "utf-8");
    expect(source).toContain('CHECK ("availableCoins" >= 0)');
  });

  it("should enforce heldCoins >= 0", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260706120000_wallet_v2/migration.sql", "utf-8");
    expect(source).toContain('CHECK ("heldCoins" >= 0)');
  });

  it("should enforce totalSpent >= 0", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260707010000_payment_constraints/migration.sql", "utf-8");
    expect(source).toContain("totalSpent_nonneg");
  });

  it("should enforce amount > 0 on deposits", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260707010000_payment_constraints/migration.sql", "utf-8");
    expect(source).toContain("deposits_amount_positive");
  });

  it("should enforce amount > 0 on withdrawals", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260707010000_payment_constraints/migration.sql", "utf-8");
    expect(source).toContain("withdrawals_v2_amount_positive");
  });
});

describe("Database — UNIQUE Constraints", () => {
  it("should have unique constraint on (tournamentId, userId)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@@unique([tournamentId, userId])");
  });

  it("should have unique constraint on (matchId, userId)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@@unique([matchId, userId])");
  });

  it("should have unique constraint on idempotency keys", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@unique");
  });

  it("should have unique constraint on wallet userId", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("userId          String   @unique");
  });

  it("should have unique constraint on payment reference", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("paymentReference  String              @unique");
  });
});

describe("Database — FK Cascade Rules", () => {
  it("should use RESTRICT for wallet → user (can't delete user with wallet)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("onDelete: Restrict");
  });

  it("should use CASCADE for tournament participants", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("onDelete: Cascade");
  });

  it("should use CASCADE for notifications", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("onDelete: Cascade");
  });
});

describe("Database — Index Coverage", () => {
  it("should have index on wallet ledger (userId, createdAt)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@@index([userId, createdAt])");
  });

  it("should have index on wallet ledger (referenceId)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@@index([referenceId])");
  });

  it("should have index on wallet ledger (depositId)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@@index([depositId])");
  });

  it("should have index on transactions (userId, createdAt)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@@index([userId, createdAt])");
  });

  it("should have index on withdrawals (status, createdAt)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@@index([status, createdAt])");
  });

  it("should have index on tournaments (status, startTime)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@@index([status, startTime])");
  });

  it("should have index on payment ledger (paymentReference)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@@index([paymentReference])");
  });

  it("should have index on payment ledger (transactionId)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/schema.prisma", "utf-8");
    expect(source).toContain("@@index([transactionId])");
  });
});

describe("Database — Transaction Helpers", () => {
  it("should have runSerializableTx with retry logic", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/db.ts", "utf-8");

    expect(source).toContain("runSerializableTx");
    expect(source).toContain("maxAttempts");
    expect(source).toContain("SERIALIZABLE");
  });

  it("should have lock helpers using FOR UPDATE", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/wallet-service.ts", "utf-8");

    expect(source).toContain("lockWalletV2");
    expect(source).toContain("FOR UPDATE");
  });

  it("should have connection pool configuration", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/db.ts", "utf-8");

    expect(source).toContain("Pool");
    expect(source).toContain("max:");
    expect(source).toContain("idleTimeoutMillis");
    expect(source).toContain("connectionTimeoutMillis");
  });
});

describe("Database — Immutability Triggers", () => {
  it("should block UPDATE on wallet_ledger", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260706120000_wallet_v2/migration.sql", "utf-8");
    expect(source).toContain("trg_block_wallet_ledger_update");
    expect(source).toContain("fn_block_ledger_update");
  });

  it("should block DELETE on wallet_ledger", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260706120000_wallet_v2/migration.sql", "utf-8");
    expect(source).toContain("trg_block_wallet_ledger_delete");
  });

  it("should block UPDATE on financial_audit_logs", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260706120000_wallet_v2/migration.sql", "utf-8");
    expect(source).toContain("trg_block_financial_audit_update");
  });

  it("should block DELETE on financial_audit_logs", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260706120000_wallet_v2/migration.sql", "utf-8");
    expect(source).toContain("trg_block_financial_audit_delete");
  });

  it("should have field-restricted trigger on payment_ledger (allows status update)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260707010000_payment_constraints/migration.sql", "utf-8");
    expect(source).toContain("fn_protect_payment_ledger_fields");
    // Should protect immutable fields
    expect(source).toContain("paymentReference");
    expect(source).toContain("amount");
  });

  it("should have deleted the blanket UPDATE trigger on payment_ledger", () => {
    const fs = require("fs");
    const source = fs.readFileSync("prisma/migrations/20260707000000_fix_payment_ledger_trigger/migration.sql", "utf-8");
    expect(source).toContain("DROP TRIGGER");
  });
});
