"use client";

import { motion } from "framer-motion";
import { Plus, ArrowUpRight, Gamepad2, UserPlus } from "lucide-react";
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

      {/* Quick actions */}
      <div className="grid grid-cols-4 gap-2">
        <QuickAction icon={Plus} label="Add Money" color="#10B981" onClick={() => navigate("wallet-add")} />
        <QuickAction icon={ArrowUpRight} label="Withdraw" color="#F59E0B" onClick={() => navigate("wallet-withdraw")} />
        <QuickAction icon={Gamepad2} label="Play Now" color="#7C3AED" onClick={() => navigate("gaming-adda")} />
        <QuickAction icon={UserPlus} label="Refer" color="#3B82F6" onClick={() => navigate("referral")} />
      </div>

      {/* 3 Game Cards with inner mode cards (Solo, Duo, Squad, etc.) */}
      <GameModeCards />

      {/* Live activity feed (real-time via Socket.io) */}
      <LiveActivityFeed />
    </div>
  );
}

function QuickAction({
  icon: Icon,
  label,
  color,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  color: string;
  onClick: () => void;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className="flex flex-col items-center gap-2 rounded-xl border border-token bg-raised p-3 transition-colors hover:border-brand/40"
    >
      <div
        className="flex h-9 w-9 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${color}22` }}
      >
        <Icon className="h-4 w-4" style={{ color }} />
      </div>
      <span className="text-[11px] font-medium text-text-2">{label}</span>
    </motion.button>
  );
}
