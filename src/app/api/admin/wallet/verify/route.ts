// =====================================================================
// GET /api/admin/wallet/verify — verify wallet consistency
// =====================================================================
//
// Query params:
//   ?userId=<id>   — verify a single user's wallet
//   ?all=true      — verify ALL wallets (paginated, slow on large DBs)
//
// Returns:
//   {
//     "checkedWallets": 1,
//     "checkedLedgerEntries": 42,
//     "inconsistencies": [
//       {
//         "userId": "...",
//         "type": "available_mismatch",
//         "message": "Reconstructed available balance doesn't match wallet",
//         "expected": "50000",
//         "actual": "49900"
//       }
//     ]
//   }
//
// Invariants checked:
//   1. availableCoins >= 0 (also enforced by DB CHECK)
//   2. heldCoins >= 0 (also enforced by DB CHECK)
//   3. Sum of ledger entries = current balance (no coins created/destroyed)
//   4. Latest ledger entry matches wallet's current balances
//   5. Every PENDING withdrawal has a hold ledger entry
//   6. Every resolved withdrawal has a resolve ledger entry
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin } from "@/lib/route-auth";
import { verifyUserWallet, verifyAllWallets } from "@/lib/wallet-consistency";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await extractAuth(req);
  const adminCheck = requireAdmin(auth);
  if (adminCheck) return adminCheck;

  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.ADMIN_API,
  });
  if (!rl.allowed) return rl.response!;

  const url = new URL(req.url);
  const userId = url.searchParams.get("userId");
  const all = url.searchParams.get("all") === "true";

  if (!userId && !all) {
    return NextResponse.json(
      { error: "missing_param", message: "Provide ?userId=<id> or ?all=true" },
      { status: 400 },
    );
  }

  const report = userId
    ? await verifyUserWallet(userId)
    : await verifyAllWallets();

  return NextResponse.json(report);
}
