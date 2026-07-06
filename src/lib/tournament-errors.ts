// =====================================================================
// TournamentHub Pro — Standardized tournament join error codes
// =====================================================================
//
// Every tournament join error returns a consistent JSON shape:
//   {
//     "error": "<code>",
//     "message": "<human-readable description>",
//     "details": { ... }  // optional
//   }
//
// HTTP status codes:
//   400 — client error (invalid tournament ID, invalid entry fee)
//   402 — payment required (insufficient balance)
//   404 — not found (tournament or user not found)
//   409 — conflict (already joined, tournament full, started, cancelled)
//   423 — locked (concurrent join conflict — retry)
//   500 — internal error (never expose internals)
// =====================================================================

import { NextResponse } from "next/server";

export type TournamentErrorCode =
  | "INVALID_TOURNAMENT"
  | "TOURNAMENT_NOT_FOUND"
  | "TOURNAMENT_FULL"
  | "TOURNAMENT_STARTED"
  | "TOURNAMENT_CANCELLED"
  | "TOURNAMENT_NOT_ACTIVE"
  | "ALREADY_JOINED"
  | "INSUFFICIENT_BALANCE"
  | "WALLET_NOT_FOUND"
  | "INVALID_ENTRY_FEE"
  | "CONCURRENT_JOIN_CONFLICT"
  | "USER_NOT_FOUND"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export interface TournamentError {
  code: TournamentErrorCode;
  message: string;
  httpStatus: number;
  details?: Record<string, unknown>;
}

// ---------------------------------------------------------------------
// Error factory
// ---------------------------------------------------------------------

export const TournamentErrors = {
  INVALID_TOURNAMENT: (details?: Record<string, unknown>): TournamentError => ({
    code: "INVALID_TOURNAMENT",
    message: "The tournament ID is invalid or the tournament does not exist.",
    httpStatus: 400,
    details,
  }),

  TOURNAMENT_NOT_FOUND: (details?: Record<string, unknown>): TournamentError => ({
    code: "TOURNAMENT_NOT_FOUND",
    message: "Tournament not found.",
    httpStatus: 404,
    details,
  }),

  TOURNAMENT_FULL: (details?: Record<string, unknown>): TournamentError => ({
    code: "TOURNAMENT_FULL",
    message: "This tournament is full. All slots have been occupied.",
    httpStatus: 409,
    details,
  }),

  TOURNAMENT_STARTED: (details?: Record<string, unknown>): TournamentError => ({
    code: "TOURNAMENT_STARTED",
    message: "This tournament has already started. Joining is no longer available.",
    httpStatus: 409,
    details,
  }),

  TOURNAMENT_CANCELLED: (details?: Record<string, unknown>): TournamentError => ({
    code: "TOURNAMENT_CANCELLED",
    message: "This tournament has been cancelled.",
    httpStatus: 409,
    details,
  }),

  TOURNAMENT_NOT_ACTIVE: (details?: Record<string, unknown>): TournamentError => ({
    code: "TOURNAMENT_NOT_ACTIVE",
    message: "This tournament is not currently open for registration.",
    httpStatus: 409,
    details,
  }),

  ALREADY_JOINED: (details?: Record<string, unknown>): TournamentError => ({
    code: "ALREADY_JOINED",
    message: "You have already joined this tournament.",
    httpStatus: 409,
    details,
  }),

  INSUFFICIENT_BALANCE: (details?: Record<string, unknown>): TournamentError => ({
    code: "INSUFFICIENT_BALANCE",
    message: "You do not have sufficient available coins to join this tournament. Please add money to your wallet.",
    httpStatus: 402,
    details,
  }),

  WALLET_NOT_FOUND: (details?: Record<string, unknown>): TournamentError => ({
    code: "WALLET_NOT_FOUND",
    message: "Wallet not found. Please contact support.",
    httpStatus: 404,
    details,
  }),

  INVALID_ENTRY_FEE: (details?: Record<string, unknown>): TournamentError => ({
    code: "INVALID_ENTRY_FEE",
    message: "The entry fee provided does not match the tournament's entry fee.",
    httpStatus: 400,
    details,
  }),

  CONCURRENT_JOIN_CONFLICT: (details?: Record<string, unknown>): TournamentError => ({
    code: "CONCURRENT_JOIN_CONFLICT",
    message: "A concurrent join conflict occurred. Please retry your request.",
    httpStatus: 423, // Locked
    details,
  }),

  USER_NOT_FOUND: (details?: Record<string, unknown>): TournamentError => ({
    code: "USER_NOT_FOUND",
    message: "User account not found.",
    httpStatus: 404,
    details,
  }),

  RATE_LIMITED: (details?: Record<string, unknown>): TournamentError => ({
    code: "RATE_LIMITED",
    message: "Too many join requests. Please try again later.",
    httpStatus: 429,
    details,
  }),

  INTERNAL_ERROR: (details?: Record<string, unknown>): TournamentError => ({
    code: "INTERNAL_ERROR",
    message: "An internal error occurred while joining the tournament. Please try again. If the problem persists, contact support.",
    httpStatus: 500,
    // NEVER expose internal error details to the client
    details: undefined,
  }),
};

// ---------------------------------------------------------------------
// Response builder
// ---------------------------------------------------------------------

export function tournamentErrorResponse(
  error: TournamentError,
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

export function tournamentSuccessResponse(
  data: Record<string, unknown>,
  status: number = 200,
  headers?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    { success: true, ...data },
    { status, headers },
  );
}
