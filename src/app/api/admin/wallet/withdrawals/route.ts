// =====================================================================
// GET /api/admin/wallet/withdrawals — list all withdrawals (admin view)
// =====================================================================
//
// Query params:
//   ?cursor=<id>     — pagination cursor
//   ?limit=20        — page size (max 100)
//   ?status=PENDING  — filter by status (PENDING|APPROVED|REJECTED|CANCELLED)
//   ?userId=<id>     — filter by user
//
// Returns:
//   {
//     "items": [
//       {
//         "id": "...",
//         "userId": "...",
//         "amountRupees": 500,
//         "status": "PENDING",
//         "upiId": "...",
//         "accountName": "...",
//         "reviewedBy": null,
//         "reviewedAt": null,
//         "createdAt": "..."
//       }
//     ],
//     "nextCursor": "...",
//     "hasMore": true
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

  const url = new URL(req.url);
  const cursor = url.searchParams.get("cursor") ?? undefined;
  const limitParam = url.searchParams.get("limit");
  const limit = Math.min(Math.max(Number(limitParam ?? "20"), 1), 100);
  const statusFilter = url.searchParams.get("status");
  const userIdFilter = url.searchParams.get("userId");

  const items = await db.withdrawal.findMany({
    where: {
      ...(statusFilter ? { status: statusFilter as any } : {}),
      ...(userIdFilter ? { userId: userIdFilter } : {}),
      ...(cursor ? { id: { lt: cursor } } : {}),
    },
    orderBy: { id: "desc" },
    take: limit + 1,
    include: {
      user: {
        select: { id: true, name: true, email: true, phone: true },
      },
    },
  });

  const hasMore = items.length > limit;
  const sliced = hasMore ? items.slice(0, limit) : items;

  return NextResponse.json({
    items: sliced.map((w) => ({
      ...w,
      amountRupees: paisaToRupees(w.amount),
    })),
    nextCursor: sliced.length > 0 ? sliced[sliced.length - 1].id : null,
    hasMore,
  });
}
