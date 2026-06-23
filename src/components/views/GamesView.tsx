"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Gamepad2,
  Swords,
  Dices,
  Trophy,
  Users,
  Crown,
  ChevronRight,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrencyCompact } from "@/lib/utils";
import type { GameCategory, GameCategoryType } from "@/lib/types";

// ============================================================
// CATEGORY META — icon + color + label for each game category
// ============================================================
const CATEGORY_META: Record<
  GameCategoryType,
  { label: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; color: string; description: string }
> = {
  battle_royale: {
    label: "Battle Royale",
    icon: Swords,
    color: "#FF6B35",
    description: "Last player/team standing wins · Survival shooter",
  },
  casual: {
    label: "Casual",
    icon: Dices,
    color: "#10B981",
    description: "Quick games · Easy to learn · Fun with friends",
  },
  moba: {
    label: "MOBA",
    icon: Trophy,
    color: "#3B82F6",
    description: "5v5 strategic team battles",
  },
  fps: {
    label: "FPS",
    icon: Swords,
    color: "#EF4444",
    description: "First-person shooter · Tactical combat",
  },
  strategy: {
    label: "Strategy",
    icon: Crown,
    color: "#7C3AED",
    description: "Outsmart your opponent · Turn-based",
  },
  sports: {
    label: "Sports",
    icon: Trophy,
    color: "#F59E0B",
    description: "Competitive sports simulation",
  },
  cricket: {
    label: "Cricket",
    icon: Trophy,
    color: "#10B981",
    description: "Cricket tournaments · Fantasy leagues",
  },
};

// Build the filter list dynamically — only show categories that have games
function useCategoryFilters(games: GameCategory[]) {
  const availableTypes = new Set(games.filter((g) => g.isActive).map((g) => g.category));
  return [
    { key: "all" as const, label: "All Games" },
    ...Array.from(availableTypes).map((cat) => ({
      key: cat,
      label: CATEGORY_META[cat]?.label || cat,
    })),
  ];
}

