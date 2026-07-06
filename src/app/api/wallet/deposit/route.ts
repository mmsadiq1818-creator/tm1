// =====================================================================
// POST /api/wallet/deposit — create a payment request (QR code)
// =====================================================================
//
// Body: { "amount": 500, "nonce": "client-generated-uuid" }
//
// Returns (standardized per spec):
//   200 — { success, depositId, paymentReference, qrCodeData, expiresAt }
//   400 — INVALID_AMOUNT
//   401 — unauthorized
//   429 — RATE_LIMITED
//   500 — INTERNAL_ERROR
//
// The client NEVER decides payment success. Coins are only credited
// when Space Pay sends a verified webhook to /api/webhooks/spacepay.
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAuth, buildOperationContext } from "@/lib/route-auth";
import { createPaymentRequest } from "@/lib/payment-service";
import { PaymentErrors, paymentErrorResponse, paymentSuccessResponse } from "@/lib/payment-errors";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await extractAuth(req);
  const authCheck = requireAuth(auth);
  if (authCheck) return authCheck;

  // Rate limit: 10 deposit attempts per minute for authenticated users
  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.PAYMENT_CREATE,
  });
  if (!rl.allowed) return rl.response!;

  // Parse body
  let body: { amount?: number; nonce?: string };
  try {
    body = await req.json();
  } catch {
    return paymentErrorResponse(PaymentErrors.INVALID_AMOUNT({
      reason: "invalid_json",
    }));
  }

  const { amount, nonce } = body;
  if (!amount || typeof amount !== "number" || amount <= 0) {
    return paymentErrorResponse(PaymentErrors.INVALID_AMOUNT());
  }
  if (!nonce || typeof nonce !== "string") {
    return paymentErrorResponse(PaymentErrors.INVALID_AMOUNT({
      reason: "missing_nonce",
    }));
  }

  const result = await createPaymentRequest({
    userId: auth.userId!,
    amountRupees: amount,
    clientNonce: nonce,
  });

  if (!result.success) {
    // Map to standardized error
    if (result.error?.includes("Minimum") || result.error?.includes("Maximum")) {
      return paymentErrorResponse(PaymentErrors.INVALID_AMOUNT({ reason: result.error }));
    }
    return paymentErrorResponse(PaymentErrors.INTERNAL_ERROR());
  }

  return paymentSuccessResponse({
    depositId: result.depositId,
    paymentReference: result.paymentReference,
    qrCodeData: result.qrCodeData,
    expiresAt: result.expiresAt,
  }, 201);
}
