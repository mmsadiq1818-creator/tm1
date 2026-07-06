"use client";

// =====================================================================
// TournamentHub Pro — useWalletSocket hook
// =====================================================================
//
// Client-side React hook that connects to the Socket.IO notification
// server and delivers real-time wallet events to the UI.
//
// Features:
//   - Auto-connects when the user is authenticated
//   - Auto-reconnects with exponential backoff
//   - Joins the user's private room on connect
//   - Subscribes to wallet events (deposit, withdrawal, prize, etc.)
//   - Calls callbacks for each event type
//   - Cleans up on unmount
//
// Usage:
//   useWalletSocket({
//     token: jwtToken,
//     onDepositSuccess: (data) => toast.success(data.title),
//     onWithdrawalApproved: (data) => refreshWallet(),
//     onWithdrawalRejected: (data) => refreshWallet(),
//     onTournamentPrize: (data) => refreshWallet(),
//     onAdminAdjustment: (data) => refreshWallet(),
//   });
// =====================================================================

import { useEffect, useRef, useCallback, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { useAppStore } from "@/lib/store";

export interface WalletSocketEvent {
  title: string;
  body: string;
  data?: Record<string, string | number | boolean>;
  wallet?: {
    availableCoins: number;
    heldCoins: number;
  };
  timestamp: string;
}

export interface UseWalletSocketOptions {
  token: string | null;
  onDepositSuccess?: (event: WalletSocketEvent) => void;
  onWithdrawalApproved?: (event: WalletSocketEvent) => void;
  onWithdrawalRejected?: (event: WalletSocketEvent) => void;
  onTournamentPrize?: (event: WalletSocketEvent) => void;
  onAdminAdjustment?: (event: WalletSocketEvent) => void;
  onConnect?: () => void;
  onDisconnect?: (reason: string) => void;
}

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:3001";

export function useWalletSocket(options: UseWalletSocketOptions) {
  const {
    token,
    onDepositSuccess,
    onWithdrawalApproved,
    onWithdrawalRejected,
    onTournamentPrize,
    onAdminAdjustment,
    onConnect,
    onDisconnect,
  } = options;

  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [latency, setLatency] = useState<number | null>(null);

  // Stable callback refs so we don't reconnect when callbacks change
  const callbacksRef = useRef({
    onDepositSuccess,
    onWithdrawalApproved,
    onWithdrawalRejected,
    onTournamentPrize,
    onAdminAdjustment,
    onConnect,
    onDisconnect,
  });
  callbacksRef.current = {
    onDepositSuccess,
    onWithdrawalApproved,
    onWithdrawalRejected,
    onTournamentPrize,
    onAdminAdjustment,
    onConnect,
    onDisconnect,
  };

  // Get the store action to update wallet state in real-time
  const refreshWalletFromSocket = useAppStore((s) => s.refreshWalletFromSocket);

  useEffect(() => {
    if (!token) {
      // Not authenticated — disconnect if previously connected
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setIsConnected(false);
      }
      return;
    }

    // Connect with auth token
    const socket = io(SOCKET_URL, {
      auth: { token: `Bearer ${token}` },
      transports: ["websocket"],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      reconnectionAttempts: 10,
      timeout: 10000,
    });
    socketRef.current = socket;

    // ---- Connection lifecycle ----
    socket.on("connected", () => {
      setIsConnected(true);
      callbacksRef.current.onConnect?.();
    });

    socket.on("disconnect", (reason: string) => {
      setIsConnected(false);
      setLatency(null);
      callbacksRef.current.onDisconnect?.(reason);
    });

    socket.on("connect_error", (err: any) => {
      console.warn("[wallet-socket] connect error:", err.message);
      setIsConnected(false);
    });

    // ---- Wallet event handlers ----
    socket.on("wallet.deposit.success", (event: WalletSocketEvent) => {
      callbacksRef.current.onDepositSuccess?.(event);
      // Auto-refresh wallet balance if the event includes it
      if (event.wallet) {
        refreshWalletFromSocket?.(event.wallet);
      }
    });

    socket.on("wallet.withdrawal.approved", (event: WalletSocketEvent) => {
      callbacksRef.current.onWithdrawalApproved?.(event);
      if (event.wallet) refreshWalletFromSocket?.(event.wallet);
    });

    socket.on("wallet.withdrawal.rejected", (event: WalletSocketEvent) => {
      callbacksRef.current.onWithdrawalRejected?.(event);
      if (event.wallet) refreshWalletFromSocket?.(event.wallet);
    });

    socket.on("wallet.tournament.prize", (event: WalletSocketEvent) => {
      callbacksRef.current.onTournamentPrize?.(event);
      if (event.wallet) refreshWalletFromSocket?.(event.wallet);
    });

    socket.on("wallet.admin.adjustment", (event: WalletSocketEvent) => {
      callbacksRef.current.onAdminAdjustment?.(event);
      if (event.wallet) refreshWalletFromSocket?.(event.wallet);
    });

    // ---- Latency measurement (every 30s) ----
    const pingInterval = setInterval(() => {
      if (socket.connected) {
        const start = Date.now();
        socket.emit("ping", () => {
          setLatency(Date.now() - start);
        });
      }
    }, 30000);

    // ---- Cleanup ----
    return () => {
      clearInterval(pingInterval);
      socket.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [token, refreshWalletFromSocket]);

  // Manual reconnect function
  const reconnect = useCallback(() => {
    socketRef.current?.connect();
  }, []);

  return { isConnected, latency, reconnect };
}
