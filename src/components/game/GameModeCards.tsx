"use client";

import { motion } from "framer-motion";
import {
  Gamepad2,
  CheckCircle2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import type { GameMatchCard } from "@/lib/types";
import { getLiveMatchStatus } from "@/lib/gaming-adda-data";
import { useNow } from "@/lib/useNow";

// Mode metadata — must match GameModesView's MODE_META
const MODE_META: Record<string, { icon: string; color: string; image?: string }> = {
  "FF Solo": { icon: "🎯", color: "#F59E0B", image: "/ff-solo.png" },
  "FF Duo": { icon: "👥", color: "#3B82F6", image: "/ff-duo.png" },
  "LW 1V1": { icon: "🛡️", color: "#10B981", image: "/lw-1v1.png" },
  "CS 1V1": { icon: "⚔️", color: "#EF4444", image: "/cs-1v1.png" },
  "CS 2V2": { icon: "⚔️", color: "#EF4444", image: "/cs-2v2.png" },
  "LW 2V2": { icon: "🐺", color: "#8B5CF6", image: "/lw-2v2.png" },
  "1V1": { icon: "🎯", color: "#F59E0B", image: "/cs-1v1.png" },
  "4P": { icon: "🎲", color: "#E74C3C" },
};

export function GameModeCards() {
  const { navigate, editableMatchCards, joinedMatchIds } = useAppStore();
  useNow(30000);
  const cards = editableMatchCards;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Gamepad2 className="h-4 w-4 text-brand" />
        <h2 className="text-lg font-bold text-text-1">Tournament Matches</h2>
        <div className="ml-auto flex items-center gap-2">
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

      {/* Show modes directly on the home page — no collapsed game card */}
      {cards.map((card, cardIdx) => (
        <ModeGrid
          key={card.id}
          card={card}
          cardIdx={cardIdx}
          joinedMatchIds={joinedMatchIds}
          onModeClick={(mode) => navigate("game-matches", { gameSlug: card.gameSlug, mode })}
        />
      ))}
    </div>
  );
}

// ============================================================
// MODE GRID — shows all modes for a game directly on home page
// ============================================================
function ModeGrid({
  card,
  cardIdx,
  joinedMatchIds,
  onModeClick,
}: {
  card: GameMatchCard;
  cardIdx: number;
  joinedMatchIds: string[];
  onModeClick: (mode: string) => void;
}) {
  // Group matches by mode
  const modes = Array.from(new Set(card.matches.map((m) => m.mode)));

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: cardIdx * 0.08 }}
    >
      {/* Game name header */}
      <div className="mb-2 flex items-center gap-2">
        <span className="text-xl">{card.icon}</span>
        <h3 className="text-sm font-bold text-text-1">{card.gameName}</h3>
      </div>

      {/* Mode cards — 3 per row */}
      <div className="grid grid-cols-3 gap-3">
        {modes.map((mode, idx) => {
          const meta = MODE_META[mode] || { icon: "🎮", color: "#7C3AED" };
          const modeMatches = card.matches.filter((m) => m.mode === mode);
          const liveCount = modeMatches.filter(
            (m) => getLiveMatchStatus(m) === "ongoing" && joinedMatchIds.includes(m.id),
          ).length;

          return (
            <motion.button
              key={mode}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onModeClick(mode)}
              className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-token bg-raised transition-colors hover:border-brand/40"
            >
              {/* Background image for modes that have one */}
              {meta.image ? (
                <img
                  src={meta.image}
                  alt={mode}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl"
                    style={{ backgroundColor: `${meta.color}18` }}
                  >
                    {meta.icon}
                  </div>
                </div>
              )}

              {/* Dark gradient overlay for image modes */}
              {meta.image && (
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              )}

              {/* Mode name at bottom */}
              <div className="absolute bottom-2 left-0 right-0 text-center">
                <p className={cn("font-bold", meta.image ? "text-sm text-white drop-shadow" : "text-sm text-text-1")}>
                  {mode}
                </p>
                <p className={cn("text-[10px]", meta.image ? "text-white/70" : "text-text-3")}>
                  {modeMatches.length} match{modeMatches.length !== 1 ? "es" : ""}
                </p>
                {liveCount > 0 && (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-red-500/80 px-1.5 py-0.5 text-[8px] font-bold uppercase text-white">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                    </span>
                    {liveCount} LIVE
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}

function cn(...args: (string | undefined | false)[]) {
  return args.filter(Boolean).join(" ");
}
