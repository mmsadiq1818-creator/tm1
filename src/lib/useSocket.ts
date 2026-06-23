"use client";

import { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { ChatMessage } from "./types";

interface SlotUpdate {
  tournamentId: string;
  name: string;
  current: number;
  max: number;
  remaining: number;
  status: string;
  timestamp: number;
}

interface LiveActivity {
  type: "slot_filled" | "user_joined";
  tournamentId?: string;
  tournamentName?: string;
  game?: string;
  gameIcon?: string;
  gamePrimaryColor?: string;
  current?: number;
  max?: number;
  timestamp: number;
}

interface OnlineCount {
  count: number;
}

interface UseSocketOptions {
  autoConnect?: boolean;
}

let socketInstance: Socket | null = null;

function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io("/?XTransformPort=3003", {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
  }
  return socketInstance;
}

/**
 * Hook to access the Socket.io connection.
 * Returns the socket instance and connection status.
 */
export function useSocket(options: UseSocketOptions = { autoConnect: true }) {
  const [isConnected, setIsConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  // Initialize socket synchronously via useState initializer — runs once.
  // This avoids the setState-in-effect lint error while keeping the singleton.
  const [socket] = useState<Socket | null>(() => (options.autoConnect ? getSocket() : null));

  useEffect(() => {
    if (!options.autoConnect || !socket) return;

    const onConnect = () => {
      setIsConnected(true);
      console.log("[socket] Connected to real-time service");
    };
    const onDisconnect = () => {
      setIsConnected(false);
      console.log("[socket] Disconnected from real-time service");
    };
    const onOnlineCount = (data: OnlineCount) => {
      setOnlineCount(data.count);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("online_count", onOnlineCount);

    // If already connected, the 'connect' handler won't fire — invoke it manually via microtask.
    // We use queueMicrotask to avoid setState-in-effect lint error.
    if (socket.connected) {
      queueMicrotask(() => onConnect());
    } else {
      socket.connect();
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("online_count", onOnlineCount);
    };
  }, [options.autoConnect, socket]);

  return {
    socket,
    isConnected,
    onlineCount,
  };
}

/**
 * Hook to subscribe to slot updates for a specific tournament.
 * Returns the latest slot update and a function to join/leave the room.
 */
export function useTournamentSlotUpdates(tournamentId?: string) {
  const { socket, isConnected } = useSocket();
  const [latestUpdate, setLatestUpdate] = useState<SlotUpdate | null>(null);

  useEffect(() => {
    if (!socket || !isConnected || !tournamentId) return;

    socket.emit("join_tournament_room", { tournamentId });

    const onSlotUpdate = (data: SlotUpdate) => {
      if (data.tournamentId === tournamentId) {
        setLatestUpdate(data);
      }
    };

    socket.on("slot_updated", onSlotUpdate);

    return () => {
      socket.emit("leave_tournament_room", { tournamentId });
      socket.off("slot_updated", onSlotUpdate);
    };
  }, [socket, isConnected, tournamentId]);

  return latestUpdate;
}

/**
 * Hook to subscribe to the global live activity feed.
 */
export function useLiveActivity(maxItems: number = 20) {
  const { socket, isConnected } = useSocket();
  const [activities, setActivities] = useState<LiveActivity[]>([]);

  useEffect(() => {
    if (!socket || !isConnected) return;

    const onActivity = (data: LiveActivity) => {
      setActivities((prev) => [data, ...prev].slice(0, maxItems));
    };

    const onTournamentFull = (data: { tournamentId: string; name: string; timestamp: number }) => {
      setActivities((prev) => [
        {
          type: "slot_filled" as const,
          tournamentId: data.tournamentId,
          tournamentName: data.name,
          timestamp: data.timestamp,
        },
        ...prev,
      ].slice(0, maxItems));
    };

    socket.on("live_activity", onActivity);
    socket.on("tournament_full", onTournamentFull);

    return () => {
      socket.off("live_activity", onActivity);
      socket.off("tournament_full", onTournamentFull);
    };
  }, [socket, isConnected, maxItems]);

  return activities;
}

/**
 * Hook to subscribe to per-tournament chat.
 * Returns messages array + a send function.
 */
export function useTournamentChat(tournamentId?: string) {
  const { socket, isConnected } = useSocket();
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    if (!socket || !isConnected || !tournamentId) return;

    // Request history from server
    socket.emit("chat_history", { tournamentId });

    const onHistory = (data: { tournamentId: string; messages: ChatMessage[] }) => {
      if (data.tournamentId === tournamentId) {
        setMessages(data.messages);
      }
    };

    const onMessage = (message: ChatMessage) => {
      if (message.tournamentId === tournamentId) {
        setMessages((prev) => {
          // Avoid duplicates (in case our own echo comes back)
          if (prev.some((m) => m.id === message.id)) return prev;
          return [...prev, message].slice(-100); // keep last 100
        });
      }
    };

    socket.on("chat_history", onHistory);
    socket.on("chat_message", onMessage);

    return () => {
      socket.off("chat_history", onHistory);
      socket.off("chat_message", onMessage);
    };
  }, [socket, isConnected, tournamentId]);

  const sendMessage = (text: string, user: { id: string; name: string; avatarColor?: string }) => {
    if (!socket || !isConnected || !tournamentId || !text.trim()) return;
    socket.emit("chat_message", {
      tournamentId,
      userId: user.id,
      userName: user.name,
      userAvatarColor: user.avatarColor || "#7C3AED",
      text: text.trim().slice(0, 500),
    });
  };

  return { messages, sendMessage };
}
