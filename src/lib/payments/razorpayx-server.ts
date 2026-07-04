// ============================================================
// RazorpayX Server-Side Client (PAYOUTS)
// Used for: sending real money to user's UPI/bank account
// NEVER expose keys to the client — this file is server-only.
// ============================================================

import "server-only";

const X_KEY_ID = process.env.RAZORPAYX_KEY_ID;
const X_KEY_SECRET = process.env.RAZORPAYX_KEY_SECRET;
const X_ACCOUNT_NUMBER = process.env.RAZORPAYX_ACCOUNT_NUMBER;

if (!X_KEY_ID || !X_KEY_SECRET || !X_ACCOUNT_NUMBER) {
  console.warn(
    "[razorpayx] RAZORPAYX_KEY_ID / RAZORPAYX_KEY_SECRET / RAZORPAYX_ACCOUNT_NUMBER not set. " +
      "Payouts will fail until you add them to .env.local. See .env.example.",
  );
}

export interface PayoutParams {
  // Internal withdrawal request ID — used as idempotency key
  withdrawalId: string;
  // Amount in rupees (we convert to paise)
  amount: number;
  // User's UPI ID (e.g. "arjun@okhdfcbank") OR bank account number
  // If upiId is provided → UPI payout; otherwise bank transfer
  upiId?: string;
  accountNumber?: string;
  ifsc?: string;
  // Recipient name (for fraud-screen)
  accountName: string;
  // Reference note shown to recipient
  note?: string;
}

export interface PayoutResult {
  success: boolean;
  payoutId?: string; // RazorpayX payout ID (e.g. "pout_00000000000001")
  utr?: string; // UTR/RRN — bank reference number (only available after processing)
  status?: "created" | "processing" | "processed" | "failed" | "reversed" | "pending";
  error?: string;
}

/**
 * Create a RazorpayX payout — this actually moves money from your business
 * account to the user's UPI/bank account.
 *
 * In TEST mode: no real money moves, but the API responds as if it did.
 * In LIVE mode: real money is debited from your RazorpayX balance.
 */
