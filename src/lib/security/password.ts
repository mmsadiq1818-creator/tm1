// =====================================================================
// TournamentHub Pro — Password Security (Argon2id)
// =====================================================================
//
// Production-grade password hashing using Argon2id (the recommended
// algorithm by OWASP / RFC 9106). Argon2id is resistant to:
//   - GPU cracking attacks (memory-hard)
//   - Side-channel attacks (data-independent memory access)
//   - Time-memory trade-off attacks
//
// Also enforces a strong password policy per NIST SP 800-63B:
//   - Minimum 8 characters
//   - Maximum 128 characters (prevent DoS via huge inputs)
//   - At least 1 lowercase, 1 uppercase, 1 digit, 1 special char
//   - Not in the common-passwords blocklist
//   - Not the user's email/phone (checked at the API layer)
// =====================================================================

import argon2 from "argon2";
import { z } from "zod";
import { serverLogger } from "../logger";

// ---------------------------------------------------------------------
// Argon2 parameters (OWASP-recommended as of 2024)
// ---------------------------------------------------------------------
//
// These are tuned for ~250ms hash time on a typical server CPU,
// providing strong resistance against offline cracking while keeping
// login latency acceptable.
// ---------------------------------------------------------------------

const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id, // hybrid mode — best of argon2i + argon2d
  memoryCost: 19456, // 19 MiB (OWASP minimum)
  timeCost: 2, // 2 iterations
  parallelism: 1, // single thread (most servers)
  hashLength: 32, // 256-bit hash
};

// ---------------------------------------------------------------------
// Password policy (NIST SP 800-63B compliant)
// ---------------------------------------------------------------------

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`)
  .regex(/[a-z]/, "Password must contain at least 1 lowercase letter")
  .regex(/[A-Z]/, "Password must contain at least 1 uppercase letter")
  .regex(/[0-9]/, "Password must contain at least 1 digit")
  .regex(/[^a-zA-Z0-9]/, "Password must contain at least 1 special character");

export interface PasswordValidationResult {
  valid: boolean;
  errors: string[];
}

// ---------------------------------------------------------------------
// Common password blocklist (top 1000 most-cracked passwords)
// ---------------------------------------------------------------------
// In production, use a full list like SecLists/rockyou.txt.gz.
// Here we include a small sample; the API layer should check against
// a comprehensive list.

const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789",
  "qwerty123", "abc12345", "letmein1", "welcome1", "admin123",
  "iloveyou1", "monkey123", "football1", "baseball1", "dragon123",
  "master123", "sunshine1", "ashley123", "bailey123", "shadow123",
  "Password!", "Password1!", "Welcome1!", "Admin123!", "P@ssw0rd",
  "P@ssword1", "Passw0rd!", "Qwerty1!", "Abc12345!", "Welcome123",
]);

function isCommonPassword(password: string): boolean {
  return COMMON_PASSWORDS.has(password.toLowerCase());
}

// ---------------------------------------------------------------------
// Password validation (full policy check)
// ---------------------------------------------------------------------

export function validatePassword(password: string, userEmail?: string): PasswordValidationResult {
  const errors: string[] = [];

  // Length check (also enforced by zod, but we want custom messages)
  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.push(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`);
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    errors.push(`Password must be at most ${PASSWORD_MAX_LENGTH} characters`);
  }

  // Character class requirements
  if (!/[a-z]/.test(password)) errors.push("Password must contain at least 1 lowercase letter");
  if (!/[A-Z]/.test(password)) errors.push("Password must contain at least 1 uppercase letter");
  if (!/[0-9]/.test(password)) errors.push("Password must contain at least 1 digit");
  if (!/[^a-zA-Z0-9]/.test(password)) errors.push("Password must contain at least 1 special character");

  // Common password check
  if (isCommonPassword(password)) {
    errors.push("Password is too common — choose a more unique password");
  }

  // Email check (prevent password = email)
  if (userEmail && password.toLowerCase().includes(userEmail.toLowerCase())) {
    errors.push("Password must not contain your email address");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ---------------------------------------------------------------------
// Hash + verify
// ---------------------------------------------------------------------

/**
 * Hash a password using Argon2id.
 * Returns the hash string (includes salt + parameters, so we don't
 * store the salt separately).
 */
export async function hashPassword(password: string): Promise<string> {
  try {
    return await argon2.hash(password, ARGON2_OPTIONS);
  } catch (err: any) {
    serverLogger.error("password_hash_failed", { message: err.message });
    throw new Error("Failed to hash password");
  }
}

/**
 * Verify a password against an Argon2 hash.
 * Returns true if the password matches.
 * Uses constant-time comparison (argon2 library handles this).
 */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch (err: any) {
    // Invalid hash format, etc. — log + return false (don't leak info)
    serverLogger.warn("password_verify_failed", { message: err.message });
    return false;
  }
}

/**
 * Check if a hash needs to be re-hashed (parameters changed).
 * Useful when upgrading Argon2 parameters — re-hash on next login.
 *
 * NOTE: argon2 v0.31+ removed the decodeHash function. We detect
 * rehash need by checking if the hash starts with the expected
 * parameter prefix. If the algorithm or parameters changed, the
 * prefix won't match.
 */
export function needsRehash(hash: string): boolean {
  try {
    // Argon2id hashes look like: $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
    // If our params change, the m=/t=/p= values won't match
    const expectedPrefix = `$argon2id$v=19$m=${ARGON2_OPTIONS.memoryCost},t=${ARGON2_OPTIONS.timeCost},p=${ARGON2_OPTIONS.parallelism}`;
    return !hash.startsWith(expectedPrefix);
  } catch {
    return true; // can't decode → rehash
  }
}

// ---------------------------------------------------------------------
// Secure password reset token generation
// ---------------------------------------------------------------------

import { randomBytes } from "crypto";

/**
 * Generate a cryptographically secure password reset token.
 * Returns a URL-safe base64 string (32 bytes = 256 bits of entropy).
 */
export function generatePasswordResetToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Generate a secure OTP code (6 digits, cryptographically random).
 */
export function generateOtpCode(length: number = 6): string {
  const digits = "0123456789";
  let code = "";
  const bytes = randomBytes(length);
  for (let i = 0; i < length; i++) {
    code += digits[bytes[i] % 10];
  }
  return code;
}
