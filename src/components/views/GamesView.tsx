"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Search, SlidersHorizontal, Gamepad2 } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { GameCard } from "@/components/game/GameCard";
import { cn } from "@/lib/utils";
import type { GameCategoryType } from "@/lib/types";

const CATEGORY_FILTERS: { key: GameCategoryType | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "battle_royale", label: "Battle Royale" },
  { key: "moba", label: "MOBA" },
  { key: "fps", label: "FPS" },
  { key: "strategy", label: "Strategy" },
  { key: "sports", label: "Sports" },
  { key: "casual", label: "Casual" },
];

export function GamesView() {
  const { games } = useAppStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<GameCategoryType | "all">("all");

  const filtered = useMemo(() => {
    return games
      .filter((g) => g.isActive)
      .filter((g) => filter === "all" || g.category === filter)
      .filter(
        (g) =>
          !search ||
          g.name.toLowerCase().includes(search.toLowerCase()) ||
          g.description.toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [games, search, filter]);

  return (
    <div className="space-y-5 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-text-1">Games</h1>
        <p className="mt-1 text-sm text-text-3">
          Browse {games.length} supported games · {games.reduce((sum, g) => sum + g.activeTournaments, 0)} tournaments live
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

      {/* Category filters */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
        {CATEGORY_FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              filter === f.key
                ? "border-brand bg-brand/15 text-brand"
                : "border-token bg-overlay text-text-2 hover:border-brand/40",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-token bg-raised py-16">
          <Gamepad2 className="h-10 w-10 text-text-3" />
          <p className="mt-3 text-sm font-medium text-text-2">No games found</p>
          <p className="mt-1 text-xs text-text-3">Try a different search or filter</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((g) => (
            <GameCard key={g.id} game={g} />
          ))}
        </div>
      )}
    </div>
  );
}
