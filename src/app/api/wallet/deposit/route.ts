// =====================================================================
// POST /api/wallet/deposit — create a pending deposit + QR code
// =====================================================================
//
// Body: { "amount": 500, "nonce": "client-generated-uuid" }
//
// Returns:
//   {
//     "success": true,
//     "depositId": "...",
//     "spacePayOrderId": "SP-...",
//     "qrCodeData": "spacepay://pay?order=SP-...&amount=500"
//   }
//
// The user then completes payment via Space Pay using the QR code.
// When Space Pay confirms payment, it calls POST /api/webhooks/spacepay
// which credits the wallet (see wallet-service.creditDeposit).
//
// Coins are NEVER credited based on this request — only the webhook
// can credit coins after signature verification.
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAuth, buildOperationContext } from "@/lib/route-auth";
import { createDepositRequest } from "@/lib/wallet-service";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = extractAuth(req);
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
    return NextResponse.json(
      { error: "invalid_json", message: "Request body must be valid JSON" },
      { status: 400 },
    );
  }

  const { amount, nonce } = body;
  if (!amount || typeof amount !== "number" || amount <= 0) {
    return NextResponse.json(
      { error: "invalid_amount", message: "Amount must be a positive number" },
      { status: 400 },
    );
  }
  if (!nonce || typeof nonce !== "string") {
    return NextResponse.json(
      { error: "missing_nonce", message: "Client nonce required for idempotency" },
      { status: 400 },
    );
  }

  const result = await createDepositRequest({
    userId: auth.userId!,
    amountRupees: amount,
    clientNonce: nonce,
    ctx: buildOperationContext(req),
  });

  if (!result.success) {
    return NextResponse.json(
      { error: "deposit_failed", message: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json(result, { status: 201 });
}