export function GamesView() {
  const { games, navigate } = useAppStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<GameCategoryType | "all">("all");

  const activeGames = useMemo(() => games.filter((g) => g.isActive), [games]);
  const filters = useCategoryFilters(activeGames);

  const filtered = useMemo(() => {
    return activeGames
      .filter((g) => filter === "all" || g.category === filter)
      .filter(
        (g) =>
          !search ||
          g.name.toLowerCase().includes(search.toLowerCase()) ||
          g.description.toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [activeGames, search, filter]);

  // Group filtered games by category — each group becomes an outer box
  const grouped = useMemo(() => {
    const map = new Map<GameCategoryType, GameCategory[]>();
    filtered.forEach((g) => {
      if (!map.has(g.category)) map.set(g.category, []);
      map.get(g.category)!.push(g);
    });
    // Sort groups: featured categories first, then alphabetical
    return Array.from(map.entries()).sort((a, b) => {
      const aMeta = CATEGORY_META[a[0]];
      const bMeta = CATEGORY_META[b[0]];
      return aMeta.label.localeCompare(bMeta.label);
    });
  }, [filtered]);

  const totalLive = games.reduce((sum, g) => sum + g.activeTournaments, 0);

  return (
    <div className="space-y-5 fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-text-1">Games</h1>
        <p className="mt-1 text-sm text-text-3">
          Browse {games.length} supported games · {totalLive} tournaments live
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
        {filters.map((f) => {
          const meta = f.key !== "all" ? CATEGORY_META[f.key as GameCategoryType] : null;
          const Icon = meta?.icon || Gamepad2;
          const count =
            f.key === "all"
              ? activeGames.length
              : activeGames.filter((g) => g.category === f.key).length;
          return (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                filter === f.key
                  ? "border-brand bg-brand/15 text-brand"
                  : "border-token bg-overlay text-text-2 hover:border-brand/40",
              )}
            >
              <Icon
                className="h-3 w-3"
                style={filter === f.key && meta ? { color: meta.color } : undefined}
              />
              {f.label}
              <span className="ml-0.5 rounded-full bg-overlay px-1.5 text-[9px] font-bold text-text-3">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Grouped games — each category is an outer box with inner game cards */}
      {grouped.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-token bg-raised py-16">
          <Gamepad2 className="h-10 w-10 text-text-3" />
          <p className="mt-3 text-sm font-medium text-text-2">No games found</p>
          <p className="mt-1 text-xs text-text-3">Try a different search or filter</p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([category, categoryGames]) => {
            const meta = CATEGORY_META[category];
            const Icon = meta.icon;
            const categoryLive = categoryGames.reduce((s, g) => s + g.activeTournaments, 0);
            const categoryPayout = categoryGames.reduce((s, g) => s + g.totalPrizesDistributed, 0);
            return (
              <motion.div
                key={category}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="overflow-hidden rounded-2xl border bg-raised"
                style={{ borderColor: `${meta.color}30` }}
              >
                {/* Category header — outer box label */}
                <div
                  className="flex items-center gap-3 border-b p-3"
                  style={{
                    background: `linear-gradient(135deg, ${meta.color}18 0%, transparent 100%)`,
                    borderColor: `${meta.color}20`,
                  }}
                >
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: `${meta.color}22`,
                      border: `1px solid ${meta.color}44`,
                    }}
                  >
                    <Icon className="h-4 w-4" style={{ color: meta.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-text-1">{meta.label}</p>
                      <span className="rounded-full bg-overlay px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-text-3">
                        {categoryGames.length} game{categoryGames.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <p className="truncate text-[10px] text-text-3">{meta.description}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="flex items-center gap-1 text-[10px] text-text-3">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
                      </span>
                      {categoryLive} live
                    </p>
                    <p className="text-[10px] text-text-3">
                      {formatCurrencyCompact(categoryPayout)} paid
                    </p>
                  </div>
                </div>

                {/* Inner game cards — grid inside the outer box */}
                <div className="grid grid-cols-1 gap-2 p-2 sm:grid-cols-2 lg:grid-cols-3">
                  {categoryGames.map((g, idx) => (
                    <InnerGameCard
                      key={g.id}
                      game={g}
                      delay={idx * 0.05}
                      onClick={() => navigate("game-detail", { gameSlug: g.slug })}
                    />
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================
// INNER GAME CARD — sits inside the category outer box
// ============================================================
function InnerGameCard({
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
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="group relative overflow-hidden rounded-xl border border-token bg-overlay/50 p-3 text-left transition-colors hover:border-brand/40 hover:bg-overlay"
    >
      {/* Featured ribbon */}
      {game.isFeatured && (
        <div className="absolute right-2 top-2 rounded-full bg-gold/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-gold">
          ★
        </div>
      )}

      <div className="flex items-start gap-2.5">
        {/* Game icon */}
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl"
          style={{
            backgroundColor: `${game.primaryColor}22`,
            border: `1px solid ${game.primaryColor}44`,
          }}
        >
          {game.iconUrl}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-text-1 truncate">{game.name}</p>
          <p className="mt-0.5 line-clamp-1 text-[10px] text-text-3">{game.description}</p>

          {/* Stats row */}
          <div className="mt-1.5 flex items-center gap-2 text-[10px]">
            <span className="flex items-center gap-0.5 text-text-2">
              <Trophy className="h-2.5 w-2.5 text-gold" />
              <span className="font-mono font-bold">{game.activeTournaments}</span>
              <span className="text-text-3">live</span>
            </span>
            <span className="text-text-3">·</span>
            <span className="flex items-center gap-0.5 text-text-2">
              <Users className="h-2.5 w-2.5 text-blue-400" />
              <span className="font-mono">{formatCurrencyCompact(game.totalPrizesDistributed)}</span>
              <span className="text-text-3">paid</span>
            </span>
          </div>
        </div>

        {/* Chevron on hover */}
        <ChevronRight className="h-4 w-4 shrink-0 text-text-3 opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
    </motion.button>
  );
}
