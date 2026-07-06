// =====================================================================
// TournamentHub Pro — Rate limit configuration
// =====================================================================
//
// Defines independent rate limits for each protected endpoint, with
// per-role overrides (guest / authenticated / admin).
//
// Every limit is configurable via env var with a sensible default.
// Format: RATE_LIMIT_<ENDPOINT>_<ROLE> = "<count>,<windowSeconds>"
// Example: RATE_LIMIT_LOGIN_GUEST=5,60  → 5 attempts per 60s
//
// The sliding-window algorithm gives an effective rate that's between
// the fixed-window and exact-sliding rates — for a 60s window with
// limit N, the worst-case burst is ~2N (across a window boundary),
// but typical steady-state is N per 60s.
//
// Fallback policy: when Redis is unavailable, each endpoint chooses
//   - "fail_open"  → allow the request through (preferred for read-only
//                    / low-risk endpoints — better UX during an outage)
//   - "fail_closed" → reject the request (preferred for sensitive
//                     endpoints like payment / withdrawal — better security)
// =====================================================================

export type UserRole = "guest" | "user" | "admin";
export type FallbackPolicy = "fail_open" | "fail_closed";

export interface RateLimitConfig {
  /** Endpoint identifier — matches RateLimitEndpoint enum values. */
  endpoint: string;
  /** Max requests allowed within the window. */
  limit: number;
  /** Window size in seconds. */
  windowSeconds: number;
  /** What to do if Redis is unavailable. */
  fallback: FallbackPolicy;
  /** Human-readable description for logs / docs. */
  description: string;
}

// ---------------------------------------------------------------------
// Endpoint enum — every protected API surface gets an entry here.
// ---------------------------------------------------------------------

export const RateLimitEndpoint = {
  LOGIN: "login",
  REGISTER: "register",
  OTP_REQUEST: "otp_request",
  OTP_RESEND: "otp_resend",
  PASSWORD_RESET: "password_reset",
  PAYMENT_CREATE: "payment_create",
  TOURNAMENT_JOIN: "tournament_join",
  WITHDRAWAL_REQUEST: "withdrawal_request",
  ADMIN_API: "admin_api",
  // Generic buckets for any future endpoints
  API_DEFAULT: "api_default",
  PUBLIC_READ: "public_read",
} as const;

export type RateLimitEndpointKey = keyof typeof RateLimitEndpoint;
export type RateLimitEndpointValue = (typeof RateLimitEndpoint)[RateLimitEndpointKey];

// ---------------------------------------------------------------------
// Env-var parser — accepts "count,windowSeconds" or just "count"
// ---------------------------------------------------------------------

function parseLimitEnv(envVar: string, defaultLimit: number, defaultWindow: number): { limit: number; windowSeconds: number } {
  const raw = process.env[envVar];
  if (!raw) return { limit: defaultLimit, windowSeconds: defaultWindow };

  const parts = raw.split(",").map((s) => s.trim());
  const limit = Number(parts[0]);
  const windowSeconds = parts[1] ? Number(parts[1]) : defaultWindow;

  if (!Number.isFinite(limit) || limit <= 0) {
    return { limit: defaultLimit, windowSeconds: defaultWindow };
  }
  if (!Number.isFinite(windowSeconds) || windowSeconds <= 0) {
    return { limit, windowSeconds: defaultWindow };
  }
  return { limit, windowSeconds };
}

// ---------------------------------------------------------------------
// Build the config table.
//
// Defaults are conservative — tune via env vars per deployment.
// ---------------------------------------------------------------------

interface EndpointDefaults {
  description: string;
  fallback: FallbackPolicy;
  // per-role defaults: [limit, windowSeconds]
  defaults: Record<UserRole, [number, number]>;
}

