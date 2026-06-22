"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  ChevronRight,
  Users,
  Trophy,
  Clock,
  Crosshair,
  IndianRupee,
  Bomb,
  Calendar,
  Gamepad2,
  CheckCircle2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { GAMING_ADDA_CARDS } from "@/lib/gaming-adda-data";
import { cn } from "@/lib/utils";
import type { GameMatch, GameMatchCard } from "@/lib/types";
import { playSound } from "@/lib/sounds";

const MODE_ICONS: Record<string, string> = {
  Solo: "🎯",
  Duo: "👥",
  Squad: "🛡️",
  "CS 1V1": "⚔️",
  "CS 2V2": "⚔️",
  "Lone Wolf": "🐺",
  "1V1": "🎯",
  "4P": "🎲",
};

const MODE_COLORS: Record<string, string> = {
  Solo: "#F59E0B",
  Duo: "#3B82F6",
  Squad: "#10B981",
  "CS 1V1": "#EF4444",
  "CS 2V2": "#EF4444",
  "Lone Wolf": "#9B59B6",
  "1V1": "#F59E0B",
  "4P": "#E74C3C",
};

export function GameModeCards() {
  const { pushToast, wallet, joinMatch, joinedMatchIds, navigate, editableMatchCards } = useAppStore();
  const cards = editableMatchCards;
  const [expandedGame, setExpandedGame] = useState<string | null>(cards[0]?.id || null);

  const handleJoin = (match: GameMatch, card: GameMatchCard) => {
    const totalBalance = wallet.mainBalance + wallet.bonusBalance;
    if (totalBalance < match.entryFee) {
      pushToast({
        title: "Insufficient balance",
        description: `Need ₹${match.entryFee} to join ${card.gameName} ${match.title}`,
        variant: "destructive",
      });
      return;
    }
    // Deduct entry fee from wallet (bonus first, then main)
    joinMatch(match.id);
    playSound("join");
    pushToast({
      title: `Joined ${match.title} ✓`,
      description: `${card.gameName} · ${match.mode} · ${match.map} · Entry ₹${match.entryFee} · Prize ₹${match.prizePool}`,
      variant: "success",
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Gamepad2 className="h-4 w-4 text-brand" />
        <h2 className="text-lg font-bold text-text-1">Tournament Matches</h2>
        <span className="text-[11px] text-text-3 hidden sm:block">
          {cards.length} games · {cards.reduce((s, c) => s + c.matches.length, 0)} matches
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => navigate("match-results")}
            className="flex items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-bold text-gold transition-colors hover:bg-gold/20"
          >
            <Trophy className="h-3.5 w-3.5" />
            Results
          </button>
          <button
            onClick={() => navigate("my-matches")}
            className="flex items-center gap-1.5 rounded-lg border border-brand/40 bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand transition-colors hover:bg-brand/20"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            My Matches
            {joinedMatchIds.length > 0 && (
              <span className="rounded-full bg-brand px-1.5 py-0.5 text-[9px] font-bold text-white">
                {joinedMatchIds.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {cards.map((card, cardIdx) => (
        <GameCardWithModes
          key={card.id}
          card={card}
          cardIdx={cardIdx}
          isExpanded={expandedGame === card.id}
          onToggle={() => setExpandedGame(expandedGame === card.id ? null : card.id)}
          onJoin={handleJoin}
          joinedMatchIds={joinedMatchIds}
        />
      ))}
    </div>
  );
}

// ============================================================
// GAME CARD WITH MODES — expandable game card containing mode cards
// ============================================================
function GameCardWithModes({
  card,
  cardIdx,
  isExpanded,
  onToggle,
  onJoin,
  joinedMatchIds,
}: {
  card: GameMatchCard;
  cardIdx: number;
  isExpanded: boolean;
  onToggle: () => void;
  onJoin: (match: GameMatch, card: GameMatchCard) => void;
  joinedMatchIds: string[];
}) {
  // Use a Set to allow multiple modes expanded simultaneously
  const [expandedModes, setExpandedModes] = useState<Set<string>>(new Set());

  // Group matches by mode
  const modeGroups = useMemo(() => {
    const groups: Record<string, GameMatch[]> = {};
    card.matches.forEach((m) => {
      if (!groups[m.mode]) groups[m.mode] = [];
      groups[m.mode].push(m);
    });
    return groups;
  }, [card]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: cardIdx * 0.08 }}
      className="overflow-hidden rounded-2xl border bg-raised"
      style={{ borderColor: `${card.primaryColor}40` }}
    >
      {/* Game header — clickable to expand */}
      <button
        onClick={onToggle}
        className="relative w-full overflow-hidden p-4 text-left transition-colors hover:bg-overlay/30"
        style={{
          background: `linear-gradient(135deg, ${card.primaryColor}25 0%, ${card.accentColor}10 50%, transparent 100%)`,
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
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-bold text-text-1">{card.gameName}</h3>
            <p className="text-[11px] text-text-3">
              {card.matches.length} matches · {Object.keys(modeGroups).length} modes
            </p>
          </div>
          {/* Total prize */}
          <div className="text-right">
            <p className="text-[9px] uppercase tracking-wide text-text-3">Total Prize</p>
            <p className="font-mono text-sm font-bold text-gold">
              ₹{card.matches.reduce((s, m) => s + m.prizePool, 0).toLocaleString("en-IN")}
            </p>
          </div>
          {/* Expand icon */}
          <motion.div animate={{ rotate: isExpanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown className="h-4 w-4 text-text-3" />
          </motion.div>
        </div>
      </button>

      {/* Mode cards inside the game card */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="border-t"
            style={{ borderColor: `${card.primaryColor}30` }}
          >
            <div className="p-3 space-y-3">
              {Object.entries(modeGroups).map(([mode, matches]) => {
                const modeKey = `${card.id}-${mode}`;
                // Auto-expand: if expandedModes is empty (initial), expand all.
                // Otherwise, check if this mode is in the set.
                const isModeExpanded = expandedModes.size === 0 || expandedModes.has(modeKey);
                const modeColor = MODE_COLORS[mode] || card.primaryColor;
                const modeIcon = MODE_ICONS[mode] || "🎮";
                const toggleMode = () => {
                  setExpandedModes((prev) => {
                    // If set is empty (all expanded), switch to only this mode
                    if (prev.size === 0) {
                      const allKeys = Object.keys(modeGroups).map((m) => `${card.id}-${m}`);
                      return new Set(allKeys.filter((k) => k !== modeKey));
                    }
                    const next = new Set(prev);
                    if (next.has(modeKey)) next.delete(modeKey);
                    else next.add(modeKey);
                    // If all are now in the set, reset to empty (all expanded)
                    if (next.size === Object.keys(modeGroups).length) return new Set();
                    return next;
                  });
                };
                return (
                  <div
                    key={mode}
                    className="overflow-hidden rounded-xl border border-token bg-overlay/40"
                  >
                    {/* Mode header — clickable to expand/collapse */}
                    <button
                      onClick={toggleMode}
                      className="flex w-full items-center gap-2 p-2.5 text-left transition-colors hover:bg-overlay/60"
                    >
                      <div
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-base"
                        style={{ backgroundColor: `${modeColor}22` }}
                      >
                        {modeIcon}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-text-1">{mode}</p>
                        <p className="text-[10px] text-text-3">
                          {matches.length} match{matches.length !== 1 ? "es" : ""} · Prize ₹{matches.reduce((s, m) => s + m.prizePool, 0).toLocaleString("en-IN")}
                        </p>
                      </div>
                      <motion.div animate={{ rotate: isModeExpanded ? 90 : 0 }} transition={{ duration: 0.2 }}>
                        <ChevronRight className="h-3.5 w-3.5 text-text-3" />
                      </motion.div>
                    </button>

                    {/* Matches inside mode card */}
                    <AnimatePresence initial={false}>
                      {isModeExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <div className="divide-y divide-[#2E2E58] border-t border-token">
                            {matches.map((match) => (
                              <MatchRow
                                key={match.id}
                                match={match}
                                card={card}
                                onJoin={() => onJoin(match, card)}
                                isJoined={joinedMatchIds.includes(match.id)}
                              />
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ============================================================
// MATCH ROW — individual match inside a mode card
// ============================================================
function MatchRow({
  match,
  card,
  onJoin,
  isJoined,
}: {
  match: GameMatch;
  card: GameMatchCard;
  onJoin: () => void;
  isJoined: boolean;
}) {
  const fillPercent = (match.slotsFilled / match.slotsTotal) * 100;
  const schedule = new Date(match.startTime);
  const dateStr = schedule.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  const timeStr = schedule.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  const isOngoing = match.status === "ongoing";

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className="p-3 hover:bg-overlay/30 transition-colors"
    >
      {/* Match title + badges */}
      <div className="flex items-center gap-2 mb-2.5">
        <Bomb className="h-3.5 w-3.5 text-text-3 shrink-0" />
        <p className="text-sm font-bold text-text-1 flex-1 truncate">
          {card.gameName.split(" ")[0]} – {match.title}
        </p>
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
              transition={{ duration: 0.6 }}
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
            <>✓ Joined</>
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
