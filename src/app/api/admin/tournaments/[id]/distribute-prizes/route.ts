// =====================================================================
// POST /api/admin/tournaments/[id]/distribute-prizes — admin distributes prizes
// =====================================================================
//
// Path params: id = tournament ID
// Body:
//   {
//     "winners": [
//       { "userId": "u1", "amount": 500, "rank": 1 },
//       { "userId": "u2", "amount": 300, "rank": 2 },
//       { "userId": "u3", "amount": 200, "rank": 3 }
//     ],
//     "nonce": "admin-client-uuid"
//   }
//
// Returns:
//   {
//     "results": [
//       { "userId": "u1", "success": true, "ledgerEntryId": "...", "newWallet": {...} },
//       { "userId": "u2", "success": true, "ledgerEntryId": "...", "newWallet": {...} },
//       ...
//     ],
//     "summary": { "succeeded": 3, "failed": 0 }
//   }
//
// Each winner is credited inside an independent SERIALIZABLE transaction.
// If one winner's credit fails (e.g. wallet missing), the others still
// succeed — partial distribution is allowed and audited.
//
// Idempotent: same tournament + nonce = no double-credit per user.
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin, buildOperationContext } from "@/lib/route-auth";
import { creditTournamentPrize } from "@/lib/wallet-service";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";
import { serverLogger } from "@/lib/logger";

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
      { error: "missing_id", message: "Tournament ID required" },
      { status: 400 },
    );
  }

  let body: {
    winners?: Array<{ userId: string; amount: number; rank: number }>;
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

  const { winners, nonce } = body;
  if (!Array.isArray(winners) || winners.length === 0) {
    return NextResponse.json(
      { error: "invalid_winners", message: "Winners array required (non-empty)" },
      { status: 400 },
    );
  }
  if (!nonce || typeof nonce !== "string") {
    return NextResponse.json(
      { error: "missing_nonce", message: "Client nonce required for idempotency" },
      { status: 400 },
    );
  }

  // Validate each winner entry
  for (const w of winners) {
    if (!w.userId || typeof w.userId !== "string") {
      return NextResponse.json(
        { error: "invalid_winner", message: "Each winner requires a userId" },
        { status: 400 },
      );
    }
    if (!w.amount || typeof w.amount !== "number" || w.amount <= 0) {
      return NextResponse.json(
        { error: "invalid_amount", message: `Winner ${w.userId} has invalid amount` },
        { status: 400 },
      );
    }
    if (!w.rank || typeof w.rank !== "number" || w.rank < 1) {
      return NextResponse.json(
        { error: "invalid_rank", message: `Winner ${w.userId} has invalid rank` },
        { status: 400 },
      );
    }
  }

  const ctx = buildOperationContext(req);
  const results: Array<{
    userId: string;
    success: boolean;
    error?: string;
    ledgerEntryId?: string;
    newWallet?: any;
  }> = [];

  // Process each winner sequentially. Each is its own transaction so
  // one failure doesn't roll back the others.
  for (const w of winners) {
    const result = await creditTournamentPrize({
      userId: w.userId,
      tournamentId: id,
      amountRupees: w.amount,
      rank: w.rank,
      clientNonce: nonce,
      ctx,
    });

    if (result.success) {
      results.push({
        userId: w.userId,
        success: true,
        ledgerEntryId: result.ledgerEntryId,
        newWallet: result.newWallet,
      });
    } else {
      results.push({
        userId: w.userId,
        success: false,
        error: result.error,
      });
      serverLogger.warn("prize_distribution_failed_for_user", {
        tournamentId: id,
        userId: w.userId,
        error: result.error,
      });
    }
  }

  const succeeded = results.filter((r) => r.success).length;
  const failed = results.length - succeeded;

  serverLogger.info("prize_distribution_complete", {
    tournamentId: id,
    adminId: auth.userId,
    totalWinners: winners.length,
    succeeded,
    failed,
  });

  return NextResponse.json({
    results,
    summary: { succeeded, failed, total: winners.length },
  });
}
