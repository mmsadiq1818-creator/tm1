"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Trophy,
  Users,
  Clock,
  Crosshair,
  IndianRupee,
  Bomb,
  Calendar,
  Gamepad2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { getLiveMatchStatus } from "@/lib/gaming-adda-data";
import { cn} from "@/lib/utils";
import type { GameMatch, GameMatchCard } from "@/lib/types";
import { useNow } from "@/lib/useNow";

type TabFilter = "all" | "ongoing" | "upcoming";

export function GamingAddaView() {
  const { navigate, pushToast, wallet, joinMatch, joinedMatchIds, editableMatchCards } = useAppStore();
  useNow(30000); // re-render every 30s so match status stays live
  const cards = editableMatchCards;
  const [tab, setTab] = useState<TabFilter>("all");

  const handleJoin = (match: GameMatch, card: GameMatchCard) => {
    // Read wallet FRESH from the store to avoid stale closure issues
    const currentWallet = useAppStore.getState().wallet;
    const totalBalance = currentWallet.mainBalance + currentWallet.bonusBalance;
    if (totalBalance < match.entryFee) {
      pushToast({
        title: "Insufficient balance",
        description: `Need ₹${match.entryFee} to join ${card.gameName} ${match.title}. Your balance: ₹${totalBalance}. Add money to your wallet.`,
        variant: "destructive",
      });
      return;
    }
    const result = joinMatch(match.id);
    if (result.success) {
      pushToast({
        title: `Joined ${match.title} ✓`,
        description: `${card.gameName} · ${match.mode} · ${match.map} · Entry ₹${match.entryFee} deducted · Prize pool ₹${match.prizePool}`,
        variant: "success",
      });
    } else {
      pushToast({
        title: "Could not join",
        description: result.error || "Unknown error",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-5 fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("home")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-text-1">Tournament Matches</h1>
          <p className="text-[11px] text-text-3">
            {cards.length} games · {cards.reduce((s, c) => s + c.matches.length, 0)} live matches
          </p>
        </div>
      </div>

      {/* Tab filter */}
      <div className="flex gap-2">
        {(["all", "ongoing", "upcoming"] as TabFilter[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "rounded-lg px-4 py-2 text-xs font-semibold capitalize transition-colors",
              tab === t
                ? "bg-brand text-white"
                : "border border-token bg-overlay text-text-2 hover:border-brand/40",
            )}
          >
            {t === "all" ? "All Matches" : t}
          </button>
        ))}
      </div>

      {/* 3 game cards with matches inside */}
      <div className="space-y-5">
        {cards.map((card, cardIdx) => (
          <GameCard
            key={card.id}
            card={card}
            tab={tab}
            cardIndex={cardIdx}
            joinedMatchIds={joinedMatchIds}
            onJoin={(match) => handleJoin(match, card)}
          />
        ))}
      </div>
    </div>
  );
}

// ============================================================
// GAME CARD — header + scrollable match list
// ============================================================
function GameCard({
  card,
  tab,
  cardIndex,
  joinedMatchIds,
  onJoin,
}: {
  card: GameMatchCard;
  tab: TabFilter;
  cardIndex: number;
  joinedMatchIds: string[];
  onJoin: (match: GameMatch) => void;
}) {
  // Compute live status + apply visibility filter:
  //   - LIVE (ongoing) matches are ONLY visible to users who joined them
  //   - Upcoming + completed matches are visible to everyone
  const visibleMatches = card.matches.filter((m) => {
    const liveStatus = getLiveMatchStatus(m);
    if (liveStatus === "ongoing" && !joinedMatchIds.includes(m.id)) {
      return false; // hide LIVE match from non-joined users
    }
    return true;
  });

  const filteredMatches =
    tab === "all"
      ? visibleMatches
      : visibleMatches.filter((m) => getLiveMatchStatus(m) === tab);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: cardIndex * 0.1 }}
      className="overflow-hidden rounded-2xl border border-token bg-raised"
    >
      {/* Card header — game banner */}
      <div
        className="relative overflow-hidden px-4 py-3"
        style={{
          background: `linear-gradient(135deg, ${card.primaryColor}30 0%, ${card.accentColor}15 50%, #1A1A35 100%)`,
          borderBottom: `2px solid ${card.primaryColor}40`,
        }}
      >
        <div
          className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-30 blur-2xl"
          style={{ backgroundColor: card.primaryColor }}
        />
        <div className="relative flex items-center gap-3">
          {/* Game icon */}
          <div
            className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl"
            style={{
              backgroundColor: `${card.primaryColor}22`,
              border: `1px solid ${card.primaryColor}55`,
            }}
          >
            {card.icon}
          </div>
          {/* Game name + match count */}
          <div className="flex-1">
            <h2 className="text-lg font-bold text-text-1">{card.gameName}</h2>
            <p className="text-[11px] text-text-3">
              {filteredMatches.length} match{filteredMatches.length !== 1 ? "es" : ""} available
              {visibleMatches.filter((m) => getLiveMatchStatus(m) === "ongoing").length > 0 && (
                <span className="ml-1 text-red-400">
                  · {visibleMatches.filter((m) => getLiveMatchStatus(m) === "ongoing").length} live
                </span>
              )}
            </p>
          </div>
          {/* Prize icon */}
          <div className="flex items-center gap-1 rounded-lg bg-gold/15 px-2 py-1">
            <Trophy className="h-3.5 w-3.5 text-gold" />
            <span className="text-[11px] font-bold text-gold">
              ₹{card.matches.reduce((s, m) => s + m.prizePool, 0).toLocaleString("en-IN")}
            </span>
          </div>
        </div>
      </div>

      {/* Match list */}
      <div className="divide-y divide-[#2E2E58]">
        {filteredMatches.length === 0 ? (
          <div className="py-8 text-center">
            <Gamepad2 className="mx-auto h-8 w-8 text-text-3" />
            <p className="mt-2 text-xs text-text-3">No {tab} matches</p>
          </div>
        ) : (
          filteredMatches.map((match, idx) => (
            <MatchRow
              key={match.id}
              match={match}
              card={card}
              joinedMatchIds={joinedMatchIds}
              onJoin={() => onJoin(match)}
              delay={idx * 0.05}
            />
          ))
        )}
      </div>
    </motion.div>
  );
}

