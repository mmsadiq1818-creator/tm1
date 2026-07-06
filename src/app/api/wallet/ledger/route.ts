// =====================================================================
// GET /api/wallet/ledger — get the user's wallet ledger (paginated)
// =====================================================================
//
// Query params:
//   ?cursor=<id>  — pagination cursor (from previous response's nextCursor)
//   ?limit=20      — page size (max 100)
//
// Returns:
//   {
//     "items": [
//       {
//         "id": "...",
//         "referenceId": "TXN-...",
//         "transactionType": "CREDIT",
//         "transactionSource": "DEPOSIT",
//         "amountRupees": 500,
//         "availableBeforeRupees": 0,
//         "availableAfterRupees": 500,
//         "heldBeforeRupees": 0,
//         "heldAfterRupees": 0,
//         "description": "Deposit via Space Pay",
//         "createdAt": "2026-07-06T..."
//       },
//       ...
//     ],
//     "nextCursor": "...",
//     "hasMore": true
//   }
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAuth } from "@/lib/route-auth";
import { getWalletLedger } from "@/lib/wallet-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await extractAuth(req);
  const authCheck = requireAuth(auth);
  if (authCheck) return authCheck;

  const url = new URL(req.url);
  const cursor = url.searchParams.get("cursor") ?? undefined;
  const limitParam = url.searchParams.get("limit");
  const limit = Math.min(Math.max(Number(limitParam ?? "20"), 1), 100);

  const result = await getWalletLedger(auth.userId!, cursor, limit);

  return NextResponse.json(result);
}
