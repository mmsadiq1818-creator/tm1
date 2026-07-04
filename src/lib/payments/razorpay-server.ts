// ============================================================
// Razorpay Server-Side Client (DEPOSITS)
// Used for: creating orders, verifying payment signatures
// NEVER expose keys to the client — this file is server-only.
// ============================================================

import "server-only";
import Razorpay from "razorpay";

const KEY_ID = process.env.RAZORPAY_KEY_ID;
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

if (!KEY_ID || !KEY_SECRET) {
  // Don't throw at module load (build would fail). Throw when accessed.
  console.warn(
    "[razorpay] RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set. " +
      "Deposits will fail until you add them to .env.local. See .env.example.",
  );
}

let _instance: Razorpay | null = null;

export function getRazorpay(): Razorpay {
  if (!KEY_ID || !KEY_SECRET) {
    throw new Error(
      "Razorpay keys not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.local",
    );
  }
  if (!_instance) {
    _instance = new Razorpay({
      key_id: KEY_ID,
      key_secret: KEY_SECRET,
    });
  }
  return _instance;
}

/**
 * Create a Razorpay order for a deposit.
 * The order_id is passed to the client-side Razorpay Checkout,
 * which the user pays. After payment, the client verifies the signature.
 */
export async function createDepositOrder(params: {
  amount: number; // in rupees (we convert to paise)
  userId: string;
  userName: string;
  userEmail: string;
  userPhone?: string;
}): Promise<{
  success: boolean;
  orderId?: string;
  amount?: number; // in paise
  currency?: string;
  error?: string;
}> {
  try {
    const rzp = getRazorpay();
    const amountPaise = Math.round(params.amount * 100); // Razorpay uses paise
    const order = await rzp.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `dep_${params.userId}_${Date.now()}`,
      notes: {
        userId: params.userId,
        userName: params.userName,
        type: "deposit",
      },
    });
    return {
      success: true,
      orderId: order.id,
      amount: amountPaise,
      currency: "INR",
    };
  } catch (err: any) {
    console.error("[razorpay] createDepositOrder failed:", err);
    return { success: false, error: err?.error?.description || err?.message || "Unknown error" };
  }
}

/**
 * Verify the payment signature returned by Razorpay Checkout.
 * This proves the user actually paid (not a spoofed callback).
 * Uses HMAC-SHA256(order_id + "|" + payment_id, key_secret).
 */
export function verifyPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  try {
    if (!KEY_SECRET) return false;
    const body = `${params.orderId}|${params.paymentId}`;
    const crypto = require("crypto");
    const expected = crypto
      .createHmac("sha256", KEY_SECRET)
      .update(body)
      .digest("hex");
    // Timing-safe comparison
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(params.signature, "hex"),
    );
  } catch (err) {
    console.error("[razorpay] signature verification failed:", err);
    return false;
  }
}

/**
 * Verify webhook signature — proves an incoming webhook event is genuinely from Razorpay.
 * Uses HMAC-SHA256(rawRequestBody, webhook_secret).
 */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string,
): boolean {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
      console.warn("[razorpay] RAZORPAY_WEBHOOK_SECRET not set — webhook verification skipped");
      return false;
    }
    const crypto = require("crypto");
    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(signature, "hex"),
    );
  } catch (err) {
    console.error("[razorpay] webhook signature verification failed:", err);
    return false;
  }
}

export function isRazorpayConfigured(): boolean {
  return !!(KEY_ID && KEY_SECRET);
}

export function getRazorpayKeyId(): string {
  // Public key ID — safe to expose to client for Checkout init
  return KEY_ID || "";
}
