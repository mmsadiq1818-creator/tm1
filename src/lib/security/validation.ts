// =====================================================================
// TournamentHub Pro — Input Validation Schemas (Zod)
// =====================================================================
//
// Server-side validation for every external input. Never trust client
// validation — all data is re-validated on the server.
//
// Protects against:
//   - Invalid data types (e.g. string where number expected)
//   - Unexpected fields (stripped via zod's .strict())
//   - Large payloads (max length / max items enforced)
//   - Malformed JSON (handled at the route layer)
//   - Business rule violations (e.g. amount > 0)
//
// Usage:
//   import { depositSchema } from "@/lib/security/validation";
//
//   const result = depositSchema.safeParse(body);
//   if (!result.success) {
//     return NextResponse.json({ errors: result.error.issues }, { status: 400 });
//   }
//   const { amount, nonce } = result.data;
// =====================================================================

import { z } from "zod";

// ---------------------------------------------------------------------
// Common validators
// ---------------------------------------------------------------------

// UUID/CUID — accept either format (we use CUID in the DB)
export const idSchema = z.string().min(1).max(100);

// Amount in rupees — positive number, max ₹10,00,000
export const amountRupeesSchema = z
  .number()
  .positive("Amount must be positive")
  .max(1000000, "Amount too large")
  .finite()
  .safe();

// Nonce for idempotency — UUID-like string
export const nonceSchema = z
  .string()
  .min(8, "Nonce must be at least 8 characters")
  .max(100, "Nonce too long")
  .regex(/^[a-zA-Z0-9_-]+$/, "Nonce contains invalid characters");

// UPI ID — name@bank format
export const upiIdSchema = z
  .string()
  .min(3, "UPI ID too short")
  .max(50, "UPI ID too long")
  .regex(/^[\w.\-]{2,}@[a-zA-Z]{2,}$/, "Invalid UPI ID format (expected name@bank)");

// Account name — alphanumeric + spaces, 2-100 chars
export const accountNameSchema = z
  .string()
  .trim()
  .min(2, "Account name must be at least 2 characters")
  .max(100, "Account name too long")
  .regex(/^[a-zA-Z0-9\s.\-']+$/, "Account name contains invalid characters");

// Email
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Invalid email address")
  .max(254, "Email too long");

// Phone — Indian format (+91 followed by 10 digits, or 10 digits)
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91[\-\s]?)?[6-9]\d{9}$/, "Invalid phone number (expected 10-digit Indian mobile)");

// Pagination cursor
export const cursorSchema = z.string().max(100).optional();

// Pagination limit
export const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .default(20);

// ---------------------------------------------------------------------
// Auth schemas
// ---------------------------------------------------------------------

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  phone: phoneSchema,
  password: z.string().min(8).max(128),
  selectedGame: z.string().min(1).max(50).optional(),
  inGameName: z.string().max(50).optional(),
  inGameUid: z.string().max(50).optional(),
  referralCode: z.string().max(50).optional(),
});

export const passwordResetRequestSchema = z.object({
  email: emailSchema,
});

export const passwordResetConfirmSchema = z.object({
  token: z.string().min(1).max(200),
  password: z.string().min(8).max(128),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1).max(2000),
});

// ---------------------------------------------------------------------
// Wallet schemas
// ---------------------------------------------------------------------

export const depositSchema = z.object({
  amount: amountRupeesSchema,
  nonce: nonceSchema,
});

export const withdrawalSchema = z.object({
  amount: amountRupeesSchema,
  upiId: upiIdSchema,
  accountName: accountNameSchema,
  nonce: nonceSchema,
});

export const cancelWithdrawalSchema = z.object({});

// ---------------------------------------------------------------------
// Tournament schemas
// ---------------------------------------------------------------------

export const tournamentJoinSchema = z.object({
  entryFee: amountRupeesSchema,
  nonce: nonceSchema,
});

export const prizeDistributionSchema = z.object({
  winners: z
    .array(
      z.object({
        userId: idSchema,
        amount: amountRupeesSchema,
        rank: z.number().int().min(1).max(1000),
      }),
    )
    .min(1, "At least one winner required")
    .max(100, "Too many winners"),
  nonce: nonceSchema,
});

export const refundSchema = z.object({
  refunds: z
    .array(
      z.object({
        userId: idSchema,
        amount: amountRupeesSchema,
      }),
    )
    .min(1, "At least one refund required")
    .max(1000, "Too many refunds"),
  reason: z.string().trim().min(1).max(500),
  nonce: nonceSchema,
});

// ---------------------------------------------------------------------
// Admin schemas
// ---------------------------------------------------------------------

export const adminAdjustWalletSchema = z.object({
  userId: idSchema,
  amount: amountRupeesSchema,
  direction: z.enum(["credit", "debit"]),
  reason: z.string().trim().min(1).max(500),
  nonce: nonceSchema,
});

export const approveWithdrawalSchema = z.object({
  adminNote: z.string().max(500).optional(),
});

export const rejectWithdrawalSchema = z.object({
  rejectionReason: z.string().trim().min(1, "Rejection reason required").max(500),
});

// ---------------------------------------------------------------------
// Webhook schema (Space Pay)
// ---------------------------------------------------------------------

export const spacepayWebhookSchema = z.object({
  event: z.string().min(1).max(100),
  data: z.object({
    order_id: z.string().min(1).max(100),
    payment_id: z.string().min(1).max(100),
    amount: z.number().int().positive(),
    currency: z.literal("INR"),
    status: z.enum(["success", "failed", "expired", "pending"]),
    transaction_id: z.string().optional(),
    paid_at: z.string().optional(),
  }),
});

// ---------------------------------------------------------------------
// Banner schema (admin)
// ---------------------------------------------------------------------

export const bannerSchema = z.object({
  type: z.enum(["critical", "warning", "info", "success", "promo"]),
  title: z.string().trim().min(1).max(200),
  subtitle: z.string().max(500).optional(),
  message: z.string().max(2000).optional(),
  ctaText: z.string().max(50).optional(),
  ctaAction: z.string().max(200).optional(),
  targetScreen: z.enum(["all", "home", "wallet", "tournaments", "profile"]).default("all"),
  targetRole: z.enum(["all", "user", "admin"]).default("all"),
  isDismissible: z.boolean().default(true),
  isActive: z.boolean().default(true),
  priority: z.number().int().min(0).max(100).default(0),
  expiresAt: z.string().datetime().optional(),
});

// ---------------------------------------------------------------------
// File upload schema
// ---------------------------------------------------------------------

export const fileUploadSchema = z.object({
  filename: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(100),
  size: z.number().int().positive().max(10 * 1024 * 1024), // 10 MB max
});

// ---------------------------------------------------------------------
// Helper — parse + format errors
// ---------------------------------------------------------------------

export function formatZodErrors(error: z.ZodError): Array<{ field: string; message: string }> {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "_",
    message: issue.message,
  }));
}

// ---------------------------------------------------------------------
// Helper — safe parse with standardized error response
// ---------------------------------------------------------------------

export function validateBody<T>(
  schema: z.ZodSchema<T>,
  body: unknown,
): { success: true; data: T } | { success: false; errors: Array<{ field: string; message: string }> } {
  const result = schema.safeParse(body);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, errors: formatZodErrors(result.error) };
}
