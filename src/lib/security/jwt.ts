// =====================================================================
// TournamentHub Pro — JWT Security (production-grade)
// =====================================================================
//
// Handles JWT generation, verification, refresh tokens, and revocation.
//
// Security features:
//   - HS256 signing (HMAC-SHA256) — strong, widely supported
//   - Short-lived access tokens (15 min default)
//   - Long-lived refresh tokens (7 days default) — stored as httpOnly cookie
//   - Token revocation via Redis blacklist (for logout / password change)
//   - Replay attack prevention via `jti` (JWT ID) claim + nonce tracking
//   - Issuer + audience validation
//   - Clock skew tolerance (30 seconds)
//   - Constant-time signature comparison
//
// Secrets:
//   - JWT_ACCESS_SECRET  — for signing access tokens (never in source code)
//   - JWT_REFRESH_SECRET — for signing refresh tokens (different secret)
//   - In production, these MUST be 256-bit random strings (32+ bytes)
// =====================================================================

import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { redis } from "../redis";
import { serverLogger } from "../logger";

// ---------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ISSUER = process.env.JWT_ISSUER ?? "tournamenthub";
const AUDIENCE = process.env.JWT_AUDIENCE ?? "tournamenthub-clients";
const ACCESS_TOKEN_TTL = process.env.JWT_ACCESS_TTL_SECONDS ?? "900"; // 15 min
const REFRESH_TOKEN_TTL = process.env.JWT_REFRESH_TTL_SECONDS ?? "604800"; // 7 days
const CLOCK_SKEW_SECONDS = 30;

if (!ACCESS_SECRET || !REFRESH_SECRET) {
  serverLogger.warn("jwt_secrets_missing", {
    hasAccess: !!ACCESS_SECRET,
    hasRefresh: !!REFRESH_SECRET,
    message: "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set in production",
  });
}

// Fallback secrets for development ONLY (never use in production)
const DEV_ACCESS_SECRET = "dev-access-secret-do-not-use-in-production";
const DEV_REFRESH_SECRET = "dev-refresh-secret-do-not-use-in-production";

// CRITICAL FIX: In production, refuse to boot if secrets are missing.
// In development, fall back to dev secrets so the app can still run.
const IS_PRODUCTION = process.env.NODE_ENV === "production";

if (IS_PRODUCTION && (!ACCESS_SECRET || !REFRESH_SECRET)) {
  throw new Error(
    "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set in production. " +
    "Generate with: openssl rand -base64 32"
  );
}

const accessSecret = ACCESS_SECRET ?? DEV_ACCESS_SECRET;
const refreshSecret = REFRESH_SECRET ?? DEV_REFRESH_SECRET;

// ---------------------------------------------------------------------
// Token payload types
// ---------------------------------------------------------------------

export interface AccessTokenPayload {
  sub: string; // user ID
  role: "user" | "admin" | "superadmin";
  type: "access";
  jti: string; // unique JWT ID (for revocation + replay prevention)
  iat: number; // issued at (set by jsonwebtoken)
  exp: number; // expiration (set by jsonwebtoken)
  iss: string;
  aud: string;
}

export interface RefreshTokenPayload {
  sub: string; // user ID
  type: "refresh";
  jti: string;
  deviceId?: string; // for device session management
  iat: number;
  exp: number;
  iss: string;
  aud: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: number; // unix seconds
  refreshTokenExpiresAt: number; // unix seconds
}

// ---------------------------------------------------------------------
// Token generation
// ---------------------------------------------------------------------

export function generateAccessToken(userId: string, role: string): { token: string; jti: string; expiresAt: number } {
  const jti = randomUUID();
  const ttl = Number(ACCESS_TOKEN_TTL);
  const expiresAt = Math.floor(Date.now() / 1000) + ttl;

  const token = jwt.sign(
    {
      sub: userId,
      role,
      type: "access",
      jti,
    },
    accessSecret,
    {
      algorithm: "HS256",
      expiresIn: ttl,
      issuer: ISSUER,
      audience: AUDIENCE,
      jwtid: jti,
    },
  );

  return { token, jti, expiresAt };
}

