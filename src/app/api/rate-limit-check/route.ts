// =====================================================================
// Internal rate-limit check route (Node.js runtime)
// =====================================================================
//
// Called by middleware.ts (Edge Runtime) to perform the actual Redis
// sliding-window check. Middleware can't use ioredis directly because
// Edge Runtime doesn't support the Node.js `net` module.
//
// Security:
//   - CRITICAL FIX: Uses a per-deploy random secret (INTERNAL_API_SECRET)
//     instead of the guessable "x-internal-call: 1" header.
//   - The secret is generated at boot and shared between middleware
//     and this route via env var. External clients can't guess it.
//
// Response: { allowed, limit, remaining, resetAt, endpoint, role, reason? }
// =====================================================================

import { NextResponse } from "next/server";
import crypto from "crypto";
import { checkRateLimit } from "@/lib/rate-limiter";
import type { RateLimitEndpointValue } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // CRITICAL FIX: Use a real secret instead of the guessable "1"
  const internalSecret = process.env.INTERNAL_API_SECRET;
  if (!internalSecret) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const providedSecret = req.headers.get("x-internal-call");
  if (!providedSecret) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // Constant-time comparison to prevent timing attacks
  try {
    const a = Buffer.from(internalSecret);
    const b = Buffer.from(providedSecret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  } catch {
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
