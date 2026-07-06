"use client";

import { motion } from "framer-motion";
import { Trophy, ChevronRight, RefreshCw, Calendar, CheckCircle2, Users, Flame } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { BannerZone } from "@/components/banners/BannerZone";
import { GameModeCards } from "@/components/game/GameModeCards";
import { getLiveMatchStatus } from "@/lib/gaming-adda-data";
import { useNow } from "@/lib/useNow";
import { cn } from "@/lib/utils";

export function HomeView() {
  const { navigate, joinedMatchIds, editableMatchCards } = useAppStore();
  useNow(30000);

  // Count joined matches by status
  const joinedMatches = editableMatchCards.flatMap((c) =>
    c.matches.filter((m) => joinedMatchIds.includes(m.id))
  );
  const ongoingCount = joinedMatches.filter((m) => getLiveMatchStatus(m) === "ongoing").length;
  const upcomingCount = joinedMatches.filter((m) => getLiveMatchStatus(m) === "upcoming").length;
  const completedCount = joinedMatches.filter((m) => getLiveMatchStatus(m) === "completed").length;

  return (
    <div className="space-y-5 fade-in">
      {/* Banners */}
      <BannerZone targetScreen="home" />

      {/* My Matches — 3 status buttons */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-bold text-text-1">My Matches</h2>
          {joinedMatches.length > 0 && (
            <button
              onClick={() => navigate("my-matches")}
              className="text-xs font-semibold text-brand hover:underline"
            >
              View All
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-3">
          <MyMatchButton
            icon={RefreshCw}
            label="Ongoing"
            count={ongoingCount}
            color="#10B981"
            onClick={() => navigate("my-matches")}
            pulse={ongoingCount > 0}
          />
          <MyMatchButton
            icon={Calendar}
            label="Upcoming"
            count={upcomingCount}
            color="#F59E0B"
            onClick={() => navigate("my-matches")}
          />
          <MyMatchButton
            icon={CheckCircle2}
            label="Completed"
            count={completedCount}
            color="#94A3B8"
            onClick={() => navigate("my-matches")}
          />
        </div>
      </div>

      {/* Tournament Matches — Game Mode Cards */}
      <div>
        <div className="mb-2 flex items-center gap-2">
          <Flame className="h-4 w-4 text-orange-500" />
          <h2 className="text-base font-bold text-text-1">Tournament Matches</h2>
        </div>
        <GameModeCards />
      </div>

      {/* Daily Challenges link */}
      <button
        onClick={() => navigate("daily-challenges")}
        className="w-full rounded-2xl border border-gold/40 bg-gold/5 p-4 text-left transition-colors hover:bg-gold/10"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg gradient-gold">
            <Trophy className="h-5 w-5 text-white" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-text-1">Daily Challenges</p>
            <p className="text-[11px] text-text-3">Complete quests to earn XP & ₹ bonus rewards</p>
          </div>
          <ChevronRight className="h-4 w-4 text-gold" />
        </div>
      </button>
    </div>
  );
}

function MyMatchButton({
  icon: Icon,
  label,
  count,
  color,
  onClick,
  pulse,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  label: string;
  count: number;
  color: string;
  onClick: () => void;
  pulse?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="rounded-2xl border border-token bg-raised p-3 text-center transition-colors hover:border-brand/40"
    >
      <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}22` }}>
        <Icon className={cn("h-4 w-4", pulse && "animate-pulse")} style={{ color }} />
      </div>
      <p className="mt-1.5 text-xs font-bold text-text-1">{count}</p>
      <p className="text-[10px] uppercase tracking-wide text-text-3">{label}</p>
      {count === 0 && <p className="text-[9px] text-text-3">No matches</p>}
    </button>
  );
}
