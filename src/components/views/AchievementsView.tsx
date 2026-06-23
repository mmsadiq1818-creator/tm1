"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy,
  Lock,
  ChevronLeft,
  Crown,
  Star,
  Zap,
  Target,
  Users,
  Calendar,
  Sparkles,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { computeUserLevel } from "@/lib/mock-data";
import { cn, relativeTime, formatCurrency } from "@/lib/utils";
import type { Achievement, AchievementCategory, AchievementRarity } from "@/lib/types";

const RARITY_META: Record<AchievementRarity, { label: string; color: string; bg: string; border: string; glow: string }> = {
  common: { label: "Common", color: "#94A3B8", bg: "rgba(148,163,184,0.1)", border: "rgba(148,163,184,0.3)", glow: "0 0 12px rgba(148,163,184,0.2)" },
  rare: { label: "Rare", color: "#3B82F6", bg: "rgba(59,130,246,0.1)", border: "rgba(59,130,246,0.4)", glow: "0 0 16px rgba(59,130,246,0.3)" },
  epic: { label: "Epic", color: "#9B59B6", bg: "rgba(155,89,182,0.1)", border: "rgba(155,89,182,0.4)", glow: "0 0 20px rgba(155,89,182,0.4)" },
  legendary: { label: "Legendary", color: "#F59E0B", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.5)", glow: "0 0 24px rgba(245,158,11,0.5)" },
};

const CATEGORY_META: Record<AchievementCategory, { label: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }> }> = {
  tournament: { label: "Tournaments", icon: Trophy },
  wallet: { label: "Wallet", icon: Zap },
  social: { label: "Social", icon: Users },
  streak: { label: "Streaks", icon: Calendar },
  special: { label: "Special", icon: Sparkles },
};

type FilterCategory = "all" | AchievementCategory;

