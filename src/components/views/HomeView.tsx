"use client";

import { motion } from "framer-motion";
import { Trophy, ChevronRight } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { BannerZone, LiveTicker } from "@/components/banners/BannerZone";
import { BalanceCard } from "@/components/wallet/BalanceCard";
import { LiveActivityFeed } from "@/components/layout/LiveActivityFeed";
import { GameModeCards } from "@/components/game/GameModeCards";

export function HomeView() {
  const { navigate } = useAppStore();

  return (
    <div className="space-y-5 fade-in">
      {/* Banners */}
      <BannerZone targetScreen="home" />

      {/* Live ticker */}
      <LiveTicker />

      {/* Balance */}
      <BalanceCard />

      {/* 3 Game Cards with inner mode cards (Solo, Duo, Squad, etc.) */}
      <GameModeCards />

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

      {/* Live activity feed (real-time via Socket.io) */}
      <LiveActivityFeed />
    </div>
  );
}
