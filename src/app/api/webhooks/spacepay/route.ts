// =====================================================================
// POST /api/webhooks/spacepay — Space Pay webhook receiver
// =====================================================================
//
// Receives payment status updates from Space Pay. This is the ONLY
// path that can credit coins — client requests never credit.
//
// Security:
//   1. Signature verification (HMAC-SHA256, timingSafeEqual)
//   2. Payload validation (order_id, payment_id, amount, currency, status)
//   3. Replay protection (timestamp must be within 5 minutes)
//   4. Amount verification (webhook amount must match deposit amount)
//   5. Idempotency (duplicate webhooks don't double-credit)
//
// Responses (standardized per spec):
//   200 — webhook processed (or idempotent duplicate)
//   400 — invalid payload
//   401 — invalid signature
//   500 — internal error (generic message, details logged server-side)
// =====================================================================

import { NextResponse } from "next/server";
import {
  verifyWebhookSignature,
  validateWebhookPayload,
} from "@/lib/spacepay-client";
import { processWebhookPayment } from "@/lib/payment-service";
import { PaymentErrors, paymentErrorResponse } from "@/lib/payment-errors";
import { serverLogger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-spacepay-signature");

  // ---- 1. Verify signature ----
  if (!verifyWebhookSignature(rawBody, signature)) {
    serverLogger.warn("spacepay_webhook_signature_failed", {
      hasSignature: !!signature,
    });
    return paymentErrorResponse(PaymentErrors.INVALID_SIGNATURE());
  }

  // ---- 2. Parse + validate payload ----
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    serverLogger.warn("spacepay_webhook_invalid_json", {});
    return paymentErrorResponse(PaymentErrors.INVALID_PAYMENT_REFERENCE({
      reason: "invalid_json",
    }));
  }

  const validation = validateWebhookPayload(parsed);
  if (!validation.valid || !validation.payload) {
    serverLogger.warn("spacepay_webhook_invalid_payload", {
      error: validation.error,
    });
    return paymentErrorResponse(PaymentErrors.INVALID_PAYMENT_REFERENCE({
      reason: validation.error,
    }));
  }

  const payload = validation.payload;

  // CRITICAL FIX: Replay protection — reject webhooks older than 5 minutes
  const webhookTimestamp = payload.data.paid_at || (parsed as any)?.timestamp;
  if (webhookTimestamp) {
    const webhookTime = new Date(webhookTimestamp).getTime();
    if (isNaN(webhookTime) || Math.abs(Date.now() - webhookTime) > 5 * 60 * 1000) {
      serverLogger.warn("spacepay_webhook_replay_rejected", {
        timestamp: webhookTimestamp,
      });
      return NextResponse.json(
        { error: "webhook_expired", message: "Webhook timestamp outside replay window" },
        { status: 401 },
      );
    }
  }

  serverLogger.info("spacepay_webhook_received", {
    event: payload.event,
    orderId: payload.data.order_id,
    paymentId: payload.data.payment_id,
    status: payload.data.status,
  });

  // ---- 3. Process the payment ----
  try {
    const result = await processWebhookPayment({
      payload,
      webhookSignature: signature!,
    });

    if (!result.success) {
      // Check for specific error types
      if (result.error?.includes("not found")) {
        return paymentErrorResponse(PaymentErrors.PAYMENT_NOT_FOUND({
          orderId: payload.data.order_id,
        }));
      }
      if (result.error?.includes("Amount mismatch")) {
        return paymentErrorResponse(PaymentErrors.INVALID_AMOUNT({
          reason: result.error,
        }));
      }
      if (result.error?.includes("Already processed")) {
        return paymentErrorResponse(PaymentErrors.PAYMENT_ALREADY_PROCESSED({
          paymentId: payload.data.payment_id,
        }));
      }
      // Generic payment failure
      return paymentErrorResponse(PaymentErrors.PAYMENT_FAILED({
        reason: result.error,
      }));
    }

    // Success — return 200 (Space Pay expects 200 to stop retrying)
    return NextResponse.json({
      success: true,
      idempotent: result.idempotent ?? false,
      depositId: result.depositId,
      amountCredited: result.amountCredited,
    });
  } catch (err: any) {
    // NEVER expose internal error details to the client
    serverLogger.error("spacepay_webhook_internal_error", {
      orderId: payload.data.order_id,
      message: err.message,
      stack: err.stack,
    });
    return paymentErrorResponse(PaymentErrors.INTERNAL_ERROR());
  }
}

// Disallow GET
export async function GET() {
  return NextResponse.json(
    { error: "method_not_allowed" },
    { status: 405 },
  );
}
