"use client";

import { Trophy, Crown, Medal } from "lucide-react";
import type { PrizeTier } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";

const RANK_META: Record<number, { color: string; bg: string; icon: React.ComponentType<{ className?: string }> | null }> = {
  1: { color: "#F59E0B", bg: "rgba(245,158,11,0.12)", icon: Crown },
  2: { color: "#94A3B8", bg: "rgba(148,163,184,0.12)", icon: Medal },
  3: { color: "#CD7F32", bg: "rgba(205,127,50,0.12)", icon: Medal },
};

export function PrizeTable({ tiers }: { tiers: PrizeTier[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-token bg-raised">
      <div className="border-b border-token bg-overlay/50 px-4 py-2.5">
        <p className="flex items-center gap-2 text-sm font-semibold text-text-1">
          <Trophy className="h-4 w-4 text-gold" />
          Prize Distribution
        </p>
      </div>
      <div className="divide-y divide-[#2E2E58]">
        {tiers.map((tier) => {
          const meta = RANK_META[tier.rank] || {
            color: "#94A3B8",
            bg: "rgba(148,163,184,0.08)",
            icon: null,
          };
          const Icon = meta.icon;
          return (
            <div
              key={tier.rank}
              className="flex items-center justify-between px-4 py-3 transition-colors hover:bg-overlay/30"
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold"
                  style={{ color: meta.color, backgroundColor: meta.bg }}
                >
                  {Icon ? <Icon className="h-4 w-4" /> : `#${tier.rank}`}
                </div>
                <div>
                  <p className="text-sm font-semibold text-text-1">
                    {tier.rank === 1 ? "Winner" : `Rank ${tier.rank}`}
                  </p>
                  <p className="text-[11px] text-text-3">
                    {tier.percentage}% of prize pool
                  </p>
                </div>
              </div>
              <p className="font-mono text-sm font-bold text-gold">
                {formatCurrency(tier.amount)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