const ENDPOINT_DEFAULTS: Record<string, EndpointDefaults> = {
  [RateLimitEndpoint.LOGIN]: {
    description: "POST /api/auth/login — brute-force protection",
    fallback: "fail_closed", // sensitive: block if Redis is down
    defaults: {
      guest: [5, 60],     // 5 attempts / minute
      user: [10, 60],
      admin: [20, 60],
    },
  },
  [RateLimitEndpoint.REGISTER]: {
    description: "POST /api/auth/register — anti-spam",
    fallback: "fail_closed",
    defaults: {
      guest: [3, 3600],   // 3 registrations per hour per IP
      user: [3, 3600],
      admin: [50, 3600],
    },
  },
  [RateLimitEndpoint.OTP_REQUEST]: {
    description: "POST /api/auth/otp — OTP brute-force protection",
    fallback: "fail_closed",
    defaults: {
      guest: [3, 300],    // 3 OTP requests per 5 min
      user: [5, 300],
      admin: [20, 300],
    },
  },
  [RateLimitEndpoint.OTP_RESEND]: {
    description: "POST /api/auth/otp/resend — stricter than OTP request",
    fallback: "fail_closed",
    defaults: {
      guest: [2, 300],
      user: [3, 300],
      admin: [10, 300],
    },
  },
  [RateLimitEndpoint.PASSWORD_RESET]: {
    description: "POST /api/auth/password-reset — anti-enumeration",
    fallback: "fail_closed",
    defaults: {
      guest: [3, 3600],   // 3 resets per hour
      user: [5, 3600],
      admin: [20, 3600],
    },
  },
  [RateLimitEndpoint.PAYMENT_CREATE]: {
    description: "POST /api/payment/create — anti-abuse on payment gateway",
    fallback: "fail_closed",
    defaults: {
      guest: [0, 1],      // guests can't pay
      user: [10, 60],     // 10 payment attempts / min
      admin: [50, 60],
    },
  },
  [RateLimitEndpoint.TOURNAMENT_JOIN]: {
    description: "POST /api/tournaments/:id/join — anti-bot",
    fallback: "fail_open", // don't block paying users during Redis outage
    defaults: {
      guest: [0, 1],
      user: [20, 60],     // 20 joins / min — reasonable for multi-lobby join
      admin: [100, 60],
    },
  },
  [RateLimitEndpoint.WITHDRAWAL_REQUEST]: {
    description: "POST /api/wallet/withdraw — anti-fraud",
    fallback: "fail_closed", // sensitive: block if Redis is down
    defaults: {
      guest: [0, 1],
      user: [3, 3600],    // 3 withdrawals per hour
      admin: [50, 3600],
    },
  },
  [RateLimitEndpoint.ADMIN_API]: {
    description: "/api/admin/* — admin abuse protection",
    fallback: "fail_closed",
    defaults: {
      guest: [0, 1],      // guests can't access admin API
      user: [0, 1],       // neither can regular users
      admin: [300, 60],   // 300 admin ops / min
    },
  },
  [RateLimitEndpoint.API_DEFAULT]: {
    description: "Default for any unclassified /api/* route",
    fallback: "fail_open",
    defaults: {
      guest: [60, 60],
      user: [120, 60],
      admin: [300, 60],
    },
  },
  [RateLimitEndpoint.PUBLIC_READ]: {
    description: "Public read endpoints (tournaments list, leaderboard, etc.)",
    fallback: "fail_open",
    defaults: {
      guest: [120, 60],
      user: [200, 60],
      admin: [500, 60],
    },
  },
};

// ---------------------------------------------------------------------
// Public API — getRateLimitConfig(endpoint, role)
// ---------------------------------------------------------------------

const configCache = new Map<string, RateLimitConfig>();

function envVarName(endpoint: string, role: UserRole): string {
  const endpointUpper = endpoint.toUpperCase();
  const roleUpper = role.toUpperCase();
  return `RATE_LIMIT_${endpointUpper}_${roleUpper}`;
}

export function getRateLimitConfig(
  endpoint: string,
  role: UserRole,
): RateLimitConfig {
  const cacheKey = `${endpoint}:${role}`;
  const cached = configCache.get(cacheKey);
  if (cached) return cached;

  const defaults = ENDPOINT_DEFAULTS[endpoint] ?? ENDPOINT_DEFAULTS[RateLimitEndpoint.API_DEFAULT];
  const [defaultLimit, defaultWindow] = defaults.defaults[role];
  const { limit, windowSeconds } = parseLimitEnv(
    envVarName(endpoint, role),
    defaultLimit,
    defaultWindow,
  );

  const config: RateLimitConfig = {
    endpoint,
    limit,
    windowSeconds,
    fallback: defaults.fallback,
    description: defaults.description,
  };

  configCache.set(cacheKey, config);
  return config;
}

// ---------------------------------------------------------------------
// Helper — list all configured endpoints (used by /api/admin/rate-limits)
// ---------------------------------------------------------------------

export function listAllRateLimitConfigs(): Array<RateLimitConfig & { role: UserRole }> {
  const out: Array<RateLimitConfig & { role: UserRole }> = [];
  const roles: UserRole[] = ["guest", "user", "admin"];
  for (const endpoint of Object.keys(ENDPOINT_DEFAULTS)) {
    for (const role of roles) {
      out.push({ ...getRateLimitConfig(endpoint, role), role });
    }
  }
  return out;
}

// ---------------------------------------------------------------------
// Role resolution — callers pass userId + role; if unknown, treat as guest.
// ---------------------------------------------------------------------

export function resolveRole(opts: { userId?: string | null; role?: string | null }): UserRole {
  const role = (opts.role ?? "").toLowerCase();
  if (role === "admin" || role === "superadmin") return "admin";
  if (opts.userId) return "user";
  return "guest";
}
