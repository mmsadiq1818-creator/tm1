"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, Users, Trophy, Zap, ChevronRight } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { TournamentCard } from "@/components/game/GameCard";
import { formatCurrencyCompact, formatSchedule, cn } from "@/lib/utils";

type FilterTab = "all" | "live" | "upcoming" | "completed";

export function GameDetailView() {
  const { games, tournaments, navigate, navParams } = useAppStore();
  const slug = navParams.gameSlug || "pubg-mobile";
  const game = games.find((g) => g.slug === slug);
  const [filter, setFilter] = useState<FilterTab>("all");

  const gameTournaments = tournaments.filter((t) => t.gameSlug === slug);
  const filtered = filter === "all" ? gameTournaments : gameTournaments.filter((t) => {
    if (filter === "live") return t.status === "live";
    if (filter === "upcoming") return t.status === "registration_open" || t.status === "registration_closed";
    if (filter === "completed") return t.status === "completed" || t.status === "cancelled";
    return true;
  });

  // Group by time — useMemo must run before any early return
  const groups = useMemo(() => {
    const grouped: { label: string; tournaments: typeof filtered }[] = [];
    const live = filtered.filter((t) => t.status === "live");
    const today = filtered.filter((t) => {
      if (t.status === "live" || t.status === "completed" || t.status === "cancelled") return false;
      const s = formatSchedule(t.startTime);
      return s.label === "TODAY";
    });
    const tomorrow = filtered.filter((t) => {
      if (t.status === "live" || t.status === "completed" || t.status === "cancelled") return false;
      const s = formatSchedule(t.startTime);
      return s.label === "TOMORROW";
    });
    const later = filtered.filter((t) => {
      if (t.status === "live" || t.status === "completed" || t.status === "cancelled") return false;
      const s = formatSchedule(t.startTime);
      return s.label !== "TODAY" && s.label !== "TOMORROW";
    });
    const completed = filtered.filter((t) => t.status === "completed" || t.status === "cancelled");

    if (live.length) grouped.push({ label: "🔴 LIVE NOW", tournaments: live });
    if (today.length) {
      today.forEach((t) => {
        const s = formatSchedule(t.startTime);
        grouped.push({ label: `${s.label} · ${s.time}`, tournaments: [t] });
      });
    }
    if (tomorrow.length) {
      tomorrow.forEach((t) => {
        const s = formatSchedule(t.startTime);
        grouped.push({ label: `${s.label} · ${s.time}`, tournaments: [t] });
      });
    }
    if (later.length) {
      later.forEach((t) => {
        const s = formatSchedule(t.startTime);
        grouped.push({ label: `${s.label} · ${s.time}`, tournaments: [t] });
      });
    }
    if (completed.length) grouped.push({ label: "COMPLETED", tournaments: completed });
    return grouped;
  }, [filtered]);

  if (!game) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm text-text-2">Game not found.</p>
        <button onClick={() => navigate("games")} className="mt-3 text-brand">Browse games</button>
      </div>
    );
  }

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "all", label: "All" },
    { key: "live", label: "Live" },
    { key: "upcoming", label: "Upcoming" },
    { key: "completed", label: "Completed" },
  ];

  return (
    <div className="fade-in">
      {/* Collapsing hero */}
      <div
        className="relative overflow-hidden rounded-2xl border border-token"
        style={{
          background: `linear-gradient(135deg, ${game.primaryColor}30 0%, ${game.accentColor}15 50%, #0F0F23 100%)`,
        }}
      >
        <button
          onClick={() => navigate("games")}
          className="absolute left-4 top-4 z-10 flex items-center gap-1 rounded-lg bg-base/50 px-2 py-1.5 text-xs font-medium text-text-2 backdrop-blur transition-colors hover:text-text-1"
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </button>

        <div className="p-6 pt-16 sm:p-8 sm:pt-16">
          <div className="flex items-center gap-4">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-2xl text-4xl sm:h-24 sm:w-24 sm:text-5xl"
              style={{
                backgroundColor: `${game.primaryColor}22`,
                border: `1px solid ${game.primaryColor}55`,
              }}
            >
              {game.iconUrl}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-text-1 sm:text-3xl">{game.name}</h1>
              <p className="mt-1 text-xs uppercase tracking-wide text-text-3">
                {game.category.replace("_", " ")} · {game.platform}
              </p>
            </div>
          </div>

          <p className="mt-4 max-w-2xl text-sm text-text-2">{game.description}</p>

          <div className="mt-5 grid grid-cols-3 gap-3">
            <HeroStat icon={Trophy} label="Tournaments" value={game.totalTournaments.toString()} color="#F59E0B" />
            <HeroStat icon={Zap} label="Active" value={game.activeTournaments.toString()} color="#10B981" />
            <HeroStat icon={Users} label="Prizes Paid" value={formatCurrencyCompact(game.totalPrizesDistributed)} color="#7C3AED" />
          </div>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="sticky top-14 z-30 -mx-4 mt-4 border-b border-token bg-base/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-lg sm:border sm:px-3">
        <div className="flex gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={cn(
                "flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:flex-none",
                filter === tab.key
                  ? "bg-brand text-white"
                  : "text-text-2 hover:bg-overlay hover:text-text-1",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tournament list grouped */}
      <div className="mt-5 space-y-6">
        {groups.length === 0 ? (
          <div className="rounded-2xl border border-token bg-raised py-12 text-center">
            <p className="text-sm text-text-2">No tournaments in this filter.</p>
          </div>
        ) : (
          groups.map((group, i) => (
            <div key={i}>
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-text-3">
                {group.label}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {group.tournaments.map((t) => (
                  <TournamentCard key={t.id} tournamentId={t.id} />
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function HeroStat({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-token bg-base/40 p-3 backdrop-blur">
      <div className="flex items-center gap-1.5">
        <Icon className="h-3 w-3" style={{ color }} />
        <span className="text-[10px] uppercase tracking-wide text-text-3">{label}</span>
      </div>
      <p className="mt-1 font-mono text-lg font-bold text-text-1">{value}</p>
    </div>
  );
}
