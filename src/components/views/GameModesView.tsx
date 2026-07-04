"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Trophy,
  Users,
  Crosshair,
  Calendar,
  ChevronRight,
  Gamepad2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { GameMatch, GameMatchCard } from "@/lib/types";
import { getLiveMatchStatus } from "@/lib/gaming-adda-data";
import { useNow } from "@/lib/useNow";

// ============================================================
// MODE META — icon + color + description for each game mode
// ============================================================
const MODE_META: Record<
  string,
  { icon: string; color: string; description: string; teamSize: string; image?: string }
> = {
  "FF Solo": {
    icon: "🎯",
    color: "#F59E0B",
    description: "Free Fire · 1 vs all · Last player standing",
    teamSize: "1 player",
    image: "/ff-solo.png",
  },
  "FF Duo": {
    icon: "👥",
    color: "#3B82F6",
    description: "Free Fire · 2-player teams · Coordinate to win",
    teamSize: "2 players",
    image: "/ff-duo.png",
  },
  "LW 1V1": {
    icon: "🛡️",
    color: "#10B981",
    description: "Lone Wolf · 1 vs 1 ranked",
    teamSize: "1 player",
    image: "/lw-1v1.png",
  },
  "CS 1V1": {
    icon: "⚔️",
    color: "#EF4444",
    description: "Clash Squad · Head-to-head duel",
    teamSize: "1 vs 1",
    image: "/cs-1v1.png",
  },
  "CS 2V2": {
    icon: "⚔️",
    color: "#EF4444",
    description: "Clash Squad · 2v2 tactical",
    teamSize: "2 vs 2",
    image: "/cs-2v2.png",
  },
  "LW 2V2": {
    icon: "🐺",
    color: "#8B5CF6",
    description: "Lone Wolf · 2 vs 2 ranked",
    teamSize: "2 vs 2",
    image: "/lw-2v2.png",
  },
  "1V1": {
    icon: "🎯",
    color: "#F59E0B",
    description: "Head-to-head · Quick match",
    teamSize: "1 vs 1",
    image: "/cs-1v1.png",
  },
  "4P": {
    icon: "🎲",
    color: "#E74C3C",
    description: "4-player classic board",
    teamSize: "4 players",
  },
};

export function GameModesView() {
  const { navigate, navParams, editableMatchCards, games, joinedMatchIds } = useAppStore();
  useNow(30000); // re-render every 30s so live counts stay accurate
  const gameSlug = navParams?.gameSlug;

  // Find the game card (from editableMatchCards — admin can edit these)
  const card: GameMatchCard | undefined = useMemo(
    () => editableMatchCards.find((c) => c.gameSlug === gameSlug),
    [editableMatchCards, gameSlug],
  );

  // Also find the game category for description
  const gameCategory = useMemo(
    () => games.find((g) => g.slug === gameSlug),
    [games, gameSlug],
  );

  // Group matches by mode
  const modeGroups = useMemo(() => {
    if (!card) return [];
    const map = new Map<string, GameMatch[]>();
    card.matches.forEach((m) => {
      if (!map.has(m.mode)) map.set(m.mode, []);
      map.get(m.mode)!.push(m);
    });
    return Array.from(map.entries()).map(([mode, matches]) => {
      const meta = MODE_META[mode] || {
        icon: "🎮",
        color: card.primaryColor,
        description: "Custom mode",
        teamSize: "Variable",
      };
      const totalPrize = matches.reduce((s, m) => s + m.prizePool, 0);
      const totalSlots = matches.reduce((s, m) => s + m.slotsTotal, 0);
      const filledSlots = matches.reduce((s, m) => s + m.slotsFilled, 0);
      // Live matches only visible to joined users — count only those the user joined
      const liveCount = matches.filter(
        (m) => getLiveMatchStatus(m) === "ongoing" && joinedMatchIds.includes(m.id),
      ).length;
      const hasPerKill = matches.some((m) => m.perKill > 0);
      const perKillRate = matches.find((m) => m.perKill > 0)?.perKill || 0;
      // Only show matches that are visible: upcoming/completed always visible, live only if joined
      const visibleMatches = matches.filter((m) => {
        const liveStatus = getLiveMatchStatus(m);
        if (liveStatus === "ongoing" && !joinedMatchIds.includes(m.id)) return false;
        return true;
      });
      return {
        mode,
        matches: visibleMatches,
        meta,
        totalPrize,
        totalSlots,
        filledSlots,
        liveCount,
        hasPerKill,
        perKillRate,
      };
    });
  }, [card, joinedMatchIds]);

  if (!card) {
    return (
      <div className="space-y-4 fade-in">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("games")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-text-1">Game not found</h1>
            <p className="text-[11px] text-text-3">The game you selected doesn't exist</p>
          </div>
        </div>
        <button
          onClick={() => navigate("games")}
          className="rounded-xl gradient-brand px-4 py-2 text-sm font-bold text-white"
        >
          ← Back to Games
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 fade-in pb-4">
      {/* Header with back button */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("games")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2 hover:text-text-1"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl"
            style={{
              backgroundColor: `${card.primaryColor}22`,
              border: `1px solid ${card.primaryColor}44`,
            }}
          >
            {card.icon}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-text-1 truncate">{card.gameName}</h1>
            <p className="text-[11px] text-text-3 truncate">
              {gameCategory?.description || "Choose a game mode to view matches"}
            </p>
          </div>
        </div>
      </div>

      {/* Section heading */}
      <div>
        <h2 className="text-sm font-bold text-text-1">Select Game Mode</h2>
        <p className="text-[11px] text-text-3">
          Tap a mode to view all available matches · {modeGroups.length} modes available
        </p>
      </div>

      {/* Mode cards grid — 3 per row, simple plain design */}
      <div className="grid grid-cols-3 gap-3">
        {modeGroups.map((group, idx) => (
          <motion.button
            key={group.mode}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate("game-matches", { gameSlug: card.gameSlug, mode: group.mode })}
            className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-token bg-raised transition-colors hover:border-brand/40"
          >
            {/* Card with image — image fills the card, mode name in dark bar at bottom */}
            {group.meta.image ? (
              <>
                <img
                  src={group.meta.image}
                  alt={group.mode}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-2 py-1.5 text-center backdrop-blur-sm">
                  <p className="font-bold text-sm text-white">{group.mode}</p>
                </div>
              </>
            ) : (
              /* Card without image — emoji icon + text */
              <div className="flex h-full flex-col items-center justify-center p-4 text-center">
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl"
                  style={{ backgroundColor: `${group.meta.color}18` }}
                >
                  {group.meta.icon}
                </div>
                <p className="mt-3 text-sm font-bold text-text-1">{group.mode}</p>
                <p className="mt-1 text-[10px] text-text-3">
                  {group.matches.length} match{group.matches.length !== 1 ? "es" : ""}
                </p>
                {group.liveCount > 0 && (
                  <span className="mt-1.5 flex items-center gap-1 rounded-full bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-red-400">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
                    </span>
                    {group.liveCount} LIVE
                  </span>
                )}
              </div>
            )}
          </motion.button>
        ))}
      </div>
    </div>
  );
}
