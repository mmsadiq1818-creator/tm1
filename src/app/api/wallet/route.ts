// =====================================================================
// GET /api/wallet — get the authenticated user's wallet balance
// =====================================================================
//
// Returns the current state of the user's WalletV2:
//   {
//     "userId": "...",
//     "availableCoins": 500.00,   // rupees
//     "heldCoins": 0.00,
//     "totalDeposited": 1000.00,
//     "totalWithdrawn": 200.00,
//     "totalWon": 0.00,
//     "totalSpent": 300.00,
//     "isFrozen": false
//   }
//
// If the user has no wallet yet, creates one (idempotent) with all
// balances at 0.
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAuth } from "@/lib/route-auth";
import { ensureWallet, getWallet } from "@/lib/wallet-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await extractAuth(req);
  const authCheck = requireAuth(auth);
  if (authCheck) return authCheck;

  // Ensure a wallet exists (creates one if missing — idempotent)
  await ensureWallet(auth.userId!);

  const wallet = await getWallet(auth.userId!);
  if (!wallet) {
    return NextResponse.json(
      { error: "wallet_not_found", message: "Could not load wallet" },
      { status: 500 },
    );
  }

  return NextResponse.json(wallet);
}
