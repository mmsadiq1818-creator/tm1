"use client";

import { motion } from "framer-motion";
import { Plus, ArrowUpRight, Gamepad2, UserPlus, ChevronRight, Trophy, Users, Zap } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { BannerZone, LiveTicker } from "@/components/banners/BannerZone";
import { BalanceCard } from "@/components/wallet/BalanceCard";
import { GameCard, TournamentCard } from "@/components/game/GameCard";
import { LiveActivityFeed } from "@/components/layout/LiveActivityFeed";

export function HomeView() {
  const { tournaments, games, navigate, user } = useAppStore();

  const liveTournaments = tournaments.filter((t) => t.status === "live");
  const openTournaments = tournaments
    .filter((t) => t.status === "registration_open")
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
    .slice(0, 6);
  const featuredGames = games.filter((g) => g.isFeatured);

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
        <QuickAction icon={Gamepad2} label="Play Now" color="#7C3AED" onClick={() => navigate("games")} />
        <QuickAction icon={UserPlus} label="Refer" color="#3B82F6" onClick={() => navigate("referral")} />
      </div>

      {/* Live now */}
      {liveTournaments.length > 0 && (
        <Section
          title="Live Now"
          icon={<span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75"></span><span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span></span>}
          accentColor="#EF4444"
          action={{ label: "View All", onClick: () => navigate("games", { filter: "live" }) }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {liveTournaments.slice(0, 6).map((t) => (
              <TournamentCard key={t.id} tournamentId={t.id} />
            ))}
          </div>
        </Section>
      )}

      {/* Featured games */}
      <Section
        title="Featured Games"
        icon={<Zap className="h-4 w-4 text-gold" />}
        accentColor="#F59E0B"
        action={{ label: "All Games", onClick: () => navigate("games") }}
      >
        <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          {featuredGames.map((g) => (
            <div key={g.id} className="w-[180px] shrink-0">
              <GameCard game={g} />
            </div>
          ))}
        </div>
      </Section>

      {/* Upcoming tournaments */}
      <Section
        title="Upcoming Tournaments"
        icon={<Trophy className="h-4 w-4 text-brand" />}
        accentColor="#7C3AED"
        action={{ label: "Browse All", onClick: () => navigate("games") }}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {openTournaments.map((t) => (
            <TournamentCard key={t.id} tournamentId={t.id} />
          ))}
        </div>
      </Section>

      {/* Quick match cards — Free Fire MAX, BGMI, Ludo King */}
      <button
        onClick={() => navigate("gaming-adda")}
        className="w-full rounded-2xl border border-brand/40 bg-brand/5 p-4 text-left transition-colors hover:bg-brand/10"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg gradient-brand">
            <Gamepad2 className="h-5 w-5 text-white" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-text-1">Quick Match Tournaments</p>
            <p className="text-[11px] text-text-3">Free Fire MAX · BGMI · Ludo King — 17 live matches</p>
          </div>
          <ChevronRight className="h-4 w-4 text-brand" />
        </div>
      </button>

      {/* Stats summary */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard icon={Trophy} label="Tournaments" value={user?.tournamentsPlayed.toString() || "0"} sub={`${user?.tournamentsWon || 0} won`} color="#F59E0B" />
        <StatCard icon={Users} label="Active Now" value={liveTournaments.length.toString()} sub="live matches" color="#EF4444" />
        <StatCard icon={Gamepad2} label="Games" value={games.length.toString()} sub="available" color="#7C3AED" />
      </div>

      {/* Live activity feed (real-time via Socket.io) */}
      <LiveActivityFeed />
    </div>
  );
}

function Section({
  title,
  icon,
  accentColor,
  action,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  accentColor?: string;
  action?: { label: string; onClick: () => void };
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-lg font-bold text-text-1">{title}</h2>
        </div>
        {action && (
          <button
            onClick={action.onClick}
            className="flex items-center gap-1 text-xs font-medium text-text-2 transition-colors hover:text-brand"
          >
            {action.label}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {children}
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

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub: string;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-token bg-raised p-3">
      <div className="flex items-center gap-1.5">
        <Icon className="h-3 w-3" style={{ color }} />
        <span className="text-[10px] uppercase tracking-wide text-text-3">{label}</span>
      </div>
      <p className="mt-1.5 font-mono text-xl font-bold text-text-1">{value}</p>
      <p className="text-[10px] text-text-3">{sub}</p>
    </div>
  );
}
