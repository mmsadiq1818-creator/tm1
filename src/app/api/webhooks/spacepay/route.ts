// =====================================================================
// Space Pay Webhook Handler
// =====================================================================
//
// Receives payment status updates from Space Pay and credits the user's
// wallet ONLY after verifying the webhook signature.
//
// Security:
//   - Signature verification via HMAC-SHA256 using SPACEPAY_WEBHOOK_SECRET
//   - Idempotent — duplicate webhook deliveries are deduped via the
//     Space Pay payment ID (see wallet-service.creditDeposit)
//   - Never trusts client requests — only webhooks from Space Pay's
//     signed payload can credit coins
//
// Expected Space Pay webhook payload:
//   {
//     "event": "payment.success",
//     "data": {
//       "order_id": "SP-...",
//       "payment_id": "PAY-...",
//       "amount": 50000,  // paisa
//       "status": "success",
//       "signature": "..."
//     }
//   }
//
// Response:
//   200 OK — webhook processed (or deduped)
//   400 Bad Request — invalid payload
//   401 Unauthorized — signature verification failed
//   500 Internal Server Error — processing failed (Space Pay will retry)
// =====================================================================

import { NextResponse } from "next/server";
import crypto from "crypto";
import { creditDeposit } from "@/lib/wallet-service";
import { serverLogger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------
// Signature verification
// ---------------------------------------------------------------------

/**
 * Verify the Space Pay webhook signature.
 *
 * Space Pay signs the webhook by computing HMAC-SHA256 of the raw
 * request body with the shared secret, then sending the hex digest in
 * the `X-SpacePay-Signature` header.
 *
 * We use `crypto.timingSafeEqual` to prevent timing attacks.
 */
function verifySignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = process.env.SPACEPAY_WEBHOOK_SECRET;
  if (!secret) {
    serverLogger.error("spacepay_webhook_secret_missing", {});
    return false;
  }
  if (!signatureHeader) return false;

  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

  // Both must be the same length for timingSafeEqual
  if (expected.length !== signatureHeader.length) return false;

  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------
// POST /api/webhooks/spacepay
// ---------------------------------------------------------------------

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-spacepay-signature");

  // 1. Verify signature
  if (!verifySignature(rawBody, signature)) {
    serverLogger.warn("spacepay_webhook_signature_failed", {
      hasSignature: !!signature,
    });
    return NextResponse.json(
      { error: "invalid_signature" },
      { status: 401 },
    );
  }

  // 2. Parse payload
  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    serverLogger.warn("spacepay_webhook_invalid_json", {});
    return NextResponse.json(
      { error: "invalid_json" },
      { status: 400 },
    );
  }

  const { event, data } = payload;
  if (!event || !data) {
    return NextResponse.json(
      { error: "missing_event_or_data" },
      { status: 400 },
    );
  }

  serverLogger.info("spacepay_webhook_received", {
    event,
    orderId: data.order_id,
    paymentId: data.payment_id,
  });

  // 3. Handle the event
  if (event === "payment.success") {
    // Credit the user's wallet
    const result = await creditDeposit({
      spacePayPaymentId: data.payment_id,
      spacePayOrderId: data.order_id,
      webhookSignature: signature!,
      ctx: {
        ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
        userAgent: req.headers.get("user-agent"),
        deviceInfo: {
          source: "spacepay_webhook",
          event,
        },
      },
    });

    if (!result.success && result.error !== "Already completed (idempotent)") {
      serverLogger.error("spacepay_webhook_credit_failed", {
        orderId: data.order_id,
        error: result.error,
      });
      // Return 500 so Space Pay retries
      return NextResponse.json(
        { error: "credit_failed", message: result.error },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true, idempotent: result.error === "Already completed (idempotent)" });
  }

  if (event === "payment.failed") {
    // Mark the deposit as failed (no wallet credit)
    // TODO: implement markDepositFailed in wallet-service
    serverLogger.info("spacepay_payment_failed", {
      orderId: data.order_id,
    });
    return NextResponse.json({ ok: true });
  }

  if (event === "payment.expired") {
    serverLogger.info("spacepay_payment_expired", {
      orderId: data.order_id,
    });
    return NextResponse.json({ ok: true });
  }

  // Unknown event — acknowledge so Space Pay doesn't retry
  serverLogger.warn("spacepay_webhook_unknown_event", { event });
  return NextResponse.json({ ok: true, ignored: true });
}

// Disallow GET
export async function GET() {
  return NextResponse.json({ error: "method_not_allowed" }, { status: 405 });
}
