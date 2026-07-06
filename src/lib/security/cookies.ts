// =====================================================================
// TournamentHub Pro — Secure Cookie Helpers
// =====================================================================
//
// Sets cookies with security flags per OWASP:
//   - HttpOnly: prevents JavaScript access (XSS protection)
//   - Secure: only sent over HTTPS (set automatically in production)
//   - SameSite=Lax: prevents CSRF (strict would break top-level nav)
//   - Path=/: available across the app
//   - Max-Age: explicit expiration (never persistent beyond session)
//
// Used for:
//   - Refresh token (httpOnly cookie — never accessible to JS)
//   - CSRF token (httpOnly cookie + double-submit pattern)
//   - Session ID (if using cookie-based sessions)
// =====================================================================

import { NextResponse } from "next/server";

export interface SecureCookieOptions {
  name: string;
  value: string;
  maxAgeSeconds: number;
  httpOnly?: boolean; // default true
  secure?: boolean; // default: true in production
  sameSite?: "strict" | "lax" | "none"; // default "lax"
  path?: string; // default "/"
  domain?: string;
}

const IS_PRODUCTION = process.env.NODE_ENV === "production";

/**
 * Set a secure cookie on a NextResponse.
 */
export function setSecureCookie(
  res: NextResponse,
  options: SecureCookieOptions,
): void {
  res.cookies.set({
    name: options.name,
    value: options.value,
    httpOnly: options.httpOnly ?? true,
    secure: options.secure ?? IS_PRODUCTION,
    sameSite: options.sameSite ?? "lax",
    path: options.path ?? "/",
    maxAge: options.maxAgeSeconds,
    domain: options.domain,
  });
}

/**
 * Clear a cookie (for logout).
 */
export function clearCookie(
  res: NextResponse,
  name: string,
  path: string = "/",
): void {
  res.cookies.set({
    name,
    value: "",
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: "lax",
    path,
    maxAge: 0,
  });
}

// ---------------------------------------------------------------------
// Refresh token cookie helpers
// ---------------------------------------------------------------------

const REFRESH_TOKEN_COOKIE = "refresh_token";
const REFRESH_TOKEN_TTL = 7 * 24 * 60 * 60; // 7 days (matches JWT_REFRESH_TTL)

export function setRefreshTokenCookie(res: NextResponse, token: string): void {
  setSecureCookie(res, {
    name: REFRESH_TOKEN_COOKIE,
    value: token,
    maxAgeSeconds: REFRESH_TOKEN_TTL,
    httpOnly: true, // NEVER accessible to JavaScript
    secure: IS_PRODUCTION,
    sameSite: "lax", // allows top-level navigation but blocks CSRF
    path: "/api/auth", // only sent to auth endpoints
  });
}

export function clearRefreshTokenCookie(res: NextResponse): void {
  clearCookie(res, REFRESH_TOKEN_COOKIE, "/api/auth");
}

export function getRefreshTokenFromCookies(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const cookies = parseCookies(cookieHeader);
  return cookies[REFRESH_TOKEN_COOKIE] ?? null;
}

function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  for (const cookie of cookieHeader.split(";")) {
    const [name, ...valueParts] = cookie.trim().split("=");
    if (name) {
      cookies[name] = valueParts.join("=");
    }
  }
  return cookies;
}

// ---------------------------------------------------------------------
// CSRF token cookie (double-submit pattern)
// ---------------------------------------------------------------------

const CSRF_COOKIE = "csrf_token";
const CSRF_TOKEN_TTL = 60 * 60; // 1 hour

export function setCsrfCookie(res: NextResponse, token: string): void {
  // CSRF cookie is NOT httpOnly — JavaScript needs to read it to send
  // the token in the X-CSRF-Token header (double-submit pattern)
  setSecureCookie(res, {
    name: CSRF_COOKIE,
    value: token,
    maxAgeSeconds: CSRF_TOKEN_TTL,
    httpOnly: false,
    secure: IS_PRODUCTION,
    sameSite: "lax",
    path: "/",
  });
}

export function clearCsrfCookie(res: NextResponse): void {
  clearCookie(res, CSRF_COOKIE);
}

export function getCsrfTokenFromCookies(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const cookies = parseCookies(cookieHeader);
  return cookies[CSRF_COOKIE] ?? null;
}
