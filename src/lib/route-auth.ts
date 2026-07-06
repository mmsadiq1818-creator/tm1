// =====================================================================
// TournamentHub Pro — Route-handler auth helper
// =====================================================================
//
// Extracts the authenticated user's ID and role from a Request.
// Used by API route handlers to identify the caller.
//
// Supports three auth mechanisms (in priority order):
//   1. Bearer token (Authorization: Bearer <jwt>)
//   2. Session cookie (next-auth.session-token or custom "session")
//   3. Headers from an upstream auth gateway (x-user-id, x-user-role)
//
// Returns { userId: null, role: "guest" } if unauthenticated.
//
// NOTE: This does NOT verify the JWT signature — that's the job of the
// auth middleware. This helper only decodes the payload to identify the
// caller for rate-limiting and authorization checks.
// =====================================================================

export interface AuthContext {
  userId: string | null;
  role: "guest" | "user" | "admin" | "superadmin";
  isAuthenticated: boolean;
}

function decodeJwtPayload(token: string): { sub?: string; userId?: string; role?: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = Buffer.from(padded, "base64").toString("utf-8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function extractAuth(req: Request): AuthContext {
  // 1. Bearer token
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    const payload = decodeJwtPayload(token);
    if (payload) {
      const userId = payload.sub ?? payload.userId ?? null;
      const role = (payload.role ?? "user").toLowerCase();
      return {
        userId,
        role: role as AuthContext["role"],
        isAuthenticated: !!userId,
      };
    }
  }

  // 2. Session cookie
  const cookieHeader = req.headers.get("cookie") ?? "";
  for (const cookie of cookieHeader.split(";")) {
    const [name, ...valueParts] = cookie.trim().split("=");
    const value = valueParts.join("=");
    if (name === "session" || name === "next-auth.session-token") {
      const payload = decodeJwtPayload(value);
      if (payload) {
        const userId = payload.sub ?? payload.userId ?? null;
        const role = (payload.role ?? "user").toLowerCase();
        return {
          userId,
          role: role as AuthContext["role"],
          isAuthenticated: !!userId,
        };
      }
    }
  }

  // 3. Upstream gateway headers
  const userIdHeader = req.headers.get("x-user-id");
  const roleHeader = req.headers.get("x-user-role");
  if (userIdHeader) {
    return {
      userId: userIdHeader,
      role: (roleHeader ?? "user").toLowerCase() as AuthContext["role"],
      isAuthenticated: true,
    };
  }

  return { userId: null, role: "guest", isAuthenticated: false };
}

/**
 * Extract client IP from a Request. Respects X-Forwarded-For.
 */
export function extractIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const ips = xff.split(",").map((s) => s.trim()).filter(Boolean);
    if (ips.length > 0) return ips[0];
  }
  const xRealIp = req.headers.get("x-real-ip");
  if (xRealIp) return xRealIp.trim();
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
 *   const auth = extractAuth(req);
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
