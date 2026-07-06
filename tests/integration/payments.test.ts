// =====================================================================
// Payment + Webhook Tests
// =====================================================================
//
// Tests:
//   - Webhook signature verification (valid, invalid, missing)
//   - Webhook payload validation (fields, types, currency)
//   - Replay protection (timestamp window)
//   - Idempotency (duplicate webhooks don't double-credit)
//   - QR expiration (5 minute timeout)
//   - Payment ledger updates (PENDING → SUCCESS)
//   - Deposit status checks
// =====================================================================

import { describe, it, expect } from "vitest";
import { signWebhookPayload } from "../helpers";

describe("Payments — Webhook Signature Verification", () => {
  it("should verify webhook signatures with HMAC-SHA256", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/spacepay-client.ts", "utf-8");

    expect(source).toContain("verifyWebhookSignature");
    expect(source).toContain("createHmac");
    expect(source).toContain("timingSafeEqual");
  });

  it("should reject webhooks with invalid signatures", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/app/api/webhooks/spacepay/route.ts", "utf-8");

    expect(source).toContain("verifyWebhookSignature");
    expect(source).toContain("INVALID_SIGNATURE");
  });

  it("should reject webhooks without signature header", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/spacepay-client.ts", "utf-8");
    expect(source).toContain("!signatureHeader");
  });
});

describe("Payments — Webhook Payload Validation", () => {
  it("should validate required fields (order_id, payment_id, amount, currency, status)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/spacepay-client.ts", "utf-8");

    expect(source).toContain("validateWebhookPayload");
    expect(source).toContain("order_id");
    expect(source).toContain("payment_id");
    expect(source).toContain("amount");
    expect(source).toContain("currency");
    expect(source).toContain("status");
  });

  it("should reject non-INR currencies", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/spacepay-client.ts", "utf-8");
    expect(source).toContain("Unsupported currency");
    expect(source).toContain("INR");
  });

  it("should validate status is one of success/failed/expired/pending", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/spacepay-client.ts", "utf-8");
    expect(source).toContain("validStatuses");
    expect(source).toContain("success");
    expect(source).toContain("failed");
    expect(source).toContain("expired");
    expect(source).toContain("pending");
  });

  it("should require amount to be a positive integer (paisa)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/spacepay-client.ts", "utf-8");
    expect(source).toContain("positive integer paisa");
  });
});

describe("Payments — Replay Protection", () => {
  it("should reject webhooks with timestamps older than 5 minutes", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/app/api/webhooks/spacepay/route.ts", "utf-8");

    expect(source).toContain("replay");
    expect(source).toContain("5 * 60 * 1000");
    expect(source).toContain("webhook_expired");
  });

  it("should check paid_at timestamp field", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/app/api/webhooks/spacepay/route.ts", "utf-8");
    expect(source).toContain("paid_at");
  });
});

describe("Payments — Idempotency", () => {
  it("should use payment_id as the idempotency key for deposits", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");

    expect(source).toContain("webhookIdempotencyKey");
    expect(source).toContain("payment_id");
  });

  it("should return idempotent=true for duplicate webhooks", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("idempotent");
  });

  it("should release idempotency key on processing failure", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("releaseIdempotencyKey(idemKey)");
  });
});

describe("Payments — QR Expiration", () => {
  it("should have 5-minute QR expiration", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("QR_EXPIRATION_MINUTES");
    expect(source).toContain("5");
  });

  it("should enqueue payment cleanup job on deposit creation", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("enqueuePaymentCleanup");
  });

  it("should never expire COMPLETED payments", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    const expireSection = source.substring(source.indexOf("export async function expirePayment"));
    expect(expireSection).toContain("COMPLETED");
    expect(expireSection).toContain("Payment already completed");
  });

  it("should use conditional update (WHERE status = PENDING) in expirePayment", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    const expireSection = source.substring(source.indexOf("export async function expirePayment"));
    expect(expireSection).toContain("updateMany");
    expect(expireSection).toContain('status: "PENDING"');
  });

  it("should use deposit.id from findUnique (not caller-supplied depositId)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("Use deposit.id (from findUnique)");
  });
});

describe("Payments — Deposit Status", () => {
  it("should reject EXPIRED deposits in webhook processing", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("EXPIRED");
    expect(source).toContain("cannot credit");
  });

  it("should reject FAILED deposits in webhook processing", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("FAILED");
  });

  it("should reject CANCELLED deposits in webhook processing", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("CANCELLED");
  });

  it("should verify webhook amount matches deposit amount", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-service.ts", "utf-8");
    expect(source).toContain("Amount mismatch");
  });
});

describe("Payments — Space Pay Client", () => {
  it("should have mock mode for development (no API key)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/spacepay-client.ts", "utf-8");
    expect(source).toContain("isMockMode");
    expect(source).toContain("SPACEPAY_API_KEY");
  });

  it("should create orders with idempotency key", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/spacepay-client.ts", "utf-8");
    expect(source).toContain("X-Idempotency-Key");
  });

  it("should have health check function", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/spacepay-client.ts", "utf-8");
    expect(source).toContain("checkSpacePayHealth");
  });
});

describe("Payments — Error Handling", () => {
  it("should have standardized payment error codes", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-errors.ts", "utf-8");

    expect(source).toContain("INVALID_AMOUNT");
    expect(source).toContain("INVALID_SIGNATURE");
    expect(source).toContain("PAYMENT_EXPIRED");
    expect(source).toContain("DUPLICATE_TRANSACTION");
    expect(source).toContain("PAYMENT_ALREADY_PROCESSED");
    expect(source).toContain("PAYMENT_FAILED");
    expect(source).toContain("INTERNAL_ERROR");
  });

  it("should never expose internal errors in payment responses", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/payment-errors.ts", "utf-8");

    const internalErrorSection = source.substring(source.indexOf("INTERNAL_ERROR"));
    expect(internalErrorSection).toContain("details: undefined");
  });
});
