"use client";

import { genId } from "./utils";

/**
 * SpacePay webhook signature verification simulator.
 *
 * Real implementation would use Node.js `crypto` module on the server:
 *   const hmac = crypto.createHmac("sha256", SPACEPAY_SECRET_KEY).update(rawBody).digest("hex");
 *   const isValid = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(received));
 *
 * In the browser we use the Web Crypto API (subtle.digest) to demonstrate the same flow.
 */

export interface WebhookPayload {
  orderId: string;
  status: "success" | "failed";
  amount: number; // in paise (₹1 = 100 paise)
  utr: string;
  transactionId: string;
  currency: "INR";
  timestamp: number;
}

export interface StoredOrder {
  orderId: string;
  amountRupees: number;
  userId: string;
  status: "created" | "pending" | "success" | "failed";
  createdAt: string;
}

export interface VerificationResult {
  step: number;
  name: string;
  status: "pass" | "fail" | "info";
  detail: string;
  durationMs: number;
}

export interface WebhookSimulationResult {
  payload: WebhookPayload;
  rawBody: string;
  expectedSignature: string;
  receivedSignature: string;
  signatureValid: boolean;
  amountMatches: boolean;
  isDuplicate: boolean;
  results: VerificationResult[];
  finalStatus: "credited" | "rejected" | "duplicate";
  newBalance?: number;
}

const SPACEPAY_SECRET = "spacepay_webhook_secret_demo_2026";

/**
 * Generate HMAC-SHA256 signature for the payload using Web Crypto API.
 * Mirrors the server-side: HMAC-SHA256(rawBody, SECRET).
 */
async function computeHmacSha256(rawBody: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(rawBody));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Constant-time string comparison (simulates crypto.timingSafeEqual).
 * Compares two hex strings of equal length without short-circuiting.
 */
function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/**
 * Run the full webhook verification flow.
 * Steps (in order, matching the spec):
 * 1. Compute expected HMAC signature
 * 2. timingSafeEqual compare with received signature (BEFORE any DB read)
 * 3. Parse the raw body
 * 4. Find the stored order
 * 5. Check if already success (idempotency)
 * 6. Cross-verify amount (paise/100 must match stored rupees ±0.01)
 * 7. If success: update order, credit wallet, send notification
 * 8. If failed: update order, notify user
 */
