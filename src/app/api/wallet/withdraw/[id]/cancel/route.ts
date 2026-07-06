// =====================================================================
// POST /api/wallet/withdraw/[id]/cancel — user cancels a pending withdrawal
// =====================================================================
//
// Path params: id = withdrawal ID
//
// Returns:
//   {
//     "success": true,
//     "withdrawalId": "...",
//     "newWallet": { "availableCoins": 500, "heldCoins": 0, ... }
//   }
//
// Only the withdrawal owner can cancel, and only if status = PENDING.
// On cancel, held coins are returned to available.
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAuth, buildOperationContext } from "@/lib/route-auth";
import { cancelWithdrawal } from "@/lib/wallet-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await extractAuth(req);
  const authCheck = requireAuth(auth);
  if (authCheck) return authCheck;

  const { id } = await params;
  if (!id) {
    return NextResponse.json(
      { error: "missing_id", message: "Withdrawal ID required" },
      { status: 400 },
    );
  }

  const result = await cancelWithdrawal({
    withdrawalId: id,
    userId: auth.userId!,
    ctx: buildOperationContext(req),
  });

  if (!result.success) {
    return NextResponse.json(
      { error: "cancel_failed", message: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json(result);
}
