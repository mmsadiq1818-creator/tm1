"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Star, ChevronRight, Sparkles } from "lucide-react";
import { useAppStore } from "@/lib/store";
import type { Achievement } from "@/lib/types";
import { cn } from "@/lib/utils";

const RARITY_COLOR: Record<string, string> = {
  common: "#94A3B8",
  rare: "#3B82F6",
  epic: "#9B59B6",
  legendary: "#F59E0B",
};

export function AchievementToast() {
  const { unlockedAchievementToast, dismissAchievementToast, navigate } = useAppStore();

  const handleView = () => {
    navigate("achievements");
    dismissAchievementToast();
  };

  return (
    <AnimatePresence>
      {unlockedAchievementToast && (
        <motion.div
          initial={{ opacity: 0, y: -50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -50, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="fixed left-1/2 top-4 z-[70] w-full max-w-md -translate-x-1/2 px-4"
        >
          <motion.div
            className="relative overflow-hidden rounded-2xl border-2 p-4 shadow-2xl"
            style={{
              borderColor: RARITY_COLOR[unlockedAchievementToast.rarity] || "#7C3AED",
              background: "linear-gradient(135deg, rgba(26,26,53,0.95) 0%, rgba(36,36,72,0.95) 100%)",
              backdropFilter: "blur(12px)",
            }}
          >
            {/* Glow effect */}
            <div
              className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full opacity-40 blur-2xl"
              style={{ backgroundColor: RARITY_COLOR[unlockedAchievementToast.rarity] }}
            />
            <div
              className="pointer-events-none absolute -bottom-12 -left-12 h-32 w-32 rounded-full opacity-20 blur-2xl"
              style={{ backgroundColor: RARITY_COLOR[unlockedAchievementToast.rarity] }}
            />

            {/* Confetti sparkles */}
            <Sparkles className="absolute right-3 top-3 h-4 w-4 animate-pulse" style={{ color: RARITY_COLOR[unlockedAchievementToast.rarity] }} />

            <button
              onClick={dismissAchievementToast}
              className="absolute right-2 top-2 rounded-md p-1 text-text-3 hover:bg-overlay hover:text-text-1 z-10"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            <div className="relative flex items-center gap-3">
              {/* Achievement icon */}
              <motion.div
                initial={{ rotate: -180, scale: 0 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 15, delay: 0.1 }}
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl"
                style={{
                  backgroundColor: `${RARITY_COLOR[unlockedAchievementToast.rarity]}22`,
                  border: `2px solid ${RARITY_COLOR[unlockedAchievementToast.rarity]}`,
                }}
              >
                {unlockedAchievementToast.icon}
              </motion.div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="text-[10px] font-bold uppercase tracking-widest"
                    style={{ color: RARITY_COLOR[unlockedAchievementToast.rarity] }}
                  >
                    Achievement Unlocked
                  </span>
                  <span
                    className="rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                    style={{
                      color: RARITY_COLOR[unlockedAchievementToast.rarity],
                      backgroundColor: `${RARITY_COLOR[unlockedAchievementToast.rarity]}22`,
                    }}
                  >
                    {unlockedAchievementToast.rarity}
                  </span>
                </div>
                <p className="mt-0.5 text-sm font-bold text-text-1 truncate">
                  {unlockedAchievementToast.title}
                </p>
                <p className="text-[11px] text-text-3 line-clamp-1">
                  {unlockedAchievementToast.description}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="flex items-center gap-1 rounded-md bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold">
                    <Star className="h-2.5 w-2.5" />
                    +{unlockedAchievementToast.xpReward} XP
                  </span>
                  <button
                    onClick={handleView}
                    className="flex items-center gap-0.5 text-[10px] font-semibold text-brand hover:underline"
                  >
                    View
                    <ChevronRight className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