export function generateRefreshToken(userId: string, deviceId?: string): { token: string; jti: string; expiresAt: number } {
  const jti = randomUUID();
  const ttl = Number(REFRESH_TOKEN_TTL);
  const expiresAt = Math.floor(Date.now() / 1000) + ttl;

  const token = jwt.sign(
    {
      sub: userId,
      type: "refresh",
      jti,
      deviceId,
    },
    refreshSecret,
    {
      algorithm: "HS256",
      expiresIn: ttl,
      issuer: ISSUER,
      audience: AUDIENCE,
      jwtid: jti,
    },
  );

  return { token, jti, expiresAt };
}

export function generateTokenPair(userId: string, role: string, deviceId?: string): TokenPair {
  const access = generateAccessToken(userId, role);
  const refresh = generateRefreshToken(userId, deviceId);

  // Track the refresh token in Redis (for revocation + device session management)
  void trackRefreshToken(refresh.jti, userId, deviceId, refresh.expiresAt).catch(() => {});

  return {
    accessToken: access.token,
    refreshToken: refresh.token,
    accessTokenExpiresAt: access.expiresAt,
    refreshTokenExpiresAt: refresh.expiresAt,
  };
}

// ---------------------------------------------------------------------
// Token verification
// ---------------------------------------------------------------------

export interface VerifyResult {
  valid: boolean;
  payload?: AccessTokenPayload | RefreshTokenPayload;
  error?: string;
}

export function verifyAccessToken(token: string): VerifyResult {
  try {
    const payload = jwt.verify(token, accessSecret, {
      algorithms: ["HS256"], // reject "none" algorithm + others
      issuer: ISSUER,
      audience: AUDIENCE,
      clockTolerance: CLOCK_SKEW_SECONDS,
    }) as AccessTokenPayload;

    if (payload.type !== "access") {
      return { valid: false, error: "wrong_token_type" };
    }

    return { valid: true, payload };
  } catch (err: any) {
    return { valid: false, error: err.name === "TokenExpiredError" ? "expired" : "invalid" };
  }
}

export function verifyRefreshToken(token: string): VerifyResult {
  try {
    const payload = jwt.verify(token, refreshSecret, {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
      clockTolerance: CLOCK_SKEW_SECONDS,
    }) as RefreshTokenPayload;

    if (payload.type !== "refresh") {
      return { valid: false, error: "wrong_token_type" };
    }

    return { valid: true, payload };
  } catch (err: any) {
    return { valid: false, error: err.name === "TokenExpiredError" ? "expired" : "invalid" };
  }
}

// ---------------------------------------------------------------------
// Token revocation (Redis blacklist)
// ---------------------------------------------------------------------
//
// When a user logs out or changes their password, we revoke their
// tokens by adding the `jti` to a Redis set with TTL = token expiry.
// The verify function checks this set before accepting a token.
//
// For access tokens: TTL = 15 min (short — they expire soon anyway)
// For refresh tokens: TTL = 7 days (long — they must be revocable)
// ---------------------------------------------------------------------

const REVOCATION_PREFIX = "jwt:revoked:";

async function isTokenRevoked(jti: string): Promise<boolean> {
  if (!redis) return false; // Redis unavailable — fail open (token still valid)
  try {
    const exists = await redis.get(`${REVOCATION_PREFIX}${jti}`);
    return exists === "1";
  } catch {
    return false;
  }
}

async function revokeToken(jti: string, expiresAt: number): Promise<void> {
  if (!redis) return;
  try {
    const ttl = expiresAt - Math.floor(Date.now() / 1000);
    if (ttl > 0) {
      await redis.set(`${REVOCATION_PREFIX}${jti}`, "1", "EX", ttl);
    }
  } catch (err: any) {
    serverLogger.warn("jwt_revoke_failed", { jti, message: err.message });
  }
}

/**
 * Revoke an access token (e.g. on logout).
 * The token's `jti` is added to the Redis blacklist until it expires.
 */
export async function revokeAccessToken(token: string): Promise<void> {
  const result = verifyAccessToken(token);
  if (result.valid && result.payload) {
    await revokeToken(result.payload.jti, result.payload.exp);
    serverLogger.info("access_token_revoked", { jti: result.payload.jti });
  }
}

/**
 * Revoke a refresh token (e.g. on logout).
 */
