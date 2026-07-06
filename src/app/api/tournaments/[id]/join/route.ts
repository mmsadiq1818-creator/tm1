// =====================================================================
// POST /api/tournaments/[id]/join — user joins a tournament
// =====================================================================
//
// Path params: id = tournament ID
// Body: { "entryFee": 100, "nonce": "client-uuid" }
//
// Returns:
//   {
//     "success": true,
//     "ledgerEntryId": "...",
//     "newWallet": { "availableCoins": 400, ... }
//   }
//
// Workflow (inside one SERIALIZABLE txn):
//   1. Locks the wallet row (SELECT ... FOR UPDATE)
//   2. Validates sufficient available coins
//   3. Debits available coins (entry fee)
//   4. Appends immutable ledger entry (TOURNAMENT_ENTRY)
//   5. Appends immutable audit log
//   6. Verifies wallet consistency
//
// Idempotent: same user + tournament + nonce = no double-charge.
// Held coins are NEVER spendable — only available coins can be used.
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAuth, buildOperationContext } from "@/lib/route-auth";
import { debitTournamentEntry } from "@/lib/wallet-service";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = extractAuth(req);
  const authCheck = requireAuth(auth);
  if (authCheck) return authCheck;

  // Rate limit: 20 tournament joins per minute for authenticated users
  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.TOURNAMENT_JOIN,
  });
  if (!rl.allowed) return rl.response!;

  const { id } = await params;
  if (!id) {
    return NextResponse.json(
      { error: "missing_id", message: "Tournament ID required" },
      { status: 400 },
    );
  }

  let body: { entryFee?: number; nonce?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "Request body must be valid JSON" },
      { status: 400 },
    );
  }

  const { entryFee, nonce } = body;
  if (!entryFee || typeof entryFee !== "number" || entryFee <= 0) {
    return NextResponse.json(
      { error: "invalid_entry_fee", message: "Entry fee must be a positive number" },
      { status: 400 },
    );
  }
  if (!nonce || typeof nonce !== "string") {
    return NextResponse.json(
      { error: "missing_nonce", message: "Client nonce required for idempotency" },
      { status: 400 },
    );
  }

  const result = await debitTournamentEntry({
    userId: auth.userId!,
    tournamentId: id,
    amountRupees: entryFee,
    clientNonce: nonce,
    ctx: buildOperationContext(req),
  });

  if (!result.success) {
    return NextResponse.json(
      { error: "join_failed", message: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json(result, { status: 201 });
}
