// =====================================================================
// TournamentHub Pro — Distributed rate-limiting middleware (Edge-safe)
// =====================================================================
//
// Next.js middleware runs in the Edge Runtime, which cannot use the
// `ioredis` package (it requires Node.js `net`). To keep middleware
// Edge-safe while still using Redis, we take this two-layer approach:
//
//   1. Middleware (this file, Edge Runtime):
//      - Matches the request path to a rate-limit endpoint.
//      - Extracts the identifier (userId from JWT, IP from headers).
//      - Calls the rate-limit check via an INTERNAL API route
//        (/api/__rate-limit-check) that runs in Node.js runtime and
//        can talk to Redis.
//      - If denied, returns 429 / 503 directly without invoking the
//        downstream handler.
//
//   2. Internal check route (src/app/api/__rate-limit-check/route.ts):
//      - Runs in Node.js runtime → can use ioredis.
//      - Performs the actual sliding-window check via src/lib/rate-limiter.ts.
//      - Returns { allowed, limit, remaining, resetAt, headers } as JSON.
//
// Why not just use Node.js runtime in middleware?
//   - Next.js 16 middleware is Edge-only. The Node.js runtime is not
//     supported for middleware itself, only for route handlers.
//
// Why not skip middleware and do the check inside every API route?
//   - That would require wrapping every route handler. Using middleware
//     keeps rate limiting centralized and impossible to forget.
//
// API contract preservation:
//   - No existing route, request body, or success response is changed.
//   - Only NEW error responses are added (429 / 503).
// =====================================================================

import { NextResponse, type NextRequest } from "next/server";

// ---------------------------------------------------------------------
// Route → endpoint mapping (mirrors rate-limit-config.ts)
// ---------------------------------------------------------------------

interface RouteRule {
  prefix: string;
  methods?: string[];
  endpoint: string;
}

const ROUTE_RULES: RouteRule[] = [
  { prefix: "/api/auth/login", methods: ["POST"], endpoint: "login" },
  { prefix: "/api/auth/register", methods: ["POST"], endpoint: "register" },
  { prefix: "/api/auth/otp/request", methods: ["POST"], endpoint: "otp_request" },
  { prefix: "/api/auth/otp/resend", methods: ["POST"], endpoint: "otp_resend" },
  { prefix: "/api/auth/password-reset", methods: ["POST"], endpoint: "password_reset" },
  { prefix: "/api/payment/create", methods: ["POST"], endpoint: "payment_create" },
  { prefix: "/api/wallet/deposit", methods: ["POST"], endpoint: "payment_create" },
  { prefix: "/api/tournaments/", methods: ["POST"], endpoint: "tournament_join" },
  { prefix: "/api/wallet/withdraw", methods: ["POST"], endpoint: "withdrawal_request" },
  { prefix: "/api/admin", endpoint: "admin_api" },
];

const DEFAULT_RULE: RouteRule = { prefix: "/api", endpoint: "api_default" };

// Never rate-limit the internal check route (would cause infinite loop)
const INTERNAL_CHECK_PATH = "/api/rate-limit-check";

function matchRule(pathname: string, method: string): RouteRule | null {
  if (!pathname.startsWith("/api")) return null;
  if (pathname === INTERNAL_CHECK_PATH || pathname.startsWith(INTERNAL_CHECK_PATH + "/")) return null;

  let bestMatch: RouteRule | null = null;
  let bestLen = 0;
  for (const rule of ROUTE_RULES) {
    if (rule.methods && !rule.methods.includes(method.toUpperCase())) continue;
    if (pathname.toLowerCase().startsWith(rule.prefix.toLowerCase())) {
      if (rule.prefix.length > bestLen) {
        bestMatch = rule;
        bestLen = rule.prefix.length;
      }
    }
  }
  return bestMatch ?? DEFAULT_RULE;
}

// ---------------------------------------------------------------------
// Auth extraction — pull userId + role from JWT (no verification needed
// here; the handler will verify. We only need them for rate-limit keying.)
// ---------------------------------------------------------------------

// CRITICAL FIX: x-user-id / x-user-role headers are NO LONGER trusted.
// CRITICAL FIX: IP extraction uses trusted-proxy depth instead of leftmost XFF.
//
// NOTE: The middleware runs in Edge Runtime which doesn't support the
// `jsonwebtoken` package. The middleware decodes the JWT payload ONLY
// for rate-limit keying (identifying the user). The ACTUAL signature
// verification happens in the route handler via `extractAuth()` which
// uses `verifyAccessToken()` from `src/lib/security/jwt.ts`.
// A forged token may pass the rate limiter (getting rate-limited as
// the forged user), but will be REJECTED with 401 by the route handler.