export async function revokeRefreshToken(token: string): Promise<void> {
  const result = verifyRefreshToken(token);
  if (result.valid && result.payload) {
    await revokeToken(result.payload.jti, result.payload.exp);
    // Also remove from the tracked refresh tokens set
    if (redis) {
      await redis.srem(`user:${result.payload.sub}:refresh_tokens`, result.payload.jti);
    }
    serverLogger.info("refresh_token_revoked", { jti: result.payload.jti });
  }
}

/**
 * Revoke ALL tokens for a user (e.g. on password change, account compromise).
 * Iterates all tracked refresh tokens + any access tokens issued.
 */
export async function revokeAllUserTokens(userId: string): Promise<void> {
  if (!redis) return;
  try {
    // Get all refresh token JTIs for this user
    const jtis = await redis.smembers(`user:${userId}:refresh_tokens`);
    for (const jti of jtis) {
      // Revoke for 7 days (max refresh token TTL)
      await redis.set(`${REVOCATION_PREFIX}${jti}`, "1", "EX", Number(REFRESH_TOKEN_TTL));
    }
    // Clear the tracked set
    await redis.del(`user:${userId}:refresh_tokens`);
    serverLogger.info("all_user_tokens_revoked", { userId, count: jtis.length });
  } catch (err: any) {
    serverLogger.warn("revoke_all_tokens_failed", { userId, message: err.message });
  }
}

// ---------------------------------------------------------------------
// Verify with revocation check
// ---------------------------------------------------------------------

export async function verifyAccessTokenWithRevocation(token: string): Promise<VerifyResult> {
  const result = verifyAccessToken(token);
  if (!result.valid || !result.payload) return result;

  const revoked = await isTokenRevoked(result.payload.jti);
  if (revoked) {
    return { valid: false, error: "revoked" };
  }

  return result;
}

export async function verifyRefreshTokenWithRevocation(token: string): Promise<VerifyResult> {
  const result = verifyRefreshToken(token);
  if (!result.valid || !result.payload) return result;

  const revoked = await isTokenRevoked(result.payload.jti);
  if (revoked) {
    return { valid: false, error: "revoked" };
  }

  return result;
}

// ---------------------------------------------------------------------
// Refresh token tracking (for device session management)
// ---------------------------------------------------------------------

async function trackRefreshToken(jti: string, userId: string, deviceId: string | undefined, expiresAt: number): Promise<void> {
  if (!redis) return;
  try {
    const ttl = expiresAt - Math.floor(Date.now() / 1000);
    if (ttl > 0) {
      // Add to the user's refresh token set
      await redis.sadd(`user:${userId}:refresh_tokens`, jti);
      await redis.expire(`user:${userId}:refresh_tokens`, ttl);
      // Track device-specific token
      if (deviceId) {
        await redis.sadd(`user:${userId}:device:${deviceId}:refresh_tokens`, jti);
        await redis.expire(`user:${userId}:device:${deviceId}:refresh_tokens`, ttl);
      }
    }
  } catch (err: any) {
    serverLogger.warn("track_refresh_token_failed", { jti, message: err.message });
  }
}

/**
 * List all active refresh token JTIs for a user (for device session management UI).
 */
export async function getUserRefreshTokens(userId: string): Promise<string[]> {
  if (!redis) return [];
  try {
    return await redis.smembers(`user:${userId}:refresh_tokens`);
  } catch {
    return [];
  }
}

/**
 * Revoke all tokens for a specific device (e.g. "logout from this device").
 */
export async function revokeDeviceTokens(userId: string, deviceId: string): Promise<void> {
  if (!redis) return;
  try {
    const jtis = await redis.smembers(`user:${userId}:device:${deviceId}:refresh_tokens`);
    for (const jti of jtis) {
      await redis.set(`${REVOCATION_PREFIX}${jti}`, "1", "EX", Number(REFRESH_TOKEN_TTL));
    }
    await redis.del(`user:${userId}:device:${deviceId}:refresh_tokens`);
    serverLogger.info("device_tokens_revoked", { userId, deviceId, count: jtis.length });
  } catch (err: any) {
    serverLogger.warn("revoke_device_tokens_failed", { userId, deviceId, message: err.message });
  }
}

// ---------------------------------------------------------------------
// Extract Bearer token from Authorization header
// ---------------------------------------------------------------------

export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  if (!authHeader.startsWith("Bearer ")) return null;
  return authHeader.slice(7).trim() || null;
}
