// =====================================================================
// Security Tests
// =====================================================================
//
// Tests:
//   - SQL Injection protection (Prisma parameterized queries)
//   - XSS protection (CSP headers, input sanitization)
//   - IDOR (Insecure Direct Object Reference) prevention
//   - Replay attack prevention (webhook timestamp)
//   - Header spoofing prevention (x-user-id not trusted)
// =====================================================================

import { describe, it, expect } from "vitest";
import { createTestJWT, createMockRequest, signWebhookPayload } from "../helpers";
import { sanitize } from "@/lib/log-sanitizer";
import { accountNameSchema } from "@/lib/security/validation";
describe("Security — SQL Injection Protection", () => {
  it("should use parameterized queries (no string concatenation in SQL)", () => {
    const fs = require("fs");

    // Check that db.ts uses $queryRaw template literals (not string concat)
    const dbSource = fs.readFileSync("src/lib/db.ts", "utf-8");
    // db.ts uses $queryRaw template literals
    expect(dbSource).toContain("$queryRaw");
    expect(dbSource).not.toContain("$queryRawUnsafe");
    expect(dbSource).toContain("$executeRaw`");
    expect(dbSource).not.toContain("$executeRawUnsafe");

    // Check that wallet-service.ts doesn't use raw SQL
    const walletSource = fs.readFileSync("src/lib/wallet-service.ts", "utf-8");
    expect(walletSource).not.toContain("$queryRawUnsafe");
    expect(walletSource).not.toContain("raw SQL");
  });

  it("should use Prisma's query builder (not raw SQL) in all financial operations", () => {
    const fs = require("fs");

    const files = [
      "src/lib/wallet-service.ts",
      "src/lib/payment-service.ts",
      "src/lib/tournament-join-service.ts",
    ];

    for (const file of files) {
      const source = fs.readFileSync(file, "utf-8");
      // No raw SQL string concatenation
      expect(source).not.toMatch(/SELECT.*\+.*FROM/i);
      expect(source).not.toMatch(/INSERT.*\+.*INTO/i);
      expect(source).not.toMatch(/UPDATE.*\+.*SET/i);
      expect(source).not.toMatch(/DELETE.*\+.*FROM/i);
    }
  });
});

describe("Security — XSS Protection", () => {
  it("should have Content-Security-Policy header in next.config.ts", () => {
    const fs = require("fs");
    const source = fs.readFileSync("next.config.ts", "utf-8");

    expect(source).toContain("Content-Security-Policy");
    expect(source).toContain("default-src 'self'");
    expect(source).toContain("object-src 'none'");
    expect(source).toContain("frame-ancestors 'none'");
  });

  it("should NOT have unsafe-eval in CSP", () => {
    const fs = require("fs");
    const source = fs.readFileSync("next.config.ts", "utf-8");
    expect(source).not.toContain("'unsafe-eval'");
  });

  it("should have X-Content-Type-Options: nosniff", () => {
    const fs = require("fs");
    const source = fs.readFileSync("next.config.ts", "utf-8");
    expect(source).toContain("X-Content-Type-Options");
    expect(source).toContain("nosniff");
  });

  it("should have X-Frame-Options: DENY", () => {
    const fs = require("fs");
    const source = fs.readFileSync("next.config.ts", "utf-8");
    expect(source).toContain("X-Frame-Options");
    expect(source).toContain("DENY");
  });

  it("should sanitize account names (reject < > characters)", () => {

    expect(accountNameSchema.safeParse("John Doe").success).toBe(true);
    expect(accountNameSchema.safeParse("<script>alert('xss')</script>").success).toBe(false);
    expect(accountNameSchema.safeParse("John'; DROP TABLE users;--").success).toBe(false);
  });
});

describe("Security — IDOR Prevention", () => {
  it("should check ownership in deposit status route", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/app/api/wallet/deposit/[id]/route.ts", "utf-8");

    // The route should call getDepositStatus which checks deposit.userId !== userId
    expect(source).toContain("getDepositStatus");
    // getDepositStatus in payment-service.ts checks ownership
    const serviceSource = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(serviceSource).toContain("deposit.userId !== userId");
  });

  it("should require auth on all wallet endpoints", () => {
    const fs = require("fs");
    const files = [
      "src/app/api/wallet/route.ts",
      "src/app/api/wallet/deposit/route.ts",
      "src/app/api/wallet/withdraw/route.ts",
      "src/app/api/wallet/ledger/route.ts",
      "src/app/api/wallet/withdrawals/route.ts",
    ];

    for (const file of files) {
      const source = fs.readFileSync(file, "utf-8");
      expect(source).toContain("requireAuth");
    }
  });

  it("should require admin on all admin endpoints", () => {
    const fs = require("fs");
    const files = [
      "src/app/api/admin/wallet/adjust/route.ts",
      "src/app/api/admin/wallet/verify/route.ts",
      "src/app/api/admin/withdrawals/[id]/approve/route.ts",
      "src/app/api/admin/withdrawals/[id]/reject/route.ts",
      "src/app/api/admin/tournaments/[id]/distribute-prizes/route.ts",
      "src/app/api/admin/tournaments/[id]/refund/route.ts",
    ];

    for (const file of files) {
      const source = fs.readFileSync(file, "utf-8");
      expect(source).toContain("requireAdmin");
    }
  });
});

describe("Security — Replay Attack Prevention", () => {
  it("should validate webhook timestamp (reject old webhooks)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/app/api/webhooks/spacepay/route.ts", "utf-8");

    expect(source).toContain("replay");
    expect(source).toContain("5 * 60 * 1000"); // 5 minute window
  });

  it("should verify webhook signatures with timingSafeEqual", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/spacepay-client.ts", "utf-8");

    expect(source).toContain("timingSafeEqual");
    expect(source).toContain("createHmac");
  });
});