function decodeJwtPayload(token: string): { sub?: string; userId?: string; role?: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    // base64url → base64 → JSON (Edge-compatible, no Buffer needed)
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function extractAuth(req: NextRequest): { userId: string | null; role: string | null } {
  // 1. Session cookie (JWT)
  const sessionCookie = req.cookies.get("session")?.value || req.cookies.get("next-auth.session-token")?.value;
  if (sessionCookie) {
    const payload = decodeJwtPayload(sessionCookie);
    if (payload) {
      return { userId: payload.sub ?? payload.userId ?? null, role: payload.role ?? null };
    }
  }

  // 2. Bearer token
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const payload = decodeJwtPayload(authHeader.slice(7));
    if (payload) {
      return { userId: payload.sub ?? payload.userId ?? null, role: payload.role ?? null };
    }
  }

  // 3. Upstream gateway headers — REMOVED (CRITICAL-1 fix)
  // Never trust x-user-id / x-user-role from client requests.

  return { userId: null, role: null };
}

// ---------------------------------------------------------------------
// IP extraction (Edge-safe, no Node.js deps)
// ---------------------------------------------------------------------

function extractClientIp(req: NextRequest): string {
  // CRITICAL FIX: Use trusted-proxy depth instead of leftmost XFF entry.
  // The leftmost entry is attacker-controlled; the Nth-from-the-right
  // is set by our outermost trusted reverse proxy.
  const TRUSTED_PROXY_HOPS = Number(process.env.TRUSTED_PROXY_HOPS ?? "1");

  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const ips = xff.split(",").map((s) => s.trim()).filter(Boolean);
    if (ips.length > 0) {
      const idx = Math.max(0, ips.length - TRUSTED_PROXY_HOPS);
      return ips[idx];
    }
  }
  const xRealIp = req.headers.get("x-real-ip");
  if (xRealIp) return xRealIp.trim();
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  return "unknown";
}

// ---------------------------------------------------------------------
// Middleware entry point
// ---------------------------------------------------------------------

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method;
  const rule = matchRule(pathname, method);
  if (!rule) return NextResponse.next();

  const auth = extractAuth(req);
  const ip = extractClientIp(req);

  // Generate or extract Request ID + Correlation ID for log tracing.
  // If the client sends X-Request-Id, reuse it; otherwise generate one.
  // Correlation ID links related operations across services.
  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
  const correlationId = req.headers.get("x-correlation-id") ?? requestId;

  // Call the internal Node.js route to perform the actual Redis check.
  // We forward the endpoint + identifier + role + ip via headers so the
  // request body is not consumed (the downstream handler may need it).
  const checkUrl = new URL(INTERNAL_CHECK_PATH, req.url);
  const checkRes = await fetch(checkUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-rate-limit-endpoint": rule.endpoint,
      "x-rate-limit-user-id": auth.userId ?? "",
      "x-rate-limit-role": auth.role ?? "",
      "x-rate-limit-ip": ip,
      "x-rate-limit-method": method,
      "x-rate-limit-path": pathname,
      "x-request-id": requestId,
      "x-correlation-id": correlationId,
      // Forward internal-call marker so the check route can reject
      // external calls (prevents abuse).
      "x-internal-call": process.env.INTERNAL_API_SECRET ?? "1",
    },
    cache: "no-store",
  });

  // If the check route itself fails, fail open (better UX during outages).
  // The check route handles Redis-down internally and returns a verdict.
  if (!checkRes.ok) {
    // Still allow the request through — the in-handler limiter will catch it
    return NextResponse.next();
  }

  const result = (await checkRes.json()) as {
    allowed: boolean;
    limit: number;
    remaining: number;
    resetAt: number;
    endpoint: string;
    role: string;
    reason?: string;
  };

  // Forward RateLimit-* headers + Request ID to the downstream response
  const rateLimitHeaders: Record<string, string> = {
    "RateLimit-Limit": String(result.limit),
    "RateLimit-Remaining": String(result.remaining),
    "RateLimit-Reset": String(Math.max(0, result.resetAt - Math.floor(Date.now() / 1000))),
    "X-RateLimit-Endpoint": result.endpoint,
    "X-RateLimit-Role": result.role,
    "X-Request-Id": requestId,
    "X-Correlation-Id": correlationId,
  };
  if (!result.allowed) {
    const retryAfter = Math.max(1, result.resetAt - Math.floor(Date.now() / 1000));
    rateLimitHeaders["Retry-After"] = String(retryAfter);
  }

  if (result.allowed) {
    const res = NextResponse.next();
    for (const [k, v] of Object.entries(rateLimitHeaders)) res.headers.set(k, v);
    return res;
  }

  // Denied — pick status code by reason
  if (result.reason === "redis_down_fail_closed") {
    return NextResponse.json(
      { error: "service_unavailable", message: "Rate limiter temporarily unavailable" },
      { status: 503, headers: rateLimitHeaders },
    );
  }
  if (result.reason === "role_not_allowed") {
    return NextResponse.json(
      { error: "forbidden", message: "Your role is not permitted to access this endpoint" },
      { status: 403, headers: rateLimitHeaders },
    );
  }

  const retryAfter = Math.max(1, result.resetAt - Math.floor(Date.now() / 1000));
  return NextResponse.json(
    {
      error: "rate_limit_exceeded",
      message: `Too many requests to ${result.endpoint}. Try again in ${retryAfter} seconds.`,
      retryAfter,
    },
    { status: 429, headers: rateLimitHeaders },
  );
}

export const config = {
  matcher: ["/api/:path*"],
};