// ============================================================
// MATCH ROW — individual match inside a game card
// ============================================================
function MatchRow({
  match,
  card,
  joinedMatchIds,
  onJoin,
  delay,
}: {
  match: GameMatch;
  card: GameMatchCard;
  joinedMatchIds: string[];
  onJoin: () => void;
  delay: number;
}) {
  const isJoined = joinedMatchIds.includes(match.id);
  const fillPercent = (match.slotsFilled / match.slotsTotal) * 100;
  const schedule = new Date(match.startTime);
  const dateStr = schedule.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  const timeStr = schedule.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  // Use COMPUTED live status (auto-transitions upcoming → ongoing → completed based on time)
  const isOngoing = getLiveMatchStatus(match) === "ongoing";

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
      className="p-3 hover:bg-overlay/30 transition-colors"
    >
      {/* Match title + badges */}
      <div className="flex items-center gap-2 mb-2.5">
        <Bomb className="h-3.5 w-3.5 text-text-3 shrink-0" />
        <span className="rounded-md bg-brand/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand shrink-0">
          #{match.matchNumber}
        </span>
        <p className="text-sm font-bold text-text-1 flex-1 truncate">
          {card.gameName.split(" ")[0]} – {match.title}
        </p>
        {/* Mode badge */}
        <span
          className="rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
          style={{
            backgroundColor: isOngoing ? "#EF444422" : `${card.primaryColor}22`,
            color: isOngoing ? "#EF4444" : card.primaryColor,
          }}
        >
          {match.mode}
        </span>
        {/* Map badge */}
        <span className="rounded-md bg-overlay px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-text-2">
          {match.map}
        </span>
        {isOngoing && (
          <span className="flex items-center gap-1 rounded-md bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-red-400">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75"></span>
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500"></span>
            </span>
            LIVE
          </span>
        )}
      </div>

      {/* Match details grid — date/time, prize pool, per kill */}
      <div className="grid grid-cols-3 gap-2 mb-2.5">
        {/* Date & Time */}
        <div className="rounded-lg bg-overlay/60 p-2">
          <div className="flex items-center gap-1">
            <Calendar className="h-2.5 w-2.5 text-red-400" />
            <span className="text-[8px] uppercase tracking-wide text-text-3">Date</span>
          </div>
          <p className="mt-0.5 text-[11px] font-semibold text-red-400">{dateStr}</p>
          <p className="text-[11px] font-semibold text-red-400">{timeStr}</p>
        </div>

        {/* Prize Pool */}
        <div className="rounded-lg bg-overlay/60 p-2">
          <div className="flex items-center gap-1">
            <Trophy className="h-2.5 w-2.5 text-gold" />
            <span className="text-[8px] uppercase tracking-wide text-text-3">Prize</span>
          </div>
          <p className="mt-0.5 font-mono text-sm font-bold text-text-1">
            ₹{match.prizePool.toLocaleString("en-IN")}
          </p>
        </div>

        {/* Per Kill */}
        <div className="rounded-lg bg-overlay/60 p-2">
          <div className="flex items-center gap-1">
            <Crosshair className="h-2.5 w-2.5 text-blue-400" />
            <span className="text-[8px] uppercase tracking-wide text-text-3">Per Kill</span>
          </div>
          <p className="mt-0.5 font-mono text-sm font-bold text-blue-400">
            {match.perKill > 0 ? `₹${match.perKill}` : "—"}
          </p>
        </div>
      </div>

      {/* Slots progress + Join button */}
      <div className="flex items-center gap-3">
        {/* Slots progress */}
        <div className="flex-1">
          <div className="flex items-center justify-between text-[10px] mb-1">
            <span className="flex items-center gap-1 text-text-2">
              <Users className="h-2.5 w-2.5" />
              <span className="font-mono font-bold text-text-1">{match.slotsFilled}</span>
              <span className="text-text-3">/{match.slotsTotal}</span>
            </span>
            <span className="text-text-3">
              {match.slotsTotal - match.slotsFilled} slots left
            </span>
          </div>
          {/* Progress bar */}
          <div className="h-1.5 overflow-hidden rounded-full bg-overlay">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${fillPercent}%` }}
              transition={{ duration: 0.6, delay: delay + 0.2 }}
              className="h-full rounded-full"
              style={{
                backgroundColor: fillPercent >= 80 ? "#EF4444" : fillPercent >= 50 ? "#F59E0B" : card.primaryColor,
              }}
            />
          </div>
        </div>

        {/* Join button */}
        <button
          onClick={onJoin}
          disabled={isJoined || match.slotsFilled >= match.slotsTotal}
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all active:scale-95",
            isJoined
              ? "bg-green-500/15 text-green-400"
              : match.slotsFilled >= match.slotsTotal
                ? "bg-overlay text-text-3 cursor-not-allowed"
                : "gradient-brand text-white",
          )}
        >
          {isJoined ? (
            <>
              ✓ Joined
            </>
          ) : match.slotsFilled >= match.slotsTotal ? (
            "Full"
          ) : (
            <>
              <IndianRupee className="h-3 w-3" />
              {match.entryFee} JOIN
            </>
          )}
        </button>
      </div>
    </motion.div>
  );
}
