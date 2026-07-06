// =====================================================================
// TournamentHub Pro — Log Sanitizer
// =====================================================================
//
// Automatically masks sensitive data before it reaches log transports.
// Never logs: passwords, tokens, secrets, OTPs, payment signatures,
// API keys, credentials, PII.
// =====================================================================

// ---------------------------------------------------------------------
// Sensitive field names (case-insensitive substring match)
// ---------------------------------------------------------------------

const SENSITIVE_FIELD_PATTERNS = [
  // Auth
  "password",
  "passwd",
  "pwd",
  "token",
  "jwt",
  "authorization",
  "auth",
  "session",
  "refreshtoken",
  "accesstoken",
  "apikey",
  "api_key",
  "secret",
  // OTP / PIN
  "otp",
  "pin",
  "code",
  // Payment
  "signature",
  "webhooksecret",
  "cardnumber",
  "cvv",
  "expiry",
  // Personal
  "aadhaar",
  "pan",
  "ssn",
  "dob",
];

// ---------------------------------------------------------------------
// Fields that should be completely redacted (value replaced with null)
// ---------------------------------------------------------------------

const REDACT_FIELDS = new Set([
  "password",
  "passwordHash",
  "token",
  "accessToken",
  "refreshToken",
  "apiKey",
  "api_key",
  "secret",
  "webhookSecret",
  "webhookSignature",
  "jwt",
  "sessionToken",
  "otp",
  "pin",
  "cvv",
  "cardNumber",
]);

// ---------------------------------------------------------------------
// Check if a field name is sensitive
// ---------------------------------------------------------------------

function isSensitiveField(fieldName: string): boolean {
  const lower = fieldName.toLowerCase();
  return SENSITIVE_FIELD_PATTERNS.some((pattern) => lower.includes(pattern));
}

function shouldRedact(fieldName: string): boolean {
  return REDACT_FIELDS.has(fieldName);
}

// ---------------------------------------------------------------------
// Mask a value (partial reveal for debugging, full redact for secrets)
// ---------------------------------------------------------------------

function maskValue(value: unknown, fieldName: string): unknown {
  // Full redaction for the most sensitive fields
  if (shouldRedact(fieldName)) {
    return "[REDACTED]";
  }

  // Partial masking for other sensitive fields
  if (typeof value === "string") {
    if (value.length <= 4) {
      return "****";
    }
    // Show first 2 + last 2 chars, mask the middle
    return `${value.slice(0, 2)}****${value.slice(-2)}`;
  }

  if (typeof value === "number") {
    return "****";
  }

  return "[MASKED]";
}

// ---------------------------------------------------------------------
// Recursively sanitize an object
// ---------------------------------------------------------------------

export function sanitize(data: unknown): unknown {
  if (data === null || data === undefined) {
    return data;
  }

  if (typeof data !== "object") {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map((item) => sanitize(item));
  }

  const sanitized: Record<string, unknown> = {};
  const obj = data as Record<string, unknown>;

  for (const key of Object.keys(obj)) {
    if (isSensitiveField(key)) {
      sanitized[key] = maskValue(obj[key], key);
    } else if (typeof obj[key] === "object" && obj[key] !== null) {
      sanitized[key] = sanitize(obj[key]);
    } else {
      sanitized[key] = obj[key];
    }
  }

  return sanitized;
}

// ---------------------------------------------------------------------
// Sanitize an HTTP header object (for logging request context)
// ---------------------------------------------------------------------

export function sanitizeHeaders(headers: Record<string, string | string[] | undefined>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (isSensitiveField(key)) {
      result[key] = "[REDACTED]";
    } else if (value !== undefined) {
      result[key] = Array.isArray(value) ? value.join(", ") : value;
    }
  }
  return result;
}
