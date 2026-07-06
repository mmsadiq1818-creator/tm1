// =====================================================================
// POST /api/admin/tournaments/[id]/refund — admin refunds tournament entry fees
// =====================================================================
//
// Path params: id = tournament ID
// Body:
//   {
//     "refunds": [
//       { "userId": "u1", "amount": 100 },
//       { "userId": "u2", "amount": 100 }
//     ],
//     "reason": "Tournament cancelled due to server issue",
//     "nonce": "admin-client-uuid"
//   }
//
// Returns:
//   {
//     "results": [
//       { "userId": "u1", "success": true, "ledgerEntryId": "...", "newWallet": {...} },
//       ...
//     ],
//     "summary": { "succeeded": 2, "failed": 0 }
//   }
//
// Each refund is its own SERIALIZABLE transaction. Idempotent per
// (userId, tournamentId, nonce).
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin, buildOperationContext } from "@/lib/route-auth";
import { creditTournamentRefund } from "@/lib/wallet-service";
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
    refunds?: Array<{ userId: string; amount: number }>;
    reason?: string;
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

  const { refunds, reason, nonce } = body;
  if (!Array.isArray(refunds) || refunds.length === 0) {
    return NextResponse.json(
      { error: "invalid_refunds", message: "Refunds array required (non-empty)" },
      { status: 400 },
    );
  }
  if (!reason?.trim()) {
    return NextResponse.json(
      { error: "missing_reason", message: "Refund reason required for audit log" },
      { status: 400 },
    );
  }
  if (!nonce || typeof nonce !== "string") {
    return NextResponse.json(
      { error: "missing_nonce", message: "Client nonce required for idempotency" },
      { status: 400 },
    );
  }

  // Validate each refund entry
  for (const r of refunds) {
    if (!r.userId || typeof r.userId !== "string") {
      return NextResponse.json(
        { error: "invalid_refund", message: "Each refund requires a userId" },
        { status: 400 },
      );
    }
    if (!r.amount || typeof r.amount !== "number" || r.amount <= 0) {
      return NextResponse.json(
        { error: "invalid_amount", message: `Refund for ${r.userId} has invalid amount` },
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

  for (const r of refunds) {
    const result = await creditTournamentRefund({
      userId: r.userId,
      tournamentId: id,
      amountRupees: r.amount,
      reason: reason.trim(),
      clientNonce: nonce,
      ctx,
    });

    if (result.success) {
      results.push({
        userId: r.userId,
        success: true,
        ledgerEntryId: result.ledgerEntryId,
        newWallet: result.newWallet,
      });
    } else {
      results.push({
        userId: r.userId,
        success: false,
        error: result.error,
      });
      serverLogger.warn("refund_failed_for_user", {
        tournamentId: id,
        userId: r.userId,
        error: result.error,
      });
    }
  }

  const succeeded = results.filter((r) => r.success).length;
  const failed = results.length - succeeded;

  serverLogger.info("refund_distribution_complete", {
    tournamentId: id,
    adminId: auth.userId,
    totalRefunds: refunds.length,
    succeeded,
    failed,
  });

  return NextResponse.json({
    results,
    summary: { succeeded, failed, total: refunds.length },
  });
}
