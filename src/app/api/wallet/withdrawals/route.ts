// =====================================================================
// GET /api/wallet/withdrawals — get the user's withdrawal history (paginated)
// =====================================================================
//
// Query params:
//   ?cursor=<id>   — pagination cursor
//   ?limit=20      — page size (max 100)
//   ?status=PENDING — filter by status (PENDING|APPROVED|REJECTED|CANCELLED)
//
// Returns:
//   {
//     "items": [
//       {
//         "id": "...",
//         "amountRupees": 500,
//         "status": "PENDING",
//         "upiId": "user@okhdfcbank",
//         "accountName": "Arjun Sharma",
//         "reviewedBy": null,
//         "reviewedAt": null,
//         "adminNote": null,
//         "rejectionReason": null,
//         "createdAt": "2026-07-06T...",
//         "updatedAt": "2026-07-06T..."
//       },
//       ...
//     ],
//     "nextCursor": "...",
//     "hasMore": true
//   }
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAuth } from "@/lib/route-auth";
import { db } from "@/lib/db";
import { paisaToRupees } from "@/lib/db";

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
  const statusFilter = url.searchParams.get("status");

  const items = await db.withdrawal.findMany({
    where: {
      userId: auth.userId!,
      ...(statusFilter ? { status: statusFilter as any } : {}),
      ...(cursor ? { id: { lt: cursor } } : {}),
    },
    orderBy: { id: "desc" },
    take: limit + 1,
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
