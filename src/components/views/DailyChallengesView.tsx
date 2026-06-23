"use client";

import { motion } from "framer-motion";
import {
  ChevronLeft,
  Clock,
  Gift,
  CheckCircle2,
  Lock,
  Star,
  Trophy,
  Zap,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrency } from "@/lib/utils";

export function DailyChallengesView() {
  const { navigate, dailyChallenges, claimChallengeReward, pushToast } = useAppStore();

  const completed = dailyChallenges.filter((c) => c.status === "completed").length;
  const claimed = dailyChallenges.filter((c) => c.status === "claimed").length;
  const totalBonusAvailable = dailyChallenges
    .filter((c) => c.status === "completed")
    .reduce((s, c) => s + c.rewardBonus, 0);
  const totalXp = dailyChallenges
    .filter((c) => c.status === "completed" || c.status === "claimed")
    .reduce((s, c) => s + c.rewardXp, 0);

  const handleClaim = (challengeId: string, title: string, reward: number) => {
    claimChallengeReward(challengeId);
    pushToast({
      title: "Reward Claimed! 🎁",
      description: `₹${reward} bonus credited for "${title}"`,
      variant: "success",
    });
  };

  return (
    <div className="space-y-4 fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("home")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-text-1">Daily Challenges</h1>
          <p className="text-[11px] text-text-3">{completed + claimed}/{dailyChallenges.length} completed · ₹{totalBonusAvailable} unclaimed</p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-2">
        <SummaryCard
          icon={Trophy}
          label="Completed"
          value={`${completed + claimed}/${dailyChallenges.length}`}
          color="#F59E0B"
        />
        <SummaryCard
          icon={Star}
          label="XP Earned"
          value={totalXp.toString()}
          color="#7C3AED"
        />
        <SummaryCard
          icon={Gift}
          label="Unclaimed"
          value={`₹${totalBonusAvailable}`}
          color="#10B981"
        />
      </div>

      {/* Timer */}
      <div className="flex items-center justify-center gap-2 rounded-xl border border-orange-500/30 bg-orange-500/5 p-2">
        <Clock className="h-3.5 w-3.5 text-orange-400" />
        <span className="text-xs font-medium text-orange-300">
          Challenges reset in 24 hours
        </span>
      </div>

      {/* Challenge cards */}
      <div className="space-y-3">
        {dailyChallenges.map((challenge, idx) => {
          const progressPercent = Math.min(100, (challenge.currentProgress / challenge.target) * 100);
          const isCompleted = challenge.status === "completed";
          const isClaimed = challenge.status === "claimed";
          const isInProgress = challenge.status === "in_progress" || challenge.status === "not_started";

          return (
            <motion.div
              key={challenge.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className={cn(
                "overflow-hidden rounded-2xl border bg-raised",
                isClaimed && "opacity-50",
                isCompleted && "border-green-500/40",
                !isCompleted && !isClaimed && "border-token",
              )}
            >
              {/* Challenge header */}
              <div className="flex items-start gap-3 p-3">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl"
                  style={{
                    backgroundColor: `${challenge.color}22`,
                    border: `1px solid ${challenge.color}44`,
                  }}
                >
                  {isClaimed ? "✓" : challenge.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-text-1">{challenge.title}</p>
                      <p className="text-[11px] text-text-3">{challenge.description}</p>
                    </div>
                    {isClaimed && (
                      <span className="flex items-center gap-1 rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-green-400">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Claimed
                      </span>
                    )}
                    {isCompleted && (
                      <span className="flex items-center gap-1 rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-green-400 animate-pulse">
                        <Gift className="h-2.5 w-2.5" />
                        Ready!
                      </span>
                    )}
                  </div>

                  {/* Rewards */}
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="flex items-center gap-0.5 rounded-md bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold text-brand">
                      <Star className="h-2.5 w-2.5" />
                      +{challenge.rewardXp} XP
                    </span>
                    <span className="flex items-center gap-0.5 rounded-md bg-gold/10 px-1.5 py-0.5 text-[10px] font-bold text-gold">
                      <Zap className="h-2.5 w-2.5" />
                      +₹{challenge.rewardBonus}
                    </span>
                  </div>
                </div>
              </div>

              {/* Progress bar */}
              {isInProgress && (
                <div className="px-3 pb-3">
                  <div className="flex items-center justify-between text-[10px] mb-1">
                    <span className="text-text-2">Progress</span>
                    <span className="font-mono font-bold text-text-1">
                      {challenge.currentProgress}/{challenge.target}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-overlay">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${progressPercent}%` }}
                      transition={{ duration: 0.6, delay: idx * 0.05 }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: challenge.color }}
                    />
                  </div>
                </div>
              )}

              {/* Claim button */}
              {isCompleted && (
                <div className="px-3 pb-3">
                  <button
                    onClick={() => handleClaim(challenge.id, challenge.title, challenge.rewardBonus)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg gradient-green py-2 text-xs font-bold text-white transition-transform active:scale-95"
                  >
                    <Gift className="h-3.5 w-3.5" />
                    Claim ₹{challenge.rewardBonus} + {challenge.rewardXp} XP
                  </button>
                </div>
              )}

              {/* Claimed footer */}
              {isClaimed && (
                <div className="px-3 pb-3">
                  <div className="flex items-center justify-center gap-1.5 rounded-lg bg-overlay py-2 text-xs font-medium text-green-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Reward claimed — +₹{challenge.rewardBonus} credited
                  </div>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function SummaryCard({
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
    <div className="rounded-xl border border-token bg-raised p-3 text-center">
      <Icon className="mx-auto h-3.5 w-3.5" style={{ color }} />
      <p className="mt-1 font-mono text-sm font-bold text-text-1">{value}</p>
      <p className="text-[9px] uppercase tracking-wide text-text-3">{label}</p>
    </div>
  );
}
