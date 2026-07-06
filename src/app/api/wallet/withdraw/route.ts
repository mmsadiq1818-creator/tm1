// =====================================================================
// POST /api/wallet/withdraw — request a withdrawal
// =====================================================================
//
// Body:
//   {
//     "amount": 500,
//     "upiId": "user@okhdfcbank",
//     "accountName": "Arjun Sharma",
//     "nonce": "client-generated-uuid"
//   }
//
// Returns:
//   {
//     "success": true,
//     "withdrawalId": "...",
//     "newWallet": { "availableCoins": 0, "heldCoins": 500, ... }
//   }
//
// Workflow:
//   1. Validates user, wallet, sufficient available coins, amount rules
//   2. Moves coins: available → held (inside SERIALIZABLE txn)
//   3. Creates Withdrawal record (status = PENDING)
//   4. Appends immutable ledger entry + audit log
//   5. Verifies wallet consistency
//   6. Notifies the user
//
// The withdrawal then waits for admin approval (POST /api/admin/withdrawals/:id/approve)
// or rejection (POST /api/admin/withdrawals/:id/reject).
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAuth, buildOperationContext } from "@/lib/route-auth";
import { requestWithdrawal } from "@/lib/wallet-service";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await extractAuth(req);
  const authCheck = requireAuth(auth);
  if (authCheck) return authCheck;

  // Rate limit: 3 withdrawals per hour for authenticated users
  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.WITHDRAWAL_REQUEST,
  });
  if (!rl.allowed) return rl.response!;

  // Parse body
  let body: { amount?: number; upiId?: string; accountName?: string; nonce?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "Request body must be valid JSON" },
      { status: 400 },
    );
  }

  const { amount, upiId, accountName, nonce } = body;
  if (!amount || typeof amount !== "number" || amount <= 0) {
    return NextResponse.json(
      { error: "invalid_amount", message: "Amount must be a positive number" },
      { status: 400 },
    );
  }
  if (!upiId || typeof upiId !== "string" || !upiId.includes("@")) {
    return NextResponse.json(
      { error: "invalid_upi_id", message: "Valid UPI ID required (e.g. user@okhdfcbank)" },
      { status: 400 },
    );
  }
  if (!accountName || typeof accountName !== "string" || !accountName.trim()) {
    return NextResponse.json(
      { error: "invalid_account_name", message: "Account name required" },
      { status: 400 },
    );
  }
  if (!nonce || typeof nonce !== "string") {
    return NextResponse.json(
      { error: "missing_nonce", message: "Client nonce required for idempotency" },
      { status: 400 },
    );
  }

  const result = await requestWithdrawal({
    userId: auth.userId!,
    amountRupees: amount,
    upiId,
    accountName: accountName.trim(),
    clientNonce: nonce,
    ctx: buildOperationContext(req),
  });

  if (!result.success) {
    return NextResponse.json(
      { error: "withdrawal_failed", message: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json(result, { status: 201 });
}