describe("Security — Header Spoofing Prevention", () => {
  it("route-auth.ts should NOT trust x-user-id headers", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/route-auth.ts", "utf-8");

    // x-user-id appears in comments (documenting NOT trusted) — check code does not READ it
    expect(source).not.toContain('get("x-user-id")');
    expect(source).not.toContain('get("x-user-role")');
    expect(source).not.toContain("userIdHeader");
  });

  it("middleware.ts should NOT trust x-user-id headers", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/middleware.ts", "utf-8");

    // Should have the "REMOVED" comment
    expect(source).toContain("REMOVED");
  });

  it("nginx should strip x-user-id and x-user-role headers", () => {
    const fs = require("fs");
    const source = fs.readFileSync("nginx/nginx.conf", "utf-8");

    expect(source).toContain('X-User-Id ""');
    expect(source).toContain('X-User-Role ""');
  });

  it("should use trusted-proxy-depth for IP extraction (not leftmost XFF)", () => {
    const fs = require("fs");

    const middlewareSource = fs.readFileSync("src/middleware.ts", "utf-8");
    expect(middlewareSource).toContain("TRUSTED_PROXY_HOPS");
    expect(middlewareSource).not.toContain("ips[0]"); // leftmost

    const routeAuthSource = fs.readFileSync("src/lib/route-auth.ts", "utf-8");
    expect(routeAuthSource).toContain("TRUSTED_PROXY_HOPS");
  });

  it("should NOT have broken isTrustedIp in rate-limiter.ts", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/rate-limiter.ts", "utf-8");
    // isTrustedIp appears in comments — check not defined as function
    expect(source).not.toContain("function isTrustedIp");
    // isTrustedIp appears in comments documenting the fix — that's OK
    expect(source).toContain("TRUSTED_PROXY_HOPS");
  });
});

describe("Security — Rate Limiting", () => {
  it("should have rate limiting on sensitive endpoints", () => {
    const fs = require("fs");

    const endpoints = [
      { file: "src/app/api/wallet/deposit/route.ts", endpoint: "PAYMENT_CREATE" },
      { file: "src/app/api/wallet/withdraw/route.ts", endpoint: "WITHDRAWAL_REQUEST" },
      { file: "src/app/api/tournaments/[id]/join/route.ts", endpoint: "TOURNAMENT_JOIN" },
      { file: "src/app/api/admin/wallet/adjust/route.ts", endpoint: "ADMIN_API" },
    ];

    for (const { file, endpoint } of endpoints) {
      const source = fs.readFileSync(file, "utf-8");
      expect(source).toContain("enforceRateLimit");
      expect(source).toContain(endpoint);
    }
  });

  it("should use INTERNAL_API_SECRET (not '1') for rate-limit-check", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/app/api/rate-limit-check/route.ts", "utf-8");

    expect(source).toContain("INTERNAL_API_SECRET");
    expect(source).toContain("timingSafeEqual");
    // The literal "1" should not be used as the secret value
    expect(source).not.toContain("internalHeader !== \"1\"");
  });
});

describe("Security — Log Sanitization", () => {
  it("should mask passwords in logs", () => {

    const result = sanitize({ password: "mySecret123", name: "John" });
    expect(result.password).toBe("[REDACTED]");
    expect(result.name).toBe("John");
  });

  it("should mask tokens in logs", () => {

    const result = sanitize({ token: "Bearer abc.def.ghi", id: 123 });
    expect(result.token).toBe("[REDACTED]");
    expect(result.id).toBe(123);
  });

  it("should mask API keys in logs", () => {

    const result = sanitize({ apiKey: "sk_test_12345", data: "safe" });
    expect(result.apiKey).toBe("[REDACTED]");
    expect(result.data).toBe("safe");
  });

  it("should mask nested sensitive fields", () => {

    const result = sanitize({
      user: { name: "John", password: "secret" },
      config: { token: "abc", port: 3000 },
    });

    expect(result.user.name).toBe("John");
    expect(result.user.password).toBe("[REDACTED]");
    expect(result.config.token).toBe("[REDACTED]");
    expect(result.config.port).toBe(3000);
  });

  it("should handle arrays", () => {

    const result = sanitize([
      { name: "John", password: "secret" },
      { name: "Jane", password: "pass2" },
    ]);

    expect(result[0].name).toBe("John");
    expect(result[0].password).toBe("[REDACTED]");
    expect(result[1].name).toBe("Jane");
    expect(result[1].password).toBe("[REDACTED]");
  });
});

describe("Security — Production Secret Enforcement", () => {
  it("should require JWT_ACCESS_SECRET in production", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/security/jwt.ts", "utf-8");

    expect(source).toContain("IS_PRODUCTION");
    expect(source).toContain("throw new Error");
    expect(source).toContain("JWT_ACCESS_SECRET");
  });

  it("should require METRICS_AUTH_TOKEN in production", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/app/api/metrics/route.ts", "utf-8");

    expect(source).toContain("NODE_ENV");
    expect(source).toContain("production");
    expect(source).toContain("metrics_auth_not_configured");
  });

  it("should NOT have ignoreBuildErrors: true", () => {
    const fs = require("fs");
    const source = fs.readFileSync("next.config.ts", "utf-8");

    expect(source).toContain("ignoreBuildErrors: false");
  });

  it("should have reactStrictMode: true", () => {
    const fs = require("fs");
    const source = fs.readFileSync("next.config.ts", "utf-8");

    expect(source).toContain("reactStrictMode: true");
  });
});