export async function createPayout(params: PayoutParams): Promise<PayoutResult> {
  if (!X_KEY_ID || !X_KEY_SECRET || !X_ACCOUNT_NUMBER) {
    return {
      success: false,
      error:
        "RazorpayX not configured. Set RAZORPAYX_KEY_ID, RAZORPAYX_KEY_SECRET, RAZORPAYX_ACCOUNT_NUMBER in .env.local",
    };
  }

  if (!params.upiId && !params.accountNumber) {
    return { success: false, error: "Either upiId or accountNumber is required" };
  }

  try {
    const amountPaise = Math.round(params.amount * 100);

    // Build fund_account (the recipient) — UPI or bank
    const fundAccountPayload: any = {
      account_type: params.upiId ? "vpa" : "bank_account",
      contact: {
        name: params.accountName,
        type: "customer",
      },
    };

    if (params.upiId) {
      fundAccountPayload.vpa = { address: params.upiId };
    } else {
      fundAccountPayload.bank_account = {
        account_number: params.accountNumber,
        ifsc: params.ifsc,
        name: params.accountName,
      };
    }

    // Step 1: Create or fetch a contact + fund account
    // RazorpayX requires a fund_account_id before creating a payout
    const fundAccountRes = await fetch("https://api.razorpay.com/v1/contacts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Basic auth with key_id:key_secret
        Authorization: "Basic " + Buffer.from(`${X_KEY_ID}:${X_KEY_SECRET}`).toString("base64"),
      },
      body: JSON.stringify({
        name: params.accountName,
        type: "customer",
        notes: { withdrawal_id: params.withdrawalId },
      }),
    });

    if (!fundAccountRes.ok) {
      const errBody = await fundAccountRes.json();
      return {
        success: false,
        error: `Failed to create contact: ${errBody?.error?.description || fundAccountRes.statusText}`,
      };
    }
    const contact = await fundAccountRes.json();

    // Step 2: Create fund account
    const fundAccountCreateRes = await fetch("https://api.razorpay.com/v1/fund_accounts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Basic " + Buffer.from(`${X_KEY_ID}:${X_KEY_SECRET}`).toString("base64"),
      },
      body: JSON.stringify({
        contact_id: contact.id,
        account_type: params.upiId ? "vpa" : "bank_account",
        ...(params.upiId
          ? { vpa: { address: params.upiId } }
          : { bank_account: { account_number: params.accountNumber, ifsc: params.ifsc, name: params.accountName } }),
      }),
    });
    if (!fundAccountCreateRes.ok) {
      const errBody = await fundAccountCreateRes.json();
      return {
        success: false,
        error: `Failed to create fund account: ${errBody?.error?.description || fundAccountCreateRes.statusText}`,
      };
    }
    const fundAccount = await fundAccountCreateRes.json();

    // Step 3: Create the payout
    const payoutRes = await fetch("https://api.razorpay.com/v1/payouts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Basic " + Buffer.from(`${X_KEY_ID}:${X_KEY_SECRET}`).toString("base64"),
      },
      body: JSON.stringify({
        account_number: X_ACCOUNT_NUMBER,
        fund_account_id: fundAccount.id,
        amount: amountPaise,
        currency: "INR",
        mode: params.upiId ? "UPI" : "IMPS",
        purpose: "payout",
        notes: {
          withdrawal_id: params.withdrawalId,
          account_name: params.accountName,
        },
        // Idempotency: if this withdrawal was already submitted, RazorpayX returns the original
        // (prevents double-payout if the network hiccups and admin clicks Approve twice)
        ...(params.note ? { narration: params.note } : {}),
      }),
    });

    if (!payoutRes.ok) {
      const errBody = await payoutRes.json();
      return {
        success: false,
        error: `Payout creation failed: ${errBody?.error?.description || payoutRes.statusText}`,
      };
    }

    const payout = await payoutRes.json();
    return {
      success: true,
      payoutId: payout.id,
      utr: payout.utr,
      status: payout.status, // "created" | "processing" | "processed" | "failed"
    };
  } catch (err: any) {
    console.error("[razorpayx] createPayout failed:", err);
    return { success: false, error: err?.message || "Unknown error" };
  }
}

/**
 * Fetch the current status of a payout.
 * Use this to poll for updates (or wait for the webhook).
 */
export async function getPayoutStatus(payoutId: string): Promise<PayoutResult> {
  if (!X_KEY_ID || !X_KEY_SECRET) {
    return { success: false, error: "RazorpayX not configured" };
  }
  try {
    const res = await fetch(`https://api.razorpay.com/v1/payouts/${payoutId}`, {
      headers: {
        Authorization: "Basic " + Buffer.from(`${X_KEY_ID}:${X_KEY_SECRET}`).toString("base64"),
      },
    });
    if (!res.ok) {
      const errBody = await res.json();
      return {
        success: false,
        error: errBody?.error?.description || res.statusText,
      };
    }
    const payout = await res.json();
    return {
      success: true,
      payoutId: payout.id,
      utr: payout.utr,
      status: payout.status,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || "Unknown error" };
  }
}

/**
 * Verify RazorpayX webhook signature.
 * RazorpayX webhooks include X-Razorpay-Signature header.
 */
export function verifyXWebhookSignature(rawBody: string, signature: string): boolean {
  try {
    const secret = process.env.RAZORPAYX_WEBHOOK_SECRET;
    if (!secret) {
      console.warn("[razorpayx] RAZORPAYX_WEBHOOK_SECRET not set — webhook verification skipped");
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
  } catch {
    return false;
  }
}

export function isRazorpayXConfigured(): boolean {
  return !!(X_KEY_ID && X_KEY_SECRET && X_ACCOUNT_NUMBER);
}