export function AchievementsView() {
  const { achievements, navigate, user } = useAppStore();
  const [filter, setFilter] = useState<FilterCategory>("all");
  const [showUnlockedOnly, setShowUnlockedOnly] = useState(false);

  const level = useMemo(() => computeUserLevel(achievements), [achievements]);

  const unlockedCount = achievements.filter((a) => a.unlockedAt).length;
  const totalCount = achievements.length;
  const totalXp = achievements
    .filter((a) => a.unlockedAt)
    .reduce((sum, a) => sum + a.xpReward, 0);

  const filtered = useMemo(() => {
    return achievements
      .filter((a) => filter === "all" || a.category === filter)
      .filter((a) => !showUnlockedOnly || a.unlockedAt)
      .sort((a, b) => {
        // Unlocked first, then by progress %, then by rarity
        if (a.unlockedAt && !b.unlockedAt) return -1;
        if (!a.unlockedAt && b.unlockedAt) return 1;
        const aProgress = a.currentProgress / a.maxProgress;
        const bProgress = b.currentProgress / b.maxProgress;
        if (aProgress !== bProgress) return bProgress - aProgress;
        const rarityOrder = { legendary: 0, epic: 1, rare: 2, common: 3 };
        return rarityOrder[a.rarity] - rarityOrder[b.rarity];
      });
  }, [achievements, filter, showUnlockedOnly]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, { unlocked: number; total: number }> = {};
    achievements.forEach((a) => {
      if (!counts[a.category]) counts[a.category] = { unlocked: 0, total: 0 };
      counts[a.category].total++;
      if (a.unlockedAt) counts[a.category].unlocked++;
    });
    return counts;
  }, [achievements]);

  return (
    <div className="space-y-5 fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("profile")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-text-1">Achievements</h1>
          <p className="text-[11px] text-text-3">{unlockedCount}/{totalCount} unlocked · {totalXp.toLocaleString()} XP earned</p>
        </div>
      </div>

      {/* Level / XP card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl border border-brand/40 bg-raised p-5"
      >
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-brand/20 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <div className="relative">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl gradient-brand glow-brand">
              <span className="text-2xl font-black text-white">{level.level}</span>
            </div>
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-brand px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
              LVL
            </div>
          </div>
          <div className="flex-1">
            <p className="text-xs uppercase tracking-wide text-text-3">Player Level</p>
            <p className="text-lg font-bold text-text-1">{user?.name}</p>
            <div className="mt-2">
              <div className="flex items-center justify-between text-[11px] text-text-2">
                <span>{level.currentLevelXp} XP</span>
                <span>{level.nextLevelXp} XP needed</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-overlay">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${level.progressPercent}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="h-full rounded-full gradient-brand"
                />
              </div>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wide text-text-3">Total XP</p>
            <p className="font-mono text-xl font-bold text-gold">{totalXp.toLocaleString()}</p>
          </div>
        </div>
      </motion.div>

      {/* Stats summary */}
      <div className="grid grid-cols-4 gap-2">
        <StatBox label="Unlocked" value={`${unlockedCount}`} sub={`of ${totalCount}`} color="#10B981" icon={Trophy} />
        <StatBox label="In Progress" value={`${achievements.filter((a) => !a.unlockedAt && a.currentProgress > 0).length}`} sub="active" color="#F59E0B" icon={Target} />
        <StatBox label="Locked" value={`${achievements.filter((a) => !a.unlockedAt && a.currentProgress === 0).length}`} sub="hidden" color="#64748B" icon={Lock} />
        <StatBox label="Legendary" value={`${achievements.filter((a) => a.rarity === "legendary" && a.unlockedAt).length}`} sub={`of ${achievements.filter((a) => a.rarity === "legendary").length}`} color="#F59E0B" icon={Crown} />
      </div>

      {/* Filters */}
      <div className="space-y-2">
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {(["all", "tournament", "wallet", "social", "streak", "special"] as FilterCategory[]).map((cat) => {
            const meta = cat === "all" ? null : CATEGORY_META[cat];
            const count = cat === "all"
              ? { unlocked: unlockedCount, total: totalCount }
              : categoryCounts[cat] || { unlocked: 0, total: 0 };
            return (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                  filter === cat
                    ? "border-brand bg-brand/15 text-brand"
                    : "border-token bg-overlay text-text-2 hover:border-brand/40",
                )}
              >
                {meta && <meta.icon className="h-3 w-3" />}
                {cat === "all" ? "All" : meta?.label}
                <span className="rounded-md bg-base/50 px-1 py-0.5 text-[9px] font-bold text-text-3">
                  {count.unlocked}/{count.total}
                </span>
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 text-xs text-text-2 cursor-pointer">
          <input
            type="checkbox"
            checked={showUnlockedOnly}
            onChange={(e) => setShowUnlockedOnly(e.target.checked)}
            className="h-3.5 w-3.5 accent-brand"
          />
          Show unlocked only
        </label>
      </div>

      {/* Achievement grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {filtered.map((ach, i) => (
          <AchievementCard key={ach.id} achievement={ach} delay={i * 0.05} />
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-token bg-raised py-12 text-center">
          <Trophy className="mx-auto h-10 w-10 text-text-3" />
          <p className="mt-3 text-sm text-text-2">No achievements match this filter</p>
        </div>
      )}
    </div>
  );
}

function StatBox({
  label,
  value,
  sub,
  color,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub: string;
  color: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}) {
  return (
    <div className="rounded-xl border border-token bg-raised p-2.5 text-center">
      <Icon className="mx-auto h-3.5 w-3.5" style={{ color }} />
      <p className="mt-1 font-mono text-base font-bold text-text-1">{value}</p>
      <p className="text-[9px] uppercase tracking-wide text-text-3">{label}</p>
      <p className="text-[9px] text-text-3">{sub}</p>
    </div>
  );
}

function AchievementCard({ achievement, delay }: { achievement: Achievement; delay: number }) {
  const rarity = RARITY_META[achievement.rarity];
  const isUnlocked = !!achievement.unlockedAt;
  const isSecret = achievement.isSecret && !isUnlocked;
  const progressPercent = Math.min(100, (achievement.currentProgress / achievement.maxProgress) * 100);

  const displayTitle = isSecret ? "???" : achievement.title;
  const displayDescription = isSecret ? "Hidden achievement — keep playing to discover" : achievement.description;
  const displayIcon = isSecret ? "❓" : achievement.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className={cn(
        "relative overflow-hidden rounded-2xl border p-4 transition-all",
        isUnlocked ? "bg-raised" : "bg-overlay/30",
      )}
      style={{
        borderColor: isUnlocked ? rarity.border : "rgba(46,46,88,0.6)",
        boxShadow: isUnlocked ? rarity.glow : undefined,
      }}
    >
      {/* Rarity gradient for unlocked */}
      {isUnlocked && (
        <div
          className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-30 blur-2xl"
          style={{ backgroundColor: rarity.color }}
        />
      )}

      <div className="relative flex items-start gap-3">
        {/* Icon */}
        <div
          className={cn(
            "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl",
            isUnlocked ? "" : "grayscale opacity-50",
          )}
          style={{
            backgroundColor: isUnlocked ? rarity.bg : "rgba(46,46,88,0.4)",
            border: isUnlocked ? `1px solid ${rarity.border}` : "1px solid rgba(46,46,88,0.6)",
          }}
        >
          {isUnlocked ? displayIcon : <Lock className="h-5 w-5 text-text-3" />}
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className={cn("text-sm font-bold truncate", isUnlocked ? "text-text-1" : "text-text-2")}>
                {displayTitle}
              </p>
              <p className="mt-0.5 text-[11px] text-text-3 line-clamp-2">{displayDescription}</p>
            </div>
            <span
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
              style={{ color: rarity.color, backgroundColor: rarity.bg }}
            >
              {rarity.label}
            </span>
          </div>

          {/* Progress bar (only if not unlocked and not secret) */}
          {!isUnlocked && !isSecret && (
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[10px] text-text-3">
                <span>Progress</span>
                <span className="font-mono">
                  {achievement.currentProgress.toLocaleString()}/{achievement.maxProgress.toLocaleString()}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-overlay">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 0.6, delay: delay + 0.2 }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: achievement.color }}
                />
              </div>
            </div>
          )}

          {/* Unlock date + XP for unlocked */}
          {isUnlocked && (
            <div className="mt-2.5 flex items-center justify-between">
              <span className="text-[10px] text-text-3">
                Unlocked {relativeTime(achievement.unlockedAt!)}
              </span>
              <span className="flex items-center gap-1 rounded-md bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold">
                <Star className="h-2.5 w-2.5" />
                +{achievement.xpReward} XP
              </span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
