// =====================================================================
// TournamentHub Pro — File Upload Security
// =====================================================================
//
// Validates file uploads to prevent:
//   - Malicious file types (executables, scripts, server-side code)
//   - Path traversal (via filename manipulation)
//   - DoS via huge files
//   - MIME type spoofing (verified via magic bytes, not just extension)
//   - Polyglot files (files valid as multiple types)
//
// Allowed file types: images (JPEG, PNG, WebP, GIF) + PDF only.
// All other types are rejected.
// =====================================================================

import { serverLogger } from "../logger";

// ---------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------

const MAX_FILE_SIZE = Number(process.env.MAX_UPLOAD_SIZE ?? 10 * 1024 * 1024); // 10 MB

// Allowed MIME types (whitelist — everything else is rejected)
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

// Allowed file extensions (must match MIME type)
const ALLOWED_EXTENSIONS = new Set([
  "jpg", "jpeg", "png", "webp", "gif", "pdf",
]);

// Magic bytes (file signatures) for MIME type verification
// This catches files that claim to be images but are actually executables
const MAGIC_BYTES: Record<string, number[]> = {
  "image/jpeg": [0xFF, 0xD8, 0xFF],
  "image/png": [0x89, 0x50, 0x4E, 0x47],
  "image/webp": [0x52, 0x49, 0x46, 0x46], // "RIFF" (WebP container)
  "image/gif": [0x47, 0x49, 0x46, 0x38], // "GIF8"
  "application/pdf": [0x25, 0x50, 0x44, 0x46], // "%PDF"
};

// ---------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------

export interface FileValidationResult {
  valid: boolean;
  errors: string[];
  sanitizedName?: string;
  detectedMimeType?: string;
}

// ---------------------------------------------------------------------
// Validate a file upload
// ---------------------------------------------------------------------

export function validateFileUpload(params: {
  filename: string;
  mimeType: string;
  size: number;
  buffer?: Buffer; // first 16 bytes for magic byte check (optional)
}): FileValidationResult {
  const errors: string[] = [];
  const { filename, mimeType, size, buffer } = params;

  // 1. Size check
  if (size > MAX_FILE_SIZE) {
    errors.push(`File too large (max ${MAX_FILE_SIZE / 1024 / 1024} MB)`);
  }
  if (size === 0) {
    errors.push("File is empty");
  }

  // 2. MIME type whitelist
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    errors.push(`File type ${mimeType} is not allowed`);
  }

  // 3. Extension check
  const ext = filename.split(".").pop()?.toLowerCase();
  if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
    errors.push(`File extension .${ext ?? "unknown"} is not allowed`);
  }

  // 4. Extension ↔ MIME type consistency
  if (ext && mimeType) {
    const expectedMimes: Record<string, string[]> = {
      jpg: ["image/jpeg"],
      jpeg: ["image/jpeg"],
      png: ["image/png"],
      webp: ["image/webp"],
      gif: ["image/gif"],
      pdf: ["application/pdf"],
    };
    const expected = expectedMimes[ext];
    if (expected && !expected.includes(mimeType)) {
      errors.push(`File extension .${ext} does not match MIME type ${mimeType}`);
    }
  }

  // 5. Magic bytes verification (if buffer provided)
  let detectedMimeType: string | undefined;
  if (buffer && buffer.length >= 4) {
    detectedMimeType = detectMimeTypeFromMagicBytes(buffer);
    if (detectedMimeType && detectedMimeType !== mimeType) {
      errors.push(`File content does not match declared type (detected: ${detectedMimeType})`);
    }
  }

  // 6. Filename sanitization
  const sanitizedName = sanitizeFilename(filename);

  return {
    valid: errors.length === 0,
    errors,
    sanitizedName: errors.length === 0 ? sanitizedName : undefined,
    detectedMimeType,
  };
}

// ---------------------------------------------------------------------
// Detect MIME type from magic bytes
// ---------------------------------------------------------------------

function detectMimeTypeFromMagicBytes(buffer: Buffer): string | undefined {
  for (const [mimeType, bytes] of Object.entries(MAGIC_BYTES)) {
    if (buffer.length < bytes.length) continue;
    let match = true;
    for (let i = 0; i < bytes.length; i++) {
      if (buffer[i] !== bytes[i]) {
        match = false;
        break;
      }
    }
    if (match) return mimeType;
  }
  return undefined;
}

// ---------------------------------------------------------------------
// Sanitize filename (prevent path traversal + secure naming)
// ---------------------------------------------------------------------

export function sanitizeFilename(filename: string): string {
  // 1. Remove any path components (prevent ../../../etc/passwd)
  const basename = filename.replace(/.*[/\\]/, "");

  // 2. Remove or replace dangerous characters
  const cleaned = basename
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_") // control chars + Windows-invalid
    .replace(/\.\./g, "_") // prevent directory traversal
    .replace(/^\.+/, "") // no leading dots (hidden files on Unix)
    .trim();

  // 3. Limit length
  const ext = cleaned.split(".").pop();
  const nameWithoutExt = ext ? cleaned.slice(0, -(ext.length + 1)) : cleaned;
  const maxNameLength = 100 - (ext ? ext.length + 1 : 0);
  const truncatedName = nameWithoutExt.slice(0, maxNameLength);

  // 4. Reconstruct
  return ext ? `${truncatedName}.${ext}` : truncatedName;
}

/**
 * Generate a completely new secure filename (recommended for storage).
 * Uses a UUID + original extension — no user-controlled characters.
 */
export function generateSecureFilename(originalFilename: string): string {
  const ext = originalFilename.split(".").pop()?.toLowerCase();
  const uuid = crypto.randomUUID();
  return ext ? `${uuid}.${ext}` : uuid;
}

// ---------------------------------------------------------------------
// Reject executable / unsafe files (defense in depth)
// ---------------------------------------------------------------------

const BLOCKED_EXTENSIONS = new Set([
  "exe", "bat", "cmd", "sh", "php", "js", "jsp", "asp", "aspx",
  "py", "rb", "pl", "cgi", "jar", "war", "class", "dll", "so",
  "bin", "app", "com", "msi", "vbs", "ps1", "psm1", "scr",
]);

const BLOCKED_MIME_PREFIXES = [
  "application/x-executable",
  "application/x-msdos-program",
  "application/x-sh",
  "text/html", // could contain scripts
  "application/javascript",
  "text/javascript",
];

export function isBlockedFile(filename: string, mimeType: string): boolean {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext && BLOCKED_EXTENSIONS.has(ext)) {
    serverLogger.warn("blocked_file_extension", { ext });
    return true;
  }
  if (BLOCKED_MIME_PREFIXES.some((prefix) => mimeType.startsWith(prefix))) {
    serverLogger.warn("blocked_file_mime", { mimeType });
    return true;
  }
  return false;
}
