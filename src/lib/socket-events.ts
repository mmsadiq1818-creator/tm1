// =====================================================================
// TournamentHub Pro — Socket.IO event registry
// =====================================================================
//
// Centralized definition of all Socket.IO events, their payload types,
// and which room type they belong to.
//
// Naming convention:
//   <domain>.<action>  (e.g. "tournament.joined", "wallet.deposit.success")
//
// Event categories:
//   - wallet.*       → USER room only (never broadcast globally)
//   - tournament.*   → TOURNAMENT room (all viewers of that tournament)
//   - leaderboard.*  → global broadcast (but only when data changes)
//   - notification.* → USER room only
//   - admin.*        → ADMIN room only
//
// Security: every event has a defined payload type. The server validates
// incoming client events against these types before processing.
// =====================================================================

// ---------------------------------------------------------------------
// Room types
// ---------------------------------------------------------------------

export const ROOM_PREFIXES = {
  USER: "user",
  TOURNAMENT: "tournament",
  ADMIN: "admin",
} as const;

export type RoomPrefix = (typeof ROOM_PREFIXES)[keyof typeof ROOM_PREFIXES];

export function userRoom(userId: string): string {
  return `${ROOM_PREFIXES.USER}:${userId}`;
}

export function tournamentRoom(tournamentId: string): string {
  return `${ROOM_PREFIXES.TOURNAMENT}:${tournamentId}`;
}

export function adminRoom(): string {
  return ROOM_PREFIXES.ADMIN;
}

// ---------------------------------------------------------------------
// Event names
// ---------------------------------------------------------------------

export const EVENTS = {
  // ---- Wallet events (USER room only) ----
  WALLET_DEPOSIT_SUCCESS: "wallet.deposit.success",
  WALLET_WITHDRAWAL_APPROVED: "wallet.withdrawal.approved",
  WALLET_WITHDRAWAL_REJECTED: "wallet.withdrawal.rejected",
  WALLET_PRIZE_DISTRIBUTED: "wallet.tournament.prize",
  WALLET_UPDATED: "wallet.updated",
  WALLET_ADMIN_ADJUSTMENT: "wallet.admin.adjustment",

  // ---- Tournament events (TOURNAMENT room) ----
  TOURNAMENT_JOINED: "tournament.joined",
  TOURNAMENT_SLOT_UPDATED: "tournament.slot.updated",
  TOURNAMENT_FULL: "tournament.full",
  TOURNAMENT_STARTED: "tournament.started",
  TOURNAMENT_CANCELLED: "tournament.cancelled",
  TOURNAMENT_COMPLETED: "tournament.completed",

  // ---- Leaderboard events (global, only on change) ----
  LEADERBOARD_UPDATED: "leaderboard.updated",

  // ---- Notification events (USER room only) ----
  NOTIFICATION: "notification",

  // ---- Admin events (ADMIN room only) ----
  ADMIN_ANNOUNCEMENT: "admin.announcement",
  ADMIN_WITHDRAWAL_PENDING: "admin.withdrawal.pending",

  // ---- System events (client connection lifecycle) ----
  CONNECTED: "connected",
  ERROR: "error",
} as const;

export type EventName = (typeof EVENTS)[keyof typeof EVENTS];

// ---------------------------------------------------------------------
// Payload types (TypeScript interfaces for compile-time safety)
// ---------------------------------------------------------------------

export interface WalletEventPayload {
  userId: string;
  title: string;
  body: string;
  wallet?: {
    availableCoins: number;
    heldCoins: number;
  };
  data?: Record<string, string | number | boolean | undefined>;
  timestamp: string;
}

export interface TournamentEventPayload {
  tournamentId: string;
  tournamentName?: string;
  // Slot count updates carry only the changed fields (delta)
  currentParticipants?: number;
  maxParticipants?: number;
  status?: string;
  // Who triggered the event (for "joined" — the user who joined)
  userId?: string;
  data?: Record<string, unknown>;
  timestamp: string;
}

export interface LeaderboardEventPayload {
  // Only the top N entries that changed (not the full list)
  changes: Array<{
    userId: string;
    name: string;
    rank: number;
    score: number;
    wins: number;
    totalPrizesWon: number;
  }>;
  timestamp: string;
}

export interface NotificationPayload {
  userId: string;
  type:
    | "tournament"
    | "wallet"
    | "withdrawal"
    | "match"
    | "system"
    | "banner"
    | "achievement"
    | "referral";
  title: string;
  body: string;
  actionLabel?: string;
  actionView?: string;
  data?: Record<string, string | number | boolean | undefined | unknown[]>;
  timestamp: string;
}

export interface AdminAnnouncementPayload {
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  targetRole?: "all" | "user" | "admin";
  data?: Record<string, string | number | boolean | undefined | unknown[]>;
  timestamp: string;
}

// ---------------------------------------------------------------------
// Client → server events (validated before processing)
// ---------------------------------------------------------------------

export const CLIENT_EVENTS = {
  // Tournament room subscription
  JOIN_TOURNAMENT: "tournament:join",
  LEAVE_TOURNAMENT: "tournament:leave",
  // Admin room subscription (admin role required)
  JOIN_ADMIN: "admin:join",
  LEAVE_ADMIN: "admin:leave",
  // Heartbeat (latency measurement)
  PING: "ping",
} as const;

export type ClientEventName = (typeof CLIENT_EVENTS)[keyof typeof CLIENT_EVENTS];

// ---------------------------------------------------------------------
// Redis pub/sub channel names
// ---------------------------------------------------------------------
//
// The Next.js app publishes events to these channels; the Socket.IO
// server subscribes and forwards to the appropriate rooms.
// Separate channels per room type for efficient filtering.
// ---------------------------------------------------------------------

export const PUBSUB_CHANNELS = {
  USER: "socket:user",
  TOURNAMENT: "socket:tournament",
  ADMIN: "socket:admin",
  LEADERBOARD: "socket:leaderboard",
  GLOBAL: "socket:global",
} as const;

// ---------------------------------------------------------------------
// Publish message format (sent over Redis pub/sub)
// ---------------------------------------------------------------------

export interface PubSubMessage {
  /** Target room identifier (userId for USER room, tournamentId for TOURNAMENT) */
  target: string;
  /** Event name from EVENTS */
  event: string;
  /** Event payload */
  data: unknown;
}
