// =====================================================================
// GET /api/admin/stats — admin dashboard financial statistics
// =====================================================================
//
// Returns aggregate financial metrics for the admin dashboard:
//   - Total users, wallets, deposits, withdrawals
//   - Total coins in circulation (sum of available + held)
//   - Pending withdrawals count + total amount
//   - Today's deposits + withdrawals count and amount
//   - Tournament prize distribution totals
//
// Query params:
//   ?range=24h | 7d | 30d   — time range for the "today" stats (default 24h)
//
// Response:
//   {
//     "totals": {
//       "users": 1234,
//       "wallets": 1234,
//       "deposits": 567,
//       "withdrawals": 89,
//       "coinsInCirculation": 1234567.89
//     },
//     "pendingWithdrawals": {
//       "count": 5,
//       "totalAmount": 5000
//     },
//     "range": {
//       "deposits": { "count": 12, "totalAmount": 6000 },
//       "withdrawals": { "count": 3, "totalAmount": 1500 }
//     }
//   }
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin } from "@/lib/route-auth";
import { db } from "@/lib/db";
import { paisaToRupees } from "@/lib/db";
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

  // Parse time range
  const url = new URL(req.url);
  const rangeParam = url.searchParams.get("range") ?? "24h";
  const rangeMs =
    rangeParam === "7d" ? 7 * 24 * 60 * 60 * 1000 :
    rangeParam === "30d" ? 30 * 24 * 60 * 60 * 1000 :
    24 * 60 * 60 * 1000; // default 24h
  const rangeStart = new Date(Date.now() - rangeMs);

  // Run all aggregations in parallel
  const [
    userCount,
    walletCount,
    walletSums,
    depositCount,
    withdrawalCount,
    pendingWithdrawals,
    rangeDeposits,
    rangeWithdrawals,
  ] = await Promise.all([
    db.user.count(),
    db.walletV2.count(),
    db.walletV2.aggregate({
      _sum: {
        availableCoins: true,
        heldCoins: true,
        totalDeposited: true,
        totalWithdrawn: true,
        totalWon: true,
        totalSpent: true,
      },
    }),
    db.deposit.count({ where: { status: "COMPLETED" } }),
    db.withdrawal.count({ where: { status: "APPROVED" } }),
    db.withdrawal.aggregate({
      where: { status: "PENDING" },
      _count: { id: true },
      _sum: { amount: true },
    }),
    db.deposit.aggregate({
      where: {
        status: "COMPLETED",
        completedAt: { gte: rangeStart },
      },
      _count: { id: true },
      _sum: { amount: true },
    }),
    db.withdrawal.aggregate({
      where: {
        status: "APPROVED",
        reviewedAt: { gte: rangeStart },
      },
      _count: { id: true },
      _sum: { amount: true },
    }),
  ]);

  const coinsInCirculation =
    (walletSums._sum.availableCoins ?? 0n) + (walletSums._sum.heldCoins ?? 0n);

  return NextResponse.json({
    totals: {
      users: userCount,
      wallets: walletCount,
      deposits: depositCount,
      withdrawals: withdrawalCount,
      coinsInCirculation: paisaToRupees(coinsInCirculation),
      totalDeposited: paisaToRupees(walletSums._sum.totalDeposited ?? 0n),
      totalWithdrawn: paisaToRupees(walletSums._sum.totalWithdrawn ?? 0n),
      totalWon: paisaToRupees(walletSums._sum.totalWon ?? 0n),
      totalSpent: paisaToRupees(walletSums._sum.totalSpent ?? 0n),
      heldCoins: paisaToRupees(walletSums._sum.heldCoins ?? 0n),
    },
    pendingWithdrawals: {
      count: pendingWithdrawals._count.id ?? 0,
      totalAmount: paisaToRupees(pendingWithdrawals._sum.amount ?? 0n),
    },
    range: {
      deposits: {
        count: rangeDeposits._count.id ?? 0,
        totalAmount: paisaToRupees(rangeDeposits._sum.amount ?? 0n),
      },
      withdrawals: {
        count: rangeWithdrawals._count.id ?? 0,
        totalAmount: paisaToRupees(rangeWithdrawals._sum.amount ?? 0n),
      },
    },
  });
}
