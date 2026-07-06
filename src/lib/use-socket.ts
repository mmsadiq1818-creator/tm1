"use client";

// =====================================================================
// TournamentHub Pro — useSocket hook (production-grade real-time client)
// =====================================================================
//
// React hook that connects to the Socket.IO server and delivers
// real-time events for:
//   - Wallet updates (user-specific)
//   - Tournament updates (tournament room)
//   - Leaderboard changes (global)
//   - Notifications (user-specific)
//   - Admin announcements (admin room)
//
// Features:
//   - JWT authentication on connect
//   - Automatic reconnection with exponential backoff
//   - Duplicate connection handling (server-side)
//   - Tournament room subscription management
//   - Heartbeat / latency measurement
//   - Selective event subscription (only register callbacks you need)
//
// Usage:
//   const { isConnected, latency, joinTournament, leaveTournament } = useSocket({
//     token: jwtToken,
//     role: "user",
//     onWalletUpdated: (event) => refreshWallet(),
//     onTournamentSlotUpdated: (event) => refreshTournament(),
//     onLeaderboardUpdated: (event) => refreshLeaderboard(),
//     onNotification: (event) => toast.info(event.title),
//   });
//
//   // When viewing a tournament:
//   useEffect(() => {
//     joinTournament(tournamentId);
//     return () => leaveTournament(tournamentId);
//   }, [tournamentId]);
// =====================================================================

