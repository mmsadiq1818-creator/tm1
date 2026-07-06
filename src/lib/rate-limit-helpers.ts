// =====================================================================
// TournamentHub Pro — In-handler rate-limit helpers
// =====================================================================
//
// Use these inside API route handlers when:
//   - The rate-limit key depends on the request body (e.g.OTP request
//     keyed by phone number)
//   - The route is dynamically imported and middleware can't catch it
//   - You want to apply multiple rate limits to one request (e.g.
//     per-user AND per-IP)
//
// Usage:
//   import { enforceRateLimit } from "@/lib/rate-limit-helpers";
//
//   export async function POST(req: Request) {
//     const rl = await enforceRateLimit(req, {
//       endpoint: RateLimitEndpoint.OTP_REQUEST,
//     });
//     if (!rl.allowed) return rl.response;
//     // ... handler logic ...
//   }
// =====================================================================

import { NextResponse, type NextRequest } from "next/server";
import {
  checkRateLimit,
  extractClientIp,
  rateLimitHeaders,
  type RateLimitResult,
} from "./rate-limiter";
import {
  RateLimitEndpoint,
  type RateLimitEndpointValue,
  resolveRole,
  type UserRole,
} from "./rate-limit-config";

// ---------------------------------------------------------------------
// Extract auth from a standard Request (works in route handlers)
// ---------------------------------------------------------------------

function extractAuthFromRequest(req: Request): { userId: string | null; role: string | null } {
  // Session cookie
  const cookieHeader = req.headers.get("cookie") ?? "";
  for (const cookie of cookieHeader.split(";")) {
    const [name, ...valueParts] = cookie.trim().split("=");
    const value = valueParts.join("=");
    if (name === "session" || name === "next-auth.session-token") {
      try {
        const parts = value.split(".");
        if (parts.length >= 2) {
          const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf-8"));
          return {
            userId: payload.sub ?? payload.userId ?? null,
            role: payload.role ?? null,
          };
        }
      } catch {
        // ignore
      }
    }
  }

  // Bearer token
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    try {
      const token = authHeader.slice(7);
      const parts = token.split(".");
      if (parts.length >= 2) {
        const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf-8"));
        return {
          userId: payload.sub ?? payload.userId ?? null,
          role: payload.role ?? null,
        };
      }
    } catch {
      // ignore
    }
  }

  // Headers from upstream gateway
  const userIdHeader = req.headers.get("x-user-id");
  const roleHeader = req.headers.get("x-user-role");
  if (userIdHeader) return { userId: userIdHeader, role: roleHeader };

  return { userId: null, role: null };
}

// ---------------------------------------------------------------------
// Enforce rate limit — returns {allowed, response?}
// ---------------------------------------------------------------------

export interface EnforceRateLimitOptions {
  endpoint: RateLimitEndpointValue;
  /** Override the identifier (e.g. key by phone number for OTP). */
  identifier?: string;
  /** Override the role (rarely needed). */
  role?: UserRole;
  /** Override the userId (rarely needed). */
  userId?: string;
}

export interface EnforceRateLimitResult {
  allowed: boolean;
  /** Pre-built error response — just `return rl.response` from the handler. */
  response?: NextResponse;
  /** The full rate-limit result, useful for logging / custom responses. */
  result: RateLimitResult;
}

export async function enforceRateLimit(
  req: Request,
  opts: EnforceRateLimitOptions,
): Promise<EnforceRateLimitResult> {
  const auth = extractAuthFromRequest(req);
  const ip = extractClientIp(req.headers);

  const result = await checkRateLimit({
    endpoint: opts.endpoint,
    userId: opts.userId ?? auth.userId,
    role: opts.role ?? auth.role ?? undefined,
    ip,
    identifierOverride: opts.identifier,
  });

  const headers = rateLimitHeaders(result);

  if (result.allowed) {
    return { allowed: true, result };
  }

  // Build the appropriate error response
  let response: NextResponse;
  if (result.reason === "redis_down_fail_closed") {
    response = NextResponse.json(
      { error: "service_unavailable", message: "Rate limiter temporarily unavailable" },
      { status: 503, headers },
    );
  } else if (result.reason === "role_not_allowed") {
    response = NextResponse.json(
      { error: "forbidden", message: "Your role is not permitted to access this endpoint" },
      { status: 403, headers },
    );
  } else {
    const retryAfter = Math.max(1, result.resetAt - Math.floor(Date.now() / 1000));
    response = NextResponse.json(
      {
        error: "rate_limit_exceeded",
        message: `Too many requests. Try again in ${retryAfter} seconds.`,
        retryAfter,
      },
      { status: 429, headers },
    );
  }

  return { allowed: false, response, result };
}

// ---------------------------------------------------------------------
// Convenience — apply multiple rate limits in sequence (e.g. per-user
// AND per-IP for sensitive endpoints). Fails on the first denial.
// ---------------------------------------------------------------------

export async function enforceMultipleRateLimits(
  req: Request,
  checks: EnforceRateLimitOptions[],
): Promise<EnforceRateLimitResult> {
  for (const opts of checks) {
    const rl = await enforceRateLimit(req, opts);
    if (!rl.allowed) return rl;
  }
  // Return the last successful result so the caller has headers to forward
  const last = checks[checks.length - 1];
  return enforceRateLimit(req, last);
}

// ---------------------------------------------------------------------
// Convenience — check rate limit without enforcing (for monitoring /
// pre-flight checks). Doesn't return a response.
// ---------------------------------------------------------------------

export async function checkRateLimitForRequest(
  req: Request,
  endpoint: RateLimitEndpointValue,
): Promise<RateLimitResult> {
  const auth = extractAuthFromRequest(req);
  const ip = extractClientIp(req.headers);
  return checkRateLimit({
    endpoint,
    userId: auth.userId,
    role: auth.role ?? undefined,
    ip,
  });
}

export { RateLimitEndpoint, resolveRole };