export async function simulateWebhookVerification(
  order: StoredOrder,
  payload: WebhookPayload,
  options: {
    tamperSignature?: boolean;
    tamperAmount?: boolean;
    alreadySuccess?: boolean;
    userBalanceBefore?: number;
  } = {},
): Promise<WebhookSimulationResult> {
  const results: VerificationResult[] = [];
  const rawBody = JSON.stringify(payload);
  const startTime = performance.now();

  // Step 1: Compute expected HMAC
  const expectedSig = await computeHmacSha256(rawBody, SPACEPAY_SECRET);
  let receivedSig = expectedSig;
  if (options.tamperSignature) {
    // Flip one character to simulate tampering
    receivedSig = "x" + expectedSig.slice(1);
  }
  results.push({
    step: 1,
    name: "Compute Expected HMAC-SHA256",
    status: "info",
    detail: `HMAC-SHA256(rawBody, SECRET) = ${expectedSig.slice(0, 32)}...`,
    durationMs: Math.round(performance.now() - startTime),
  });

  // Step 2: timingSafeEqual BEFORE any DB read (security critical)
  const t0 = performance.now();
  const sigValid = timingSafeEqualHex(expectedSig, receivedSig);
  results.push({
    step: 2,
    name: "Verify Signature (timingSafeEqual)",
    status: sigValid ? "pass" : "fail",
    detail: sigValid
      ? "Signatures match — request is authentic"
      : `Signature mismatch — got ${receivedSig.slice(0, 16)}..., expected ${expectedSig.slice(0, 16)}...`,
    durationMs: Math.round(performance.now() - t0),
  });

  if (!sigValid) {
    return {
      payload,
      rawBody,
      expectedSignature: expectedSig,
      receivedSignature: receivedSig,
      signatureValid: false,
      amountMatches: false,
      isDuplicate: false,
      results,
      finalStatus: "rejected",
    };
  }

  // Step 3: Parse raw body (already done — JSON.parse)
  results.push({
    step: 3,
    name: "Parse Webhook Body",
    status: "pass",
    detail: `orderId=${payload.orderId}, status=${payload.status}, amount=${payload.amount} paise`,
    durationMs: 0,
  });

  // Step 4: Find stored order
  const t1 = performance.now();
  const foundOrder = order; // in real impl: await Payment.findOne({ orderId })
  results.push({
    step: 4,
    name: "Find Stored Order",
    status: "pass",
    detail: `Found order ${foundOrder.orderId} for user ${foundOrder.userId} · amount ₹${foundOrder.amountRupees}`,
    durationMs: Math.round(performance.now() - t1),
  });

  // Step 5: Idempotency check
  const t2 = performance.now();
  const isDuplicate = options.alreadySuccess || foundOrder.status === "success";
  results.push({
    step: 5,
    name: "Idempotency Check",
    status: isDuplicate ? "info" : "pass",
    detail: isDuplicate
      ? `Order already marked success — return without re-crediting (idempotent)`
      : "Order status is 'pending' — proceed with credit",
    durationMs: Math.round(performance.now() - t2),
  });

  if (isDuplicate) {
    return {
      payload,
      rawBody,
      expectedSignature: expectedSig,
      receivedSignature: receivedSig,
      signatureValid: true,
      amountMatches: true,
      isDuplicate: true,
      results,
      finalStatus: "duplicate",
    };
  }

  // Step 6: Amount cross-verification (paise/100 must match stored rupees ±0.01)
  const t3 = performance.now();
  const amountRupees = payload.amount / 100;
  const storedRupees = foundOrder.amountRupees;
  const diff = Math.abs(amountRupees - storedRupees);
  const amountMatches = diff <= 0.01 && !options.tamperAmount;
  results.push({
    step: 6,
    name: "Cross-verify Amount",
    status: amountMatches ? "pass" : "fail",
    detail: amountMatches
      ? `Webhook ₹${amountRupees.toFixed(2)} matches stored ₹${storedRupees.toFixed(2)} (diff ₹${diff.toFixed(4)})`
      : `Amount mismatch — webhook ₹${amountRupees.toFixed(2)} ≠ stored ₹${storedRupees.toFixed(2)} (diff ₹${diff.toFixed(4)})`,
    durationMs: Math.round(performance.now() - t3),
  });

  if (!amountMatches) {
    return {
      payload,
      rawBody,
      expectedSignature: expectedSig,
      receivedSignature: receivedSig,
      signatureValid: true,
      amountMatches: false,
      isDuplicate: false,
      results,
      finalStatus: "rejected",
    };
  }

  // Step 7: Credit wallet (or step 8 for failed)
  const t4 = performance.now();
  if (payload.status === "success") {
    const newBalance = (options.userBalanceBefore ?? 0) + storedRupees;
    results.push({
      step: 7,
      name: "Credit User Wallet (MongoDB session)",
      status: "pass",
      detail: `Credited ₹${storedRupees} to user ${foundOrder.userId} · balance ₹${options.userBalanceBefore ?? 0} → ₹${newBalance}`,
      durationMs: Math.round(performance.now() - t4),
    });
    results.push({
      step: 8,
      name: "Send Notification + Audit Log",
      status: "pass",
      detail: `Notification "Deposit Successful" queued · AuditLog entry created · Socket.io emit wallet:credited`,
      durationMs: 0,
    });
    return {
      payload,
      rawBody,
      expectedSignature: expectedSig,
      receivedSignature: receivedSig,
      signatureValid: true,
      amountMatches: true,
      isDuplicate: false,
      results,
      finalStatus: "credited",
      newBalance,
    };
  } else {
    results.push({
      step: 7,
      name: "Mark Payment Failed",
      status: "info",
      detail: `Payment marked as failed · User notified · No wallet credit`,
      durationMs: Math.round(performance.now() - t4),
    });
    return {
      payload,
      rawBody,
      expectedSignature: expectedSig,
      receivedSignature: receivedSig,
      signatureValid: true,
      amountMatches: true,
      isDuplicate: false,
      results,
      finalStatus: "rejected",
    };
  }
}

/**
 * Create a sample stored order for the simulator.
 */
export function createSampleOrder(userBalanceBefore: number = 1250): {
  order: StoredOrder;
  payload: WebhookPayload;
  userBalanceBefore: number;
} {
  const orderId = `ORD_${Date.now().toString(36).toUpperCase()}`;
  const amountRupees = 500;
  const order: StoredOrder = {
    orderId,
    amountRupees,
    userId: "u1",
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  const payload: WebhookPayload = {
    orderId,
    status: "success",
    amount: amountRupees * 100, // paise
    utr: Math.floor(Math.random() * 9000000 + 1000000).toString(),
    transactionId: genId("txn"),
    currency: "INR",
    timestamp: Date.now(),
  };
  return { order, payload, userBalanceBefore };
}

export const SPACEPAY_SECRET_DISPLAY = SPACEPAY_SECRET;
