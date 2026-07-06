// =====================================================================
// TournamentHub Pro — Standardized payment error codes
// =====================================================================
//
// Every payment error returns a consistent JSON shape:
//   {
//     "error": "<code>",
//     "message": "<human-readable description>",
//     "details": { ... }  // optional, for debugging
//   }
//
// HTTP status codes:
//   400 — client error (invalid amount, invalid request)
//   401 — authentication required
//   402 — payment required (payment failed, expired)
//   409 — conflict (duplicate, already processed)
//   422 — unprocessable (validation failed)
//   500 — internal error (never expose internals; return generic message)
// =====================================================================

import { NextResponse } from "next/server";

export type PaymentErrorCode =
  | "INVALID_AMOUNT"
  | "INVALID_PAYMENT_REFERENCE"
  | "INVALID_SIGNATURE"
  | "PAYMENT_EXPIRED"
  | "PAYMENT_NOT_FOUND"
  | "DUPLICATE_TRANSACTION"
  | "PAYMENT_ALREADY_PROCESSED"
  | "PAYMENT_FAILED"
  | "PAYMENT_PENDING"
  | "INSUFFICIENT_BALANCE"
  | "WALLET_NOT_FOUND"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export interface PaymentError {
  code: PaymentErrorCode;
  message: string;
  httpStatus: number;
  details?: Record<string, unknown>;
}

// ---------------------------------------------------------------------
// Error factory — each error has a fixed code + HTTP status
// ---------------------------------------------------------------------

export const PaymentErrors = {
  INVALID_AMOUNT: (details?: Record<string, unknown>): PaymentError => ({
    code: "INVALID_AMOUNT",
    message: "The payment amount is invalid. Amount must be a positive number within platform limits.",
    httpStatus: 400,
    details,
  }),

  INVALID_PAYMENT_REFERENCE: (details?: Record<string, unknown>): PaymentError => ({
    code: "INVALID_PAYMENT_REFERENCE",
    message: "The payment reference (order ID) is invalid or not found.",
    httpStatus: 400,
    details,
  }),

  INVALID_SIGNATURE: (details?: Record<string, unknown>): PaymentError => ({
    code: "INVALID_SIGNATURE",
    message: "Webhook signature verification failed. The request could not be authenticated.",
    httpStatus: 401,
    details,
  }),

  PAYMENT_EXPIRED: (details?: Record<string, unknown>): PaymentError => ({
    code: "PAYMENT_EXPIRED",
    message: "The QR code has expired. Please generate a new payment request.",
    httpStatus: 402,
    details,
  }),

  PAYMENT_NOT_FOUND: (details?: Record<string, unknown>): PaymentError => ({
    code: "PAYMENT_NOT_FOUND",
    message: "No payment found for the given reference.",
    httpStatus: 404,
    details,
  }),

  DUPLICATE_TRANSACTION: (details?: Record<string, unknown>): PaymentError => ({
    code: "DUPLICATE_TRANSACTION",
    message: "This transaction has already been processed. Duplicate webhook delivery detected.",
    httpStatus: 409,
    details,
  }),

  PAYMENT_ALREADY_PROCESSED: (details?: Record<string, unknown>): PaymentError => ({
    code: "PAYMENT_ALREADY_PROCESSED",
    message: "This payment has already been processed and coins have been credited.",
    httpStatus: 409,
    details,
  }),

  PAYMENT_FAILED: (details?: Record<string, unknown>): PaymentError => ({
    code: "PAYMENT_FAILED",
    message: "The payment was rejected by the payment provider.",
    httpStatus: 402,
    details,
  }),

  PAYMENT_PENDING: (details?: Record<string, unknown>): PaymentError => ({
    code: "PAYMENT_PENDING",
    message: "The payment is still pending. Please complete the payment within the QR expiration time.",
    httpStatus: 202,
    details,
  }),

  WALLET_NOT_FOUND: (details?: Record<string, unknown>): PaymentError => ({
    code: "WALLET_NOT_FOUND",
    message: "Wallet not found for the specified user.",
    httpStatus: 404,
    details,
  }),

  RATE_LIMITED: (details?: Record<string, unknown>): PaymentError => ({
    code: "RATE_LIMITED",
    message: "Too many payment requests. Please try again later.",
    httpStatus: 429,
    details,
  }),

  INTERNAL_ERROR: (details?: Record<string, unknown>): PaymentError => ({
    code: "INTERNAL_ERROR",
    message: "An internal error occurred. Please try again. If the problem persists, contact support.",
    httpStatus: 500,
    // NEVER expose internal error details to the client
    // Details are logged server-side only
    details: undefined,
  }),
};

// ---------------------------------------------------------------------
// Response builder — converts a PaymentError to a NextResponse
// ---------------------------------------------------------------------

export function paymentErrorResponse(
  error: PaymentError,
  headers?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    {
      error: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    },
    {
      status: error.httpStatus,
      headers: headers ?? {},
    },
  );
}

// ---------------------------------------------------------------------
// Success response helper
// ---------------------------------------------------------------------

export function paymentSuccessResponse(
  data: Record<string, unknown>,
  status: number = 200,
  headers?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    { success: true, ...data },
    { status, headers },
  );
}
