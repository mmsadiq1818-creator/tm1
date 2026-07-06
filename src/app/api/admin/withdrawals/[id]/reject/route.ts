// =====================================================================
// POST /api/admin/withdrawals/[id]/reject — admin rejects a withdrawal
// =====================================================================
//
// Path params: id = withdrawal ID
// Body: { "rejectionReason": "Invalid UPI ID" }
//
// Returns:
//   {
//     "success": true,
//     "withdrawalId": "...",
//     "newWallet": { "availableCoins": 500, "heldCoins": 0, ... }
//   }
//
// Workflow (inside one SERIALIZABLE txn):
//   1. Locks the withdrawal row + wallet row
//   2. Verifies withdrawal status = PENDING
//   3. Returns held coins → available
//   4. Updates withdrawal status = REJECTED
//   5. Appends immutable ledger entry (WITHDRAWAL_REJECTED)
//   6. Appends immutable audit log
//   7. Verifies wallet consistency
//   8. Notifies the user
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin, buildOperationContext } from "@/lib/route-auth";
import { rejectWithdrawal } from "@/lib/wallet-service";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await extractAuth(req);
  const adminCheck = requireAdmin(auth);
  if (adminCheck) return adminCheck;

  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.ADMIN_API,
  });
  if (!rl.allowed) return rl.response!;

  const { id } = await params;
  if (!id) {
    return NextResponse.json(
      { error: "missing_id", message: "Withdrawal ID required" },
      { status: 400 },
    );
  }

  // Parse body — rejectionReason is required
  let body: { rejectionReason?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "Request body must be valid JSON" },
      { status: 400 },
    );
  }

  if (!body.rejectionReason?.trim()) {
    return NextResponse.json(
      { error: "missing_reason", message: "Rejection reason required" },
      { status: 400 },
    );
  }

  const result = await rejectWithdrawal({
    withdrawalId: id,
    adminId: auth.userId!,
    rejectionReason: body.rejectionReason.trim(),
    ctx: buildOperationContext(req),
  });

  if (!result.success) {
    return NextResponse.json(
      { error: "reject_failed", message: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json(result);
}
