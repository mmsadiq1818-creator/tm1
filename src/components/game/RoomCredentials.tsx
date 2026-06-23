"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Key, Copy, Check, Lock, Clock, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { GameMatch } from "@/lib/types";
import { getRoomCredentials, shouldShowRoomCredentials, getLiveMatchStatus } from "@/lib/gaming-adda-data";

export function RoomCredentials({ match }: { match: GameMatch }) {
  const [copiedField, setCopiedField] = useState<"roomId" | "password" | null>(null);
  const creds = getRoomCredentials(match);
  const showCreds = shouldShowRoomCredentials(match);

  if (!showCreds) {
    // Show countdown / "credentials will be available 5 min before start"
    const startMs = new Date(match.startTime).getTime();
    const fiveMinBefore = startMs - 5 * 60 * 1000;
    const timeUntilCreds = fiveMinBefore - Date.now();

    if (timeUntilCreds > 0) {
      const mins = Math.floor(timeUntilCreds / 60000);
      const secs = Math.floor((timeUntilCreds % 60000) / 1000);
      return (
        <div className="rounded-xl border border-token bg-overlay/40 p-3">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-text-3" />
            <p className="text-xs font-medium text-text-2">
              Room ID & Password locked
            </p>
          </div>
          <p className="mt-1 text-[11px] text-text-3">
            Credentials will be revealed 5 min before match starts
          </p>
          <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-base/50 px-2.5 py-1.5">
            <Clock className="h-3 w-3 text-orange-400" />
            <span className="font-mono text-xs font-bold text-orange-400">
              {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
            </span>
            <span className="text-[10px] text-text-3">until credentials unlock</span>
          </div>
        </div>
      );
    }
  }

  if (!creds) return null;

  const handleCopy = (field: "roomId" | "password", value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3"
    >
      <div className="flex items-center gap-2 mb-2">
        <Key className="h-3.5 w-3.5 text-orange-400" />
        <p className="text-xs font-bold text-orange-300">Room Credentials</p>
        {getLiveMatchStatus(match) === "ongoing" && (
          <span className="ml-auto flex items-center gap-1 text-[10px] font-bold text-green-400">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75"></span>
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500"></span>
            </span>
            LIVE
          </span>
        )}
      </div>

      <div className="space-y-2">
        {/* Room ID */}
        <div className="flex items-center gap-2 rounded-lg bg-base/60 p-2">
          <div className="flex-1 min-w-0">
            <p className="text-[9px] uppercase tracking-wide text-text-3">Room ID</p>
            <p className="font-mono text-sm font-bold text-text-1">{creds.roomId}</p>
          </div>
          <button
            onClick={() => handleCopy("roomId", creds.roomId)}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
              copiedField === "roomId"
                ? "bg-green-500/15 text-green-400"
                : "bg-overlay text-text-2 hover:text-text-1",
            )}
          >
            {copiedField === "roomId" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Password */}
        <div className="flex items-center gap-2 rounded-lg bg-base/60 p-2">
          <div className="flex-1 min-w-0">
            <p className="text-[9px] uppercase tracking-wide text-text-3">Password</p>
            <p className="font-mono text-sm font-bold text-text-1">{creds.roomPassword}</p>
          </div>
          <button
            onClick={() => handleCopy("password", creds.roomPassword)}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
              copiedField === "password"
                ? "bg-green-500/15 text-green-400"
                : "bg-overlay text-text-2 hover:text-text-1",
            )}
          >
            {copiedField === "password" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-start gap-1.5">
        <AlertCircle className="h-3 w-3 shrink-0 text-text-3 mt-0.5" />
        <p className="text-[10px] text-text-3">
          Enter these in the game lobby to join the match room. Do not share with non-participants.
        </p>
      </div>
    </motion.div>
  );
}
