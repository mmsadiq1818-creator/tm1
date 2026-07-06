// =====================================================================
// POST /api/admin/wallet/adjust — admin credits or debits a user's wallet
// =====================================================================
//
// Body:
//   {
//     "userId": "target-user-id",
//     "amount": 500,                // positive number (rupees)
//     "direction": "credit",        // "credit" | "debit"
//     "reason": "Bonus for tournament win dispute",
//     "nonce": "admin-client-uuid"
//   }
//
// Returns:
//   {
//     "success": true,
//     "ledgerEntryId": "...",
//     "newWallet": { "availableCoins": 1000, ... }
//   }
//
// Workflow (inside one SERIALIZABLE txn):
//   1. Locks the target wallet row
//   2. Credits or debits available coins (checks sufficient balance for debit)
//   3. Appends immutable ledger entry (ADMIN_ADJUSTMENT)
//   4. Appends immutable audit log (with adminId, reason, IP, device)
//   5. Verifies wallet consistency
//   6. Notifies the user
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin, buildOperationContext } from "@/lib/route-auth";
import { adminAdjustWallet } from "@/lib/wallet-service";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await extractAuth(req);
  const adminCheck = requireAdmin(auth);
  if (adminCheck) return adminCheck;

  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.ADMIN_API,
  });
  if (!rl.allowed) return rl.response!;

  let body: {
    userId?: string;
    amount?: number;
    direction?: "credit" | "debit";
    reason?: string;
    nonce?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "Request body must be valid JSON" },
      { status: 400 },
    );
  }

  const { userId, amount, direction, reason, nonce } = body;
  if (!userId || typeof userId !== "string") {
    return NextResponse.json(
      { error: "invalid_user_id", message: "Target user ID required" },
      { status: 400 },
    );
  }
  if (!amount || typeof amount !== "number" || amount <= 0) {
    return NextResponse.json(
      { error: "invalid_amount", message: "Amount must be a positive number" },
      { status: 400 },
    );
  }
  if (direction !== "credit" && direction !== "debit") {
    return NextResponse.json(
      { error: "invalid_direction", message: "Direction must be 'credit' or 'debit'" },
      { status: 400 },
    );
  }
  if (!reason?.trim()) {
    return NextResponse.json(
      { error: "missing_reason", message: "Reason required for audit log" },
      { status: 400 },
    );
  }
  if (!nonce || typeof nonce !== "string") {
    return NextResponse.json(
      { error: "missing_nonce", message: "Client nonce required for idempotency" },
      { status: 400 },
    );
  }

  const result = await adminAdjustWallet({
    userId,
    adminId: auth.userId!,
    amountRupees: amount,
    direction,
    reason: reason.trim(),
    clientNonce: nonce,
    ctx: buildOperationContext(req),
  });

  if (!result.success) {
    return NextResponse.json(
      { error: "adjust_failed", message: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json(result);
}
