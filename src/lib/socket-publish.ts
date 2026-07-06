// =====================================================================
// TournamentHub Pro — Socket.IO server-side publish helpers
// =====================================================================
//
// These functions are called from the Next.js app (API routes, wallet
// service, background jobs) to emit real-time events. They publish to
// Redis pub/sub; the Socket.IO server (src/server-socket.ts) subscribes
// and forwards to the appropriate rooms.
//
// Why Redis pub/sub instead of direct ioServer.emit()?
//   - The Next.js app and the Socket.IO server run in SEPARATE processes
//   - Redis pub/sub decouples them — they can scale independently
//   - Multiple Socket.IO server instances all subscribe to the same
//     channels, so events reach users connected to ANY instance
//
// All functions are async + best-effort:
//   - If Redis is unavailable, the event is logged but NOT delivered
//     (the financial transaction in the DB is still committed)
//   - Never throw — callers don't need try/catch
// =====================================================================

import { redis } from "./redis";
import { serverLogger } from "./logger";
import {
  EVENTS,
  PUBSUB_CHANNELS,
  userRoom,
  tournamentRoom,
  adminRoom,
  type WalletEventPayload,
  type TournamentEventPayload,
  type LeaderboardEventPayload,
  type NotificationPayload,
  type AdminAnnouncementPayload,
  type PubSubMessage,
} from "./socket-events";

// ---------------------------------------------------------------------
// Internal publish helper
// ---------------------------------------------------------------------

async function publish(
  channel: string,
  message: PubSubMessage,
): Promise<void> {
  if (!redis) {
    serverLogger.debug("socket_publish_no_redis", {
      channel,
      event: message.event,
      target: message.target,
    });
    return;
  }

  try {
    await redis.publish(channel, JSON.stringify(message));
    serverLogger.debug("socket_published", {
      channel,
      event: message.event,
      target: message.target,
    });
  } catch (err: any) {
    serverLogger.warn("socket_publish_failed", {
      channel,
      event: message.event,
      message: err.message,
    });
  }
}

// ---------------------------------------------------------------------
// Wallet events (USER room only — never global)
// ---------------------------------------------------------------------

export async function publishWalletEvent(
  userId: string,
  event: string,
  payload: Omit<WalletEventPayload, "userId" | "timestamp">,
): Promise<void> {
  await publish(PUBSUB_CHANNELS.USER, {
    target: userRoom(userId),
    event,
    data: {
      ...payload,
      userId,
      timestamp: new Date().toISOString(),
    } satisfies WalletEventPayload,
  });
}

export async function publishDepositSuccess(
  userId: string,
  data: { amountRupees: number; depositId: string; wallet?: { availableCoins: number; heldCoins: number } },
): Promise<void> {
  await publishWalletEvent(userId, EVENTS.WALLET_DEPOSIT_SUCCESS, {
    title: "Deposit Successful",
    body: `₹${data.amountRupees} has been credited to your wallet.`,
    wallet: data.wallet,
    data: { depositId: data.depositId },
  });
}

export async function publishWithdrawalApproved(
  userId: string,
  data: { amountRupees: number; withdrawalId: string; wallet?: { availableCoins: number; heldCoins: number } },
): Promise<void> {
  await publishWalletEvent(userId, EVENTS.WALLET_WITHDRAWAL_APPROVED, {
    title: "Withdrawal Approved",
    body: `Your withdrawal of ₹${data.amountRupees} has been approved.`,
    wallet: data.wallet,
    data: { withdrawalId: data.withdrawalId },
  });
}

export async function publishWithdrawalRejected(
  userId: string,
  data: { amountRupees: number; withdrawalId: string; reason: string; wallet?: { availableCoins: number; heldCoins: number } },
): Promise<void> {
  await publishWalletEvent(userId, EVENTS.WALLET_WITHDRAWAL_REJECTED, {
    title: "Withdrawal Rejected",
    body: `Your withdrawal of ₹${data.amountRupees} was rejected. Reason: ${data.reason}`,
    wallet: data.wallet,
    data: { withdrawalId: data.withdrawalId, reason: data.reason },
  });
}

export async function publishPrizeDistributed(
  userId: string,
  data: { amountRupees: number; tournamentId: string; rank: number; wallet?: { availableCoins: number; heldCoins: number } },
): Promise<void> {
  await publishWalletEvent(userId, EVENTS.WALLET_PRIZE_DISTRIBUTED, {
    title: "Prize Distributed",
    body: `You won ₹${data.amountRupees} for rank #${data.rank}!`,
    wallet: data.wallet,
    data: { tournamentId: data.tournamentId, rank: data.rank },
  });
}

export async function publishWalletUpdated(
  userId: string,
  wallet: { availableCoins: number; heldCoins: number },
): Promise<void> {
  await publishWalletEvent(userId, EVENTS.WALLET_UPDATED, {
    title: "Wallet Updated",
    body: "Your wallet balance has been updated.",
    wallet,
  });
}

// ---------------------------------------------------------------------
// Tournament events (TOURNAMENT room — all viewers)
// ---------------------------------------------------------------------

