// =====================================================================
// POST /api/admin/withdrawals/[id]/approve — admin approves a withdrawal
// =====================================================================
//
// Path params: id = withdrawal ID
// Body (optional): { "adminNote": "Verified via UPI" }
//
// Returns:
//   {
//     "success": true,
//     "withdrawalId": "...",
//     "newWallet": { "availableCoins": 0, "heldCoins": 0, ... }
//   }
//
// Workflow (inside one SERIALIZABLE txn):
//   1. Locks the withdrawal row + wallet row
//   2. Verifies withdrawal status = PENDING
//   3. Permanently deducts held coins
//   4. Updates withdrawal status = APPROVED
//   5. Appends immutable ledger entry (WITHDRAWAL_APPROVED)
//   6. Appends immutable audit log
//   7. Verifies wallet consistency
//   8. Notifies the user
//
// Idempotent: if the same admin calls approve twice, the second call
// returns the cached result (no double-deduction).
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin, buildOperationContext } from "@/lib/route-auth";
import { approveWithdrawal } from "@/lib/wallet-service";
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

  // Rate limit admin operations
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

  // Parse optional body
  let adminNote: string | undefined;
  try {
    const body = await req.json();
    adminNote = body?.adminNote;
  } catch {
    // Body is optional
  }

  const result = await approveWithdrawal({
    withdrawalId: id,
    adminId: auth.userId!,
    adminNote,
    ctx: buildOperationContext(req),
  });

  if (!result.success) {
    return NextResponse.json(
      { error: "approve_failed", message: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json(result);
}
