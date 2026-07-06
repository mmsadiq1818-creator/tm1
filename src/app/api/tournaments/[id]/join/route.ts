// =====================================================================
// POST /api/tournaments/[id]/join — user joins a tournament
// =====================================================================
//
// Path params: id = tournament ID
// Body: { "entryFee": 100, "nonce": "client-uuid" }
//
// Returns (standardized per spec):
//   200 — { success, participantId, ledgerEntryId, slotsFilled, slotsTotal, isFull, newWallet }
//   400 — INVALID_TOURNAMENT / INVALID_ENTRY_FEE
//   402 — INSUFFICIENT_BALANCE
//   404 — TOURNAMENT_NOT_FOUND / USER_NOT_FOUND / WALLET_NOT_FOUND
//   409 — TOURNAMENT_FULL / ALREADY_JOINED / TOURNAMENT_STARTED / TOURNAMENT_CANCELLED / TOURNAMENT_NOT_ACTIVE
//   423 — CONCURRENT_JOIN_CONFLICT
//   429 — RATE_LIMITED
//   500 — INTERNAL_ERROR
//
// The join operation is:
//   - Idempotent (same nonce = no double-charge)
//   - ACID (all operations in one PostgreSQL transaction)
//   - Concurrency-safe (row-level locking + SERIALIZABLE isolation)
//   - Fully audited (immutable wallet ledger + audit log)
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAuth, buildOperationContext } from "@/lib/route-auth";
import { joinTournament } from "@/lib/tournament-join-service";
import {
  TournamentErrors,
  tournamentErrorResponse,
  tournamentSuccessResponse,
} from "@/lib/tournament-errors";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await extractAuth(req);
  const authCheck = requireAuth(auth);
  if (authCheck) return authCheck;

  // Rate limit: 20 tournament joins per minute for authenticated users
  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.TOURNAMENT_JOIN,
  });
  if (!rl.allowed) return rl.response!;

  const { id } = await params;
  if (!id) {
    return tournamentErrorResponse(TournamentErrors.INVALID_TOURNAMENT());
  }

  // Parse body
  let body: { entryFee?: number; nonce?: string };
  try {
    body = await req.json();
  } catch {
    return tournamentErrorResponse(
      TournamentErrors.INVALID_TOURNAMENT({ reason: "invalid_json" }),
    );
  }

  const { entryFee, nonce } = body;
  if (!entryFee || typeof entryFee !== "number" || entryFee <= 0) {
    return tournamentErrorResponse(TournamentErrors.INVALID_ENTRY_FEE({
      reason: "entry_fee_must_be_positive",
    }));
  }
  if (!nonce || typeof nonce !== "string") {
    return tournamentErrorResponse(
      TournamentErrors.INVALID_TOURNAMENT({ reason: "missing_nonce" }),
    );
  }

  const result = await joinTournament({
    userId: auth.userId!,
    tournamentId: id,
    entryFeeRupees: entryFee,
    clientNonce: nonce,
    ctx: buildOperationContext(req),
  });

  if (!result.success) {
    return tournamentErrorResponse(result.error!);
  }

  return tournamentSuccessResponse({
    participantId: result.participantId,
    ledgerEntryId: result.ledgerEntryId,
    slotsFilled: result.slotsFilled,
    slotsTotal: result.slotsTotal,
    isFull: result.isFull,
    newWallet: result.newWallet,
    idempotent: result.idempotent ?? false,
  }, 201);
}
