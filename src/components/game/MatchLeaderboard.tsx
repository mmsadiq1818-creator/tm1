"use client";

import { motion } from "framer-motion";
import { Crown, Crosshair, Trophy } from "lucide-react";
import { cn, formatCurrency, initials } from "@/lib/utils";
import type { MatchLeaderboardEntry } from "@/lib/types";

export function MatchLeaderboard({ entries }: { entries: MatchLeaderboardEntry[] }) {
  if (entries.length === 0) return null;

  const myEntry = entries.find((e) => e.isCurrentUser);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-token bg-raised overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-token bg-overlay/50 px-3 py-2">
        <Crosshair className="h-3.5 w-3.5 text-blue-400" />
        <p className="text-xs font-bold text-text-1">Per-Kill Leaderboard</p>
        <span className="ml-auto text-[10px] text-text-3">{entries.length} players</span>
      </div>

      {/* My rank highlight (if I'm in the leaderboard) */}
      {myEntry && (
        <div
          className={cn(
            "flex items-center gap-2 border-b border-token p-2.5",
            "bg-brand/10",
          )}
        >
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold"
            style={{
              backgroundColor: myEntry.rank <= 3 ? "rgba(245,158,11,0.15)" : "rgba(124,58,237,0.15)",
              color: myEntry.rank <= 3 ? "#F59E0B" : "#7C3AED",
            }}
          >
            #{myEntry.rank}
          </span>
          <div className="flex h-6 w-6 items-center justify-center rounded-full gradient-brand text-[9px] font-bold text-white">
            {initials(myEntry.playerName)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-text-1 truncate">
              {myEntry.playerName} <span className="text-brand text-[9px] font-bold uppercase">(You)</span>
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-xs font-bold text-blue-400">{myEntry.kills} kills</p>
            <p className="font-mono text-[10px] text-gold">+{formatCurrency(myEntry.prizeWon)}</p>
          </div>
        </div>
      )}

      {/* Leaderboard rows */}
      <div className="divide-y divide-[#2E2E58]">
        {entries.map((entry, i) => {
          if (entry.isCurrentUser) return null; // Already shown above
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.03 }}
              className="flex items-center gap-2 p-2 hover:bg-overlay/30 transition-colors"
            >
              {/* Rank */}
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold",
                  entry.rank === 1 && "bg-yellow-500/15 text-yellow-400",
                  entry.rank === 2 && "bg-slate-400/15 text-slate-300",
                  entry.rank === 3 && "bg-orange-600/15 text-orange-400",
                  entry.rank > 3 && "bg-overlay text-text-3",
                )}
              >
                {entry.rank === 1 ? <Crown className="h-3 w-3" /> : `#${entry.rank}`}
              </span>

              {/* Avatar */}
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-overlay text-[9px] font-bold text-text-2">
                {initials(entry.playerName)}
              </div>

              {/* Name */}
              <p className="flex-1 min-w-0 truncate text-xs font-medium text-text-1">
                {entry.playerName}
              </p>

              {/* Kills */}
              <div className="text-right">
                <p className="font-mono text-xs font-bold text-blue-400">{entry.kills}</p>
                <p className="text-[8px] uppercase text-text-3">kills</p>
              </div>

              {/* Prize */}
              <div className="text-right" style={{ minWidth: 60 }}>
                <p className="font-mono text-xs font-bold text-gold">
                  +{formatCurrency(entry.prizeWon)}
                </p>
                <p className="text-[8px] uppercase text-text-3">won</p>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="border-t border-token bg-overlay/30 px-3 py-2">
        <div className="flex items-center justify-between text-[10px] text-text-3">
          <span className="flex items-center gap-1">
            <Trophy className="h-2.5 w-2.5 text-gold" />
            Total prize distributed
          </span>
          <span className="font-mono font-bold text-gold">
            {formatCurrency(entries.reduce((s, e) => s + e.prizeWon, 0))}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