export async function publishTournamentEvent(
  tournamentId: string,
  event: string,
  payload: Omit<TournamentEventPayload, "tournamentId" | "timestamp">,
): Promise<void> {
  await publish(PUBSUB_CHANNELS.TOURNAMENT, {
    target: tournamentRoom(tournamentId),
    event,
    data: {
      ...payload,
      tournamentId,
      timestamp: new Date().toISOString(),
    } satisfies TournamentEventPayload,
  });
}

export async function publishTournamentJoined(
  tournamentId: string,
  data: { userId: string; currentParticipants: number; maxParticipants: number; tournamentName?: string },
): Promise<void> {
  await publishTournamentEvent(tournamentId, EVENTS.TOURNAMENT_JOINED, {
    userId: data.userId,
    currentParticipants: data.currentParticipants,
    maxParticipants: data.maxParticipants,
    tournamentName: data.tournamentName,
  });

  // If the tournament is now full, also emit the "full" event
  if (data.currentParticipants >= data.maxParticipants) {
    await publishTournamentFull(tournamentId, data.tournamentName);
  }
}

export async function publishTournamentSlotUpdated(
  tournamentId: string,
  data: { currentParticipants: number; maxParticipants: number; tournamentName?: string },
): Promise<void> {
  await publishTournamentEvent(tournamentId, EVENTS.TOURNAMENT_SLOT_UPDATED, {
    currentParticipants: data.currentParticipants,
    maxParticipants: data.maxParticipants,
    tournamentName: data.tournamentName,
  });
}

export async function publishTournamentFull(
  tournamentId: string,
  tournamentName?: string,
): Promise<void> {
  await publishTournamentEvent(tournamentId, EVENTS.TOURNAMENT_FULL, {
    tournamentName,
    status: "REGISTRATION_CLOSED",
  });
}

export async function publishTournamentStarted(
  tournamentId: string,
  data: { tournamentName?: string; startTime?: string; roomId?: string; roomPassword?: string },
): Promise<void> {
  await publishTournamentEvent(tournamentId, EVENTS.TOURNAMENT_STARTED, {
    tournamentName: data.tournamentName,
    status: "LIVE",
    data: {
      startTime: data.startTime,
      roomId: data.roomId,
      roomPassword: data.roomPassword,
    },
  });
}

export async function publishTournamentCancelled(
  tournamentId: string,
  data: { tournamentName?: string; reason?: string },
): Promise<void> {
  await publishTournamentEvent(tournamentId, EVENTS.TOURNAMENT_CANCELLED, {
    tournamentName: data.tournamentName,
    status: "CANCELLED",
    data: { reason: data.reason },
  });
}

export async function publishTournamentCompleted(
  tournamentId: string,
  data: { tournamentName?: string; winnerCount?: number; winners?: Array<{ userId: string; rank: number; amount: number }> },
): Promise<void> {
  await publishTournamentEvent(tournamentId, EVENTS.TOURNAMENT_COMPLETED, {
    tournamentName: data.tournamentName,
    status: "COMPLETED",
    data: {
      winnerCount: data.winnerCount,
      winners: data.winners,
    },
  });
}

// ---------------------------------------------------------------------
// Leaderboard events (global — but only when data changes)
// ---------------------------------------------------------------------

export async function publishLeaderboardUpdated(
  changes: Array<{
    userId: string;
    name: string;
    rank: number;
    score: number;
    wins: number;
    totalPrizesWon: number;
  }>,
): Promise<void> {
  if (changes.length === 0) return; // no changes → don't broadcast

  await publish(PUBSUB_CHANNELS.LEADERBOARD, {
    target: "global",
    event: EVENTS.LEADERBOARD_UPDATED,
    data: {
      changes,
      timestamp: new Date().toISOString(),
    } satisfies LeaderboardEventPayload,
  });
}

// ---------------------------------------------------------------------
// Notification events (USER room only)
// ---------------------------------------------------------------------

export async function publishNotification(
  userId: string,
  notification: Omit<NotificationPayload, "userId" | "timestamp">,
): Promise<void> {
  await publish(PUBSUB_CHANNELS.USER, {
    target: userRoom(userId),
    event: EVENTS.NOTIFICATION,
    data: {
      ...notification,
      userId,
      timestamp: new Date().toISOString(),
    } satisfies NotificationPayload,
  });
}

// ---------------------------------------------------------------------
// Admin events (ADMIN room only)
// ---------------------------------------------------------------------

export async function publishAdminAnnouncement(
  announcement: Omit<AdminAnnouncementPayload, "timestamp">,
): Promise<void> {
  await publish(PUBSUB_CHANNELS.ADMIN, {
    target: adminRoom(),
    event: EVENTS.ADMIN_ANNOUNCEMENT,
    data: {
      ...announcement,
      timestamp: new Date().toISOString(),
    } satisfies AdminAnnouncementPayload,
  });
}

export async function publishAdminWithdrawalPending(
  withdrawalId: string,
  data: { userId: string; amountRupees: number; upiId: string },
): Promise<void> {
  await publish(PUBSUB_CHANNELS.ADMIN, {
    target: adminRoom(),
    event: EVENTS.ADMIN_WITHDRAWAL_PENDING,
    data: {
      ...data,
      withdrawalId,
      timestamp: new Date().toISOString(),
    },
  });
}
