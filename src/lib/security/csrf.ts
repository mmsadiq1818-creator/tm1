// =====================================================================
// TournamentHub Pro — CSRF Protection (Double-Submit Cookie pattern)
// =====================================================================
//
// Protects state-changing endpoints (POST/PUT/DELETE/PATCH) when
// cookie-based authentication is used.
//
// Double-submit pattern:
//   1. Server issues a CSRF token as a cookie (NOT httpOnly — JS reads it)
//   2. Client reads the cookie + sends the same token in X-CSRF-Token header
//   3. Server compares the cookie token vs the header token — they must match
//   4. An attacker can't forge this because they can't read cross-origin cookies
//
// When NOT needed:
//   - Endpoints authenticated exclusively with Bearer JWT (Authorization header)
//     — Bearer tokens aren't sent automatically by browsers, so CSRF is impossible
//   - GET requests — they should be idempotent + non-state-changing
//
// When needed:
//   - Any POST/PUT/DELETE/PATCH endpoint that accepts cookie-based auth
//   - Especially: form submissions, cookie-session apps
// =====================================================================

import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getCsrfTokenFromCookies } from "./cookies";

// ---------------------------------------------------------------------
// Generate a CSRF token
// ---------------------------------------------------------------------

export function generateCsrfToken(): string {
  return randomBytes(32).toString("base64url");
}

// ---------------------------------------------------------------------
// Validate CSRF token (double-submit pattern)
// ---------------------------------------------------------------------

/**
 * Check if the request has a valid CSRF token.
 * Returns true if:
 *   - The X-CSRF-Token header matches the csrf_token cookie, OR
 *   - The request is a GET/HEAD/OPTIONS (safe methods), OR
 *   - The request uses Bearer token auth (no cookies → no CSRF risk)
 */
export function validateCsrfToken(req: Request): boolean {
  const method = req.method.toUpperCase();

  // Safe methods don't need CSRF protection
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  // If the request uses Bearer token auth, CSRF is not possible
  // (Bearer tokens aren't sent automatically by browsers)
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return true;
  }

  // Cookie-based auth — require CSRF token
  const cookieHeader = req.headers.get("cookie");
  const cookieToken = getCsrfTokenFromCookies(cookieHeader);
  const headerToken = req.headers.get("x-csrf-token");

  if (!cookieToken || !headerToken) {
    return false;
  }

  // Constant-time comparison (prevent timing attacks)
  return constantTimeEqual(cookieToken, headerToken);
}

/**
 * CSRF validation error response.
 */
export function csrfErrorResponse(): NextResponse {
  return NextResponse.json(
    {
      error: "CSRF_TOKEN_INVALID",
      message: "CSRF token missing or invalid. Please refresh the page and try again.",
    },
    { status: 403 },
  );
}

// ---------------------------------------------------------------------
// Constant-time string comparison (prevent timing attacks)
// ---------------------------------------------------------------------

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

// ---------------------------------------------------------------------
// Middleware-style CSRF check
// ---------------------------------------------------------------------

/**
 * Use in route handlers that use cookie-based auth:
 *
 *   if (!validateCsrfToken(req)) return csrfErrorResponse();
 *
 * Or as a wrapper:
 *
 *   export const POST = withCsrf(handler);
 */
export function withCsrf<T extends (req: Request, ...args: any[]) => Promise<Response> | Response>(
  handler: T,
): T {
  return (async (req: Request, ...args: any[]) => {
    if (!validateCsrfToken(req)) {
      return csrfErrorResponse();
    }
    return handler(req, ...args);
  }) as T;
}
