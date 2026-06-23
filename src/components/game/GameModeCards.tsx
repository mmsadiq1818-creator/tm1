"use client";

import { motion } from "framer-motion";
import {
  ChevronRight,
  Trophy,
  Gamepad2,
  CheckCircle2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import type { GameMatchCard } from "@/lib/types";
import { getLiveMatchStatus } from "@/lib/gaming-adda-data";
import { useNow } from "@/lib/useNow";

export function GameModeCards() {
  const { navigate, editableMatchCards, joinedMatchIds } = useAppStore();
  useNow(30000); // re-render every 30s so live counts stay accurate
  const cards = editableMatchCards;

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

      {/* Game cards — collapsed, click to open sub-categories page */}
      {cards.map((card, cardIdx) => (
        <GameCardCollapsed
          key={card.id}
          card={card}
          cardIdx={cardIdx}
          joinedMatchIds={joinedMatchIds}
          onClick={() => navigate("game-modes", { gameSlug: card.gameSlug })}
        />
      ))}
    </div>
  );
}

// ============================================================
// COLLAPSED GAME CARD — shows game summary, click navigates to modes page
// ============================================================
function GameCardCollapsed({
  card,
  cardIdx,
  joinedMatchIds,
  onClick,
}: {
  card: GameMatchCard;
  cardIdx: number;
  joinedMatchIds: string[];
  onClick: () => void;
}) {
  const totalPrize = card.matches.reduce((s, m) => s + m.prizePool, 0);
  // Live matches only visible to joined users — count only those the user joined
  const liveCount = card.matches.filter(
    (m) => getLiveMatchStatus(m) === "ongoing" && joinedMatchIds.includes(m.id),
  ).length;
  const modeCount = new Set(card.matches.map((m) => m.mode)).size;

  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: cardIdx * 0.08 }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="group relative w-full overflow-hidden rounded-2xl border bg-raised p-4 text-left transition-colors hover:border-brand/40"
      style={{ borderColor: `${card.primaryColor}40` }}
    >
      {/* Gradient background glow */}
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-30 blur-2xl transition-opacity group-hover:opacity-50"
        style={{ backgroundColor: card.primaryColor }}
      />

      <div className="relative flex items-center gap-3">
        {/* Game icon */}
        <div
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-3xl"
          style={{
            backgroundColor: `${card.primaryColor}22`,
            border: `1px solid ${card.primaryColor}44`,
          }}
        >
          {card.icon}
        </div>

        {/* Game name + stats */}
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-bold text-text-1">{card.gameName}</h3>
          <p className="text-[11px] text-text-3">
            {card.matches.length} matches · {modeCount} modes
          </p>
          <div className="mt-1.5 flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1 text-gold">
              <Trophy className="h-3 w-3" />
              <span className="font-mono font-bold">₹{totalPrize.toLocaleString("en-IN")}</span>
              <span className="text-text-3">prize</span>
            </span>
            {liveCount > 0 && (
              <span className="flex items-center gap-1 text-red-400">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
                </span>
                {liveCount} live
              </span>
            )}
          </div>
        </div>

        {/* Chevron right — indicates clickable to open sub-categories */}
        <motion.div
          animate={{ x: 0 }}
          whileHover={{ x: 4 }}
          className="shrink-0"
        >
          <ChevronRight className="h-5 w-5 text-text-3 transition-colors group-hover:text-brand" />
        </motion.div>
      </div>
    </motion.button>
  );
}
