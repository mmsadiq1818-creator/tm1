// =====================================================================
// Test Helpers — mock factories, JWT generation, assertion utilities
// =====================================================================

import jwt from "jsonwebtoken";
import crypto from "crypto";

// ---------------------------------------------------------------------
// JWT helpers
// ---------------------------------------------------------------------

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;
const ISSUER = process.env.JWT_ISSUER ?? "tournamenthub";
const AUDIENCE = process.env.JWT_AUDIENCE ?? "tournamenthub-clients";

export function createTestJWT(params: {
  userId?: string;
  role?: "user" | "admin" | "superadmin";
  expiresIn?: string;
  type?: "access" | "refresh";
  jti?: string;
}): string {
  return jwt.sign(
    {
      sub: params.userId ?? "test-user-id",
      role: params.role ?? "user",
      type: params.type ?? "access",
      jti: params.jti ?? crypto.randomUUID(),
    },
    ACCESS_SECRET,
    {
      algorithm: "HS256",
      expiresIn: params.expiresIn ?? "15m",
      issuer: ISSUER,
      audience: AUDIENCE,
    },
  );
}

export function createExpiredJWT(params: {
  userId?: string;
  role?: "user" | "admin" | "superadmin";
}): string {
  return jwt.sign(
    {
      sub: params.userId ?? "test-user-id",
      role: params.role ?? "user",
      type: "access",
      jti: crypto.randomUUID(),
    },
    ACCESS_SECRET,
    {
      algorithm: "HS256",
      expiresIn: "-3600s", // expired 1 hour ago (well beyond 30s clock tolerance)
      issuer: ISSUER,
      audience: AUDIENCE,
    },
  );
}

export function createForgedJWT(params: {
  userId?: string;
  role?: string;
}): string {
  // Create a token with a WRONG signature (different secret)
  return jwt.sign(
    {
      sub: params.userId ?? "attacker",
      role: params.role ?? "admin",
      type: "access",
      jti: crypto.randomUUID(),
    },
    "wrong-secret-key",
    {
      algorithm: "HS256",
      expiresIn: "1h",
      issuer: ISSUER,
      audience: AUDIENCE,
    },
  );
}

export function createMalformedJWT(): string {
  return "not.a.valid.jwt.token.at.all";
}

// ---------------------------------------------------------------------
// Webhook signature helper
// ---------------------------------------------------------------------

export function signWebhookPayload(payload: string): string {
  const secret = process.env.SPACEPAY_WEBHOOK_SECRET!;
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

// ---------------------------------------------------------------------
// Mock Request factory
// ---------------------------------------------------------------------

export function createMockRequest(params: {
  method?: string;
  url?: string;
  headers?: Record<string, string>;
  body?: unknown;
  cookies?: Record<string, string>;
}): Request {
  const url = params.url ?? "http://localhost:3000/api/wallet";
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...params.headers,
  };

  if (params.cookies) {
    headers["cookie"] = Object.entries(params.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  const body = params.body ? JSON.stringify(params.body) : undefined;
  return new Request(url, {
    method: params.method ?? "GET",
    headers,
    body,
  });
}

export function createAuthRequest(params: {
  method?: string;
  url?: string;
  token: string;
  body?: unknown;
  headers?: Record<string, string>;
}): Request {
  return createMockRequest({
    method: params.method,
    url: params.url,
    body: params.body,
    headers: {
      authorization: `Bearer ${params.token}`,
      ...params.headers,
    },
  });
}

// ---------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------

export async function expectJsonResponse(response: Response, expectedStatus: number): Promise<any> {
  expect(response.status).toBe(expectedStatus);
  const json = await response.json();
  return json;
}

export async function expectError(response: Response, expectedStatus: number, expectedErrorCode?: string): Promise<any> {
  expect(response.status).toBe(expectedStatus);
  const json = await response.json();
  if (expectedErrorCode) {
    expect(json.error).toBe(expectedErrorCode);
  }
  return json;
}

// ---------------------------------------------------------------------
// Wait helper
// ---------------------------------------------------------------------

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------
// Random ID helper
// ---------------------------------------------------------------------

export function randomId(prefix: string = "test"): string {
  return `${prefix}_${crypto.randomUUID()}`;
}
