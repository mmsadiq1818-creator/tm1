// =====================================================================
// Internal rate-limit check route (Node.js runtime)
// =====================================================================
//
// Called by middleware.ts (Edge Runtime) to perform the actual Redis
// sliding-window check. Middleware can't use ioredis directly because
// Edge Runtime doesn't support the Node.js `net` module.
//
// Security:
//   - This route is INTERNAL only. It rejects any request without the
//     `x-internal-call: 1` header. This prevents external clients from
//     probing the rate limiter directly.
//   - It only accepts POST with no body — all params come via headers.
//
// Response: { allowed, limit, remaining, resetAt, endpoint, role, reason? }
// =====================================================================

import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limiter";
import type { RateLimitEndpointValue } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // Reject external calls — only middleware may invoke this
  const internalHeader = req.headers.get("x-internal-call");
  if (internalHeader !== "1") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const endpoint = req.headers.get("x-rate-limit-endpoint") as RateLimitEndpointValue | null;
  const userId = req.headers.get("x-rate-limit-user-id") || null;
  const role = req.headers.get("x-rate-limit-role") || null;
  const ip = req.headers.get("x-rate-limit-ip") || null;

  if (!endpoint) {
    return NextResponse.json({ error: "missing endpoint" }, { status: 400 });
  }

  const result = await checkRateLimit({ endpoint, userId, role, ip });

  return NextResponse.json({
    allowed: result.allowed,
    limit: result.limit,
    remaining: result.remaining,
    resetAt: result.resetAt,
    endpoint: result.endpoint,
    role: result.role,
    reason: result.reason,
  });
}

// Disallow other methods
export async function GET() {
  return NextResponse.json({ error: "method_not_allowed" }, { status: 405 });
}
