"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Search, Gamepad2, ChevronRight } from "lucide-react";
import { useAppStore } from "@/lib/store";
import type { GameCategory } from "@/lib/types";

export function GamesView() {
  const { games, navigate } = useAppStore();
  const [search, setSearch] = useState("");

  const activeGames = useMemo(() => games.filter((g) => g.isActive), [games]);

  const filtered = useMemo(() => {
    return activeGames
      .filter(
        (g) =>
          !search ||
          g.name.toLowerCase().includes(search.toLowerCase()) ||
          g.description.toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [activeGames, search]);

  return (
    <div className="space-y-5 fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-text-1">Games</h1>
        <p className="mt-1 text-sm text-text-3">
          {activeGames.length} games available
        </p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-3" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search games..."
          className="w-full rounded-xl border border-token bg-overlay py-2.5 pl-10 pr-4 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
        />
      </div>

      {/* Game cards — 2 per row, simple plain design */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-token bg-raised py-16">
          <Gamepad2 className="h-10 w-10 text-text-3" />
          <p className="mt-3 text-sm font-medium text-text-2">No games found</p>
          <p className="mt-1 text-xs text-text-3">Try a different search</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {filtered.map((g, idx) => (
            <GameCardSimple
              key={g.id}
              game={g}
              delay={idx * 0.05}
              onClick={() => navigate("game-modes", { gameSlug: g.slug })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// SIMPLE GAME CARD — minimal, plain design
// ============================================================
function GameCardSimple({
  game,
  delay,
  onClick,
}: {
  game: GameCategory;
  delay: number;
  onClick: () => void;
}) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="group flex flex-col items-center justify-center rounded-xl border border-token bg-raised p-4 text-center transition-colors hover:border-brand/40"
    >
      {/* Game icon — large, centered */}
      <div
        className="flex h-16 w-16 items-center justify-center rounded-2xl text-4xl"
        style={{ backgroundColor: `${game.primaryColor}18` }}
      >
        {game.iconUrl}
      </div>

      {/* Game name */}
      <p className="mt-3 text-sm font-bold text-text-1">{game.name}</p>

      {/* Description */}
      <p className="mt-1 line-clamp-1 text-[10px] text-text-3">{game.description}</p>

      {/* Chevron hint */}
      <ChevronRight className="mt-2 h-3.5 w-3.5 text-text-3 opacity-0 transition-opacity group-hover:opacity-100" />
    </motion.button>
  );
}
