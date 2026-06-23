"use client";

import { motion } from "framer-motion";
import { Users, Clock, Trophy } from "lucide-react";
import type { GameCategory } from "@/lib/types";
import { formatCurrencyCompact } from "@/lib/utils";

export function GameCategoryCard({ game }: { game: GameCategory }) {
  // Importing hooks here via prop drilling is messy — keep it self-contained
  return null;
}

// Actually implement it properly using the store
import { useAppStore } from "@/lib/store";
import { formatSchedule } from "@/lib/utils";

export function GameCard({ game }: { game: GameCategory }) {
  const { navigate } = useAppStore();

  return (
    <motion.button
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      onClick={() => navigate("game-detail", { gameSlug: game.slug })}
      className="group relative overflow-hidden rounded-2xl border border-token bg-raised p-4 text-left transition-colors hover:border-brand/40"
    >
      {/* Gradient background glow */}
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-30 blur-2xl transition-opacity group-hover:opacity-50"
        style={{ backgroundColor: game.primaryColor }}
      />

      {/* Featured badge */}
      {game.isFeatured && (
        <div className="absolute right-3 top-3 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gold">
          ★ Featured
        </div>
      )}

      <div className="relative">
        {/* Game icon */}
        <div
          className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl"
          style={{
            backgroundColor: `${game.primaryColor}22`,
            border: `1px solid ${game.primaryColor}44`,
          }}
        >
          {game.iconUrl}
        </div>

        <p className="mt-3 text-base font-bold text-text-1">{game.name}</p>
        <p className="mt-1 line-clamp-2 text-xs text-text-3">{game.description}</p>

        <div className="mt-3 flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1 text-text-2">
            <Trophy className="h-3 w-3 text-gold" />
            {game.activeTournaments} live
          </span>
          <span className="text-text-3">·</span>
          <span className="text-text-2">
            {formatCurrencyCompact(game.totalPrizesDistributed)} paid out
          </span>
        </div>
      </div>
    </motion.button>
  );
}

export function TournamentCard({ tournamentId }: { tournamentId: string }) {
  const { tournaments, navigate, joinedTournamentIds } = useAppStore();
  const t = tournaments.find((x) => x.id === tournamentId);
  if (!t) return null;

  const schedule = formatSchedule(t.startTime);
  const isLive = t.status === "live";
  const isOpen = t.status === "registration_open";
  const isCompleted = t.status === "completed";
  const isCancelled = t.status === "cancelled";
  const isFull = t.currentParticipants >= t.maxParticipants;
  const isJoined = joinedTournamentIds.includes(t.id);
  const fillPercent = (t.currentParticipants / t.maxParticipants) * 100;

  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => navigate("tournament-detail", { tournamentId: t.id })}
      className="group relative w-full overflow-hidden rounded-xl border border-token bg-raised p-3.5 text-left transition-colors hover:border-brand/40"
      style={{
        borderLeftWidth: "3px",
        borderLeftColor: t.gamePrimaryColor,
      }}
    >
      <div className="flex gap-3">
        {/* Game icon */}
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl"
          style={{
            backgroundColor: `${t.gamePrimaryColor}22`,
          }}
        >
          {t.gameIcon}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="line-clamp-1 text-sm font-bold text-text-1">{t.name}</p>
            <StatusBadge status={t.status} />
          </div>
          <p className="mt-0.5 text-xs text-text-3">{t.game}</p>

          <div className="mt-2.5 flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1 text-gold">
              <Trophy className="h-3 w-3" />
              <span className="font-mono font-bold">₹{t.prizePool.toLocaleString("en-IN")}</span>
            </span>
            <span className="flex items-center gap-1 text-text-2">
              <span className="font-mono">₹{t.entryFee}</span>
              <span className="text-text-3">entry</span>
            </span>
          </div>

          {/* Slot progress */}
          <div className="mt-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 text-text-2">
                <Users className="h-3 w-3" />
                {t.currentParticipants}/{t.maxParticipants}
              </span>
              <span className="text-text-3">
                {isLive
                  ? "LIVE NOW"
                  : isCompleted
                    ? "Completed"
                    : isCancelled
                      ? "Cancelled"
                      : isFull
                        ? "Full"
                        : isOpen
                          ? `${schedule.label} · ${schedule.time}`
                          : "Closed"}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-overlay">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${fillPercent}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="h-full rounded-full"
                style={{
                  backgroundColor: isLive
                    ? "#EF4444"
                    : isFull
                      ? "#F59E0B"
                      : t.gamePrimaryColor,
                }}
              />
            </div>
          </div>

          {isJoined && (
            <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-green-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-400">
              ✓ Registered
            </div>
          )}
        </div>
      </div>
    </motion.button>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; color: string; bg: string }> = {
    live: { label: "LIVE", color: "#EF4444", bg: "rgba(239,68,68,0.15)" },
    registration_open: { label: "OPEN", color: "#10B981", bg: "rgba(16,185,129,0.15)" },
    registration_closed: { label: "CLOSED", color: "#F59E0B", bg: "rgba(245,158,11,0.15)" },
    completed: { label: "DONE", color: "#94A3B8", bg: "rgba(148,163,184,0.15)" },
    cancelled: { label: "CANCELLED", color: "#94A3B8", bg: "rgba(148,163,184,0.15)" },
    draft: { label: "DRAFT", color: "#64748B", bg: "rgba(100,116,139,0.15)" },
  };
  const c = config[status] || config.draft;
  return (
    <span
      className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
      style={{ color: c.color, backgroundColor: c.bg }}
    >
      {status === "live" && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75"></span>
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500"></span>
        </span>
      )}
      {c.label}
    </span>
  );
}
