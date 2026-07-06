// =====================================================================
// TournamentHub Pro — Route-handler auth helper
// =====================================================================
//
// Extracts the authenticated user's ID and role from a Request.
// Used by API route handlers to identify the caller.
//
// Auth mechanisms (in priority order):
//   1. Bearer token (Authorization: Bearer <jwt>) — VERIFIED via HS256
//   2. Session cookie (session JWT) — VERIFIED via HS256
//
// Returns { userId: null, role: "guest" } if unauthenticated.
//
// SECURITY: JWT signatures are verified using the shared secret.
// Expired, malformed, or revoked tokens are rejected.
// Upstream gateway headers (x-user-id, x-user-role) are NEVER trusted.
// =====================================================================

import { verifyAccessTokenWithRevocation } from "./security/jwt";
import type { VerifyResult } from "./security/jwt";

export interface AuthContext {
  userId: string | null;
  role: "guest" | "user" | "admin" | "superadmin";
  isAuthenticated: boolean;
}

/**
 * Extract a JWT token from an Authorization: Bearer header or session cookie.
 * Returns the raw token string, or null if not found.
 */
function extractToken(req: Request): string | null {
  // 1. Bearer token
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7).trim() || null;
  }

  // 2. Session cookie
  const cookieHeader = req.headers.get("cookie") ?? "";
  for (const cookie of cookieHeader.split(";")) {
    const [name, ...valueParts] = cookie.trim().split("=");
    const value = valueParts.join("=");
    if ((name === "session" || name === "next-auth.session-token") && value) {
      return value;
    }
  }

  return null;
}

/**
 * Extract auth context from a Request.
 *
 * CRITICAL FIX: JWT signature is now VERIFIED (not just decoded).
 * CRITICAL FIX: x-user-id / x-user-role headers are NO LONGER trusted.
 *
 * This function is async because JWT verification + revocation check
 * requires Redis access.
 */
export async function extractAuth(req: Request): Promise<AuthContext> {
  const token = extractToken(req);
  if (!token) {
  return { userId: null, role: "guest", isAuthenticated: false };
  }

  // Verify the JWT signature, expiry, issuer, audience, AND revocation status
  // CRITICAL FIX: Uses verifyAccessTokenWithRevocation to also check Redis blacklist
  const result: VerifyResult = await verifyAccessTokenWithRevocation(token);
  if (!result.valid || !result.payload) {
    return { userId: null, role: "guest", isAuthenticated: false };
  }

  const payload = result.payload;
  const userId = payload.sub ?? (payload as any).userId ?? null;
  if (!userId) {
    return { userId: null, role: "guest", isAuthenticated: false };
  }

  const role = ((payload as any).role ?? "user").toLowerCase() as AuthContext["role"];

  return {
    userId,
    role,
    isAuthenticated: true,
  };
}

/**
 * Extract client IP from a Request.
 *
 * CRITICAL FIX: Uses trusted-proxy depth to select the correct IP from
 * X-Forwarded-For. The leftmost entry is attacker-controlled if the
 * client can set headers. We take the Nth-from-the-right entry, where
 * N = number of trusted reverse-proxy hops.
 */
export function extractIp(req: Request): string {
  // Number of trusted reverse-proxy hops (1 = just Nginx, 2 = CDN + Nginx)
  const TRUSTED_PROXY_HOPS = Number(process.env.TRUSTED_PROXY_HOPS ?? "1");

  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const ips = xff.split(",").map((s) => s.trim()).filter(Boolean);
    if (ips.length > 0) {
      // Take the Nth-from-the-right entry (the one set by our outermost trusted proxy)
      const idx = Math.max(0, ips.length - TRUSTED_PROXY_HOPS);
      return ips[idx];
    }
  }

  // Fallback to X-Real-IP (set by Nginx)
  const xRealIp = req.headers.get("x-real-ip");
  if (xRealIp) return xRealIp.trim();

  // Cloudflare
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();

  return "unknown";
}

/**
 * Extract device info from request headers.
 */
export function extractDeviceInfo(req: Request): Record<string, unknown> {
  return {
    userAgent: req.headers.get("user-agent"),
    platform: req.headers.get("sec-ch-ua-platform"),
    mobile: req.headers.get("sec-ch-ua-mobile"),
    language: req.headers.get("accept-language"),
  };
}

/**
 * Build the OperationContext for wallet-service calls.
 */
export function buildOperationContext(req: Request) {
  return {
    ipAddress: extractIp(req),
    userAgent: req.headers.get("user-agent"),
    deviceInfo: extractDeviceInfo(req),
  };
}

/**
 * Require authentication — returns 401 if not authenticated.
 * Usage:
 *   const auth = await extractAuth(req);
 *   const authCheck = requireAuth(auth);
 *   if (authCheck) return authCheck;  // 401 response
 */
export function requireAuth(auth: AuthContext): Response | null {
  if (!auth.isAuthenticated || !auth.userId) {
    return new Response(
      JSON.stringify({ error: "unauthorized", message: "Authentication required" }),
      { status: 401, headers: { "content-type": "application/json" } },
    );
  }
  return null;
}

/**
 * Require admin role — returns 403 if not admin.
 */
export function requireAdmin(auth: AuthContext): Response | null {
  const authCheck = requireAuth(auth);
  if (authCheck) return authCheck;
  if (auth.role !== "admin" && auth.role !== "superadmin") {
    return new Response(
      JSON.stringify({ error: "forbidden", message: "Admin access required" }),
      { status: 403, headers: { "content-type": "application/json" } },
    );
  }
  return null;
}