import { useEffect, useRef, useCallback, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { useAppStore } from "@/lib/store";
import {
  EVENTS,
  CLIENT_EVENTS,
  type WalletEventPayload,
  type TournamentEventPayload,
  type LeaderboardEventPayload,
  type NotificationPayload,
  type AdminAnnouncementPayload,
} from "@/lib/socket-events";

export interface UseSocketOptions {
  token: string | null;
  role?: "user" | "admin" | "superadmin";
  // Wallet callbacks (USER room)
  onDepositSuccess?: (event: WalletEventPayload) => void;
  onWithdrawalApproved?: (event: WalletEventPayload) => void;
  onWithdrawalRejected?: (event: WalletEventPayload) => void;
  onPrizeDistributed?: (event: WalletEventPayload) => void;
  onWalletUpdated?: (event: WalletEventPayload) => void;
  onWalletAdminAdjustment?: (event: WalletEventPayload) => void;
  // Tournament callbacks (TOURNAMENT room — only if joined)
  onTournamentJoined?: (event: TournamentEventPayload) => void;
  onTournamentSlotUpdated?: (event: TournamentEventPayload) => void;
  onTournamentFull?: (event: TournamentEventPayload) => void;
  onTournamentStarted?: (event: TournamentEventPayload) => void;
  onTournamentCancelled?: (event: TournamentEventPayload) => void;
  onTournamentCompleted?: (event: TournamentEventPayload) => void;
  // Leaderboard callbacks (global)
  onLeaderboardUpdated?: (event: LeaderboardEventPayload) => void;
  // Notification callback (USER room)
  onNotification?: (event: NotificationPayload) => void;
  // Admin callbacks (ADMIN room — admin role only)
  onAdminAnnouncement?: (event: AdminAnnouncementPayload) => void;
  // Connection lifecycle
  onConnect?: () => void;
  onDisconnect?: (reason: string) => void;
}

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:3001";

export function useSocket(options: UseSocketOptions) {
  const {
    token,
    role = "user",
    onDepositSuccess,
    onWithdrawalApproved,
    onWithdrawalRejected,
    onPrizeDistributed,
    onWalletUpdated,
    onWalletAdminAdjustment,
    onTournamentJoined,
    onTournamentSlotUpdated,
    onTournamentFull,
    onTournamentStarted,
    onTournamentCancelled,
    onTournamentCompleted,
    onLeaderboardUpdated,
    onNotification,
    onAdminAnnouncement,
    onConnect,
    onDisconnect,
  } = options;

  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [latency, setLatency] = useState<number | null>(null);

  // Stable callback refs so we don't reconnect when callbacks change
  const callbacksRef = useRef({
    onDepositSuccess, onWithdrawalApproved, onWithdrawalRejected,
    onPrizeDistributed, onWalletUpdated, onWalletAdminAdjustment,
    onTournamentJoined, onTournamentSlotUpdated, onTournamentFull,
    onTournamentStarted, onTournamentCancelled, onTournamentCompleted,
    onLeaderboardUpdated, onNotification, onAdminAnnouncement,
    onConnect, onDisconnect,
  });
  callbacksRef.current = {
    onDepositSuccess, onWithdrawalApproved, onWithdrawalRejected,
    onPrizeDistributed, onWalletUpdated, onWalletAdminAdjustment,
    onTournamentJoined, onTournamentSlotUpdated, onTournamentFull,
    onTournamentStarted, onTournamentCancelled, onTournamentCompleted,
    onLeaderboardUpdated, onNotification, onAdminAnnouncement,
    onConnect, onDisconnect,
  };

  // Store actions
  const refreshWalletFromSocket = useAppStore((s) => s.refreshWalletFromSocket);

  // -----------------------------------------------------------------
  // Connect / disconnect
  // -----------------------------------------------------------------

  useEffect(() => {
    if (!token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setIsConnected(false);
      }
      return;
    }

    const socket = io(SOCKET_URL, {
      auth: { token: `Bearer ${token}` },
      transports: ["websocket"],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      reconnectionAttempts: 20,
      timeout: 10000,
    });
    socketRef.current = socket;

    // ---- Connection lifecycle ----
    socket.on(EVENTS.CONNECTED, () => {
      setIsConnected(true);
      callbacksRef.current.onConnect?.();
    });

    socket.on("disconnect", (reason: string) => {
      setIsConnected(false);
      setLatency(null);
      callbacksRef.current.onDisconnect?.(reason);
    });

    socket.on("connect_error", (err: any) => {
      console.warn("[socket] connect error:", err.message);
      setIsConnected(false);
    });

    // ---- Wallet events (USER room) ----
    const handleWalletEvent = (event: WalletEventPayload) => {
      // Auto-update store wallet balance if the event includes it
      if (event.wallet) {
        refreshWalletFromSocket?.(event.wallet);
      }
    };

    socket.on(EVENTS.WALLET_DEPOSIT_SUCCESS, (e: WalletEventPayload) => {
      handleWalletEvent(e);
      callbacksRef.current.onDepositSuccess?.(e);
    });
    socket.on(EVENTS.WALLET_WITHDRAWAL_APPROVED, (e: WalletEventPayload) => {
      handleWalletEvent(e);
      callbacksRef.current.onWithdrawalApproved?.(e);
    });
    socket.on(EVENTS.WALLET_WITHDRAWAL_REJECTED, (e: WalletEventPayload) => {
      handleWalletEvent(e);
      callbacksRef.current.onWithdrawalRejected?.(e);
    });
    socket.on(EVENTS.WALLET_PRIZE_DISTRIBUTED, (e: WalletEventPayload) => {
      handleWalletEvent(e);
      callbacksRef.current.onPrizeDistributed?.(e);
    });
    socket.on(EVENTS.WALLET_UPDATED, (e: WalletEventPayload) => {
      handleWalletEvent(e);
      callbacksRef.current.onWalletUpdated?.(e);
    });
    socket.on(EVENTS.WALLET_ADMIN_ADJUSTMENT, (e: WalletEventPayload) => {
      handleWalletEvent(e);
      callbacksRef.current.onWalletAdminAdjustment?.(e);
    });

    // ---- Tournament events (TOURNAMENT room — only if joined) ----
    socket.on(EVENTS.TOURNAMENT_JOINED, (e: TournamentEventPayload) => {
      callbacksRef.current.onTournamentJoined?.(e);
    });
    socket.on(EVENTS.TOURNAMENT_SLOT_UPDATED, (e: TournamentEventPayload) => {
      callbacksRef.current.onTournamentSlotUpdated?.(e);
    });
    socket.on(EVENTS.TOURNAMENT_FULL, (e: TournamentEventPayload) => {
      callbacksRef.current.onTournamentFull?.(e);
    });
    socket.on(EVENTS.TOURNAMENT_STARTED, (e: TournamentEventPayload) => {
      callbacksRef.current.onTournamentStarted?.(e);
    });
    socket.on(EVENTS.TOURNAMENT_CANCELLED, (e: TournamentEventPayload) => {
      callbacksRef.current.onTournamentCancelled?.(e);
    });
    socket.on(EVENTS.TOURNAMENT_COMPLETED, (e: TournamentEventPayload) => {
      callbacksRef.current.onTournamentCompleted?.(e);
    });

    // ---- Leaderboard events (global) ----
    socket.on(EVENTS.LEADERBOARD_UPDATED, (e: LeaderboardEventPayload) => {
      callbacksRef.current.onLeaderboardUpdated?.(e);
    });

    // ---- Notifications (USER room) ----
    socket.on(EVENTS.NOTIFICATION, (e: NotificationPayload) => {
      callbacksRef.current.onNotification?.(e);
    });

    // ---- Admin events (ADMIN room — admin role only) ----
    if (role === "admin" || role === "superadmin") {
      socket.on(EVENTS.ADMIN_ANNOUNCEMENT, (e: AdminAnnouncementPayload) => {
        callbacksRef.current.onAdminAnnouncement?.(e);
      });
      // Join the admin room explicitly
      socket.emit(CLIENT_EVENTS.JOIN_ADMIN);
    }

    // ---- Heartbeat (latency measurement every 30s) ----
    const pingInterval = setInterval(() => {
      if (socket.connected) {
        const start = Date.now();
        socket.emit(CLIENT_EVENTS.PING, () => {
          setLatency(Date.now() - start);
        });
      }
    }, 30000);

    return () => {
      clearInterval(pingInterval);
      socket.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [token, role, refreshWalletFromSocket]);

  // -----------------------------------------------------------------
  // Tournament room management
  // -----------------------------------------------------------------

  const joinTournament = useCallback((tournamentId: string) => {
    socketRef.current?.emit(CLIENT_EVENTS.JOIN_TOURNAMENT, tournamentId);
  }, []);

  const leaveTournament = useCallback((tournamentId: string) => {
    socketRef.current?.emit(CLIENT_EVENTS.LEAVE_TOURNAMENT, tournamentId);
  }, []);

  // -----------------------------------------------------------------
  // Manual reconnect
  // -----------------------------------------------------------------

  const reconnect = useCallback(() => {
    socketRef.current?.connect();
  }, []);

  return {
    isConnected,
    latency,
    joinTournament,
    leaveTournament,
    reconnect,
  };
}
