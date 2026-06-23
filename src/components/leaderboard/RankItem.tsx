"use client";

import { Crown, Medal } from "lucide-react";
import type { LeaderboardEntry } from "@/lib/types";
import { formatCurrency, initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

const RANK_STYLES: Record<number, { color: string; bg: string; ring: string; icon: React.ComponentType<{ className?: string }> | null }> = {
  1: { color: "#F59E0B", bg: "rgba(245,158,11,0.15)", ring: "ring-2 ring-yellow-500/40", icon: Crown },
  2: { color: "#94A3B8", bg: "rgba(148,163,184,0.15)", ring: "ring-2 ring-slate-400/40", icon: Medal },
  3: { color: "#CD7F32", bg: "rgba(205,127,50,0.15)", ring: "ring-2 ring-orange-600/40", icon: Medal },
};

export function RankItem({ entry }: { entry: LeaderboardEntry }) {
  const meta = RANK_STYLES[entry.rank] || null;
  const Icon = meta?.icon;
  const isPodium = entry.rank <= 3;

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border p-3 transition-colors",
        entry.isCurrentUser
          ? "border-brand/40 bg-brand/10"
          : "border-transparent hover:border-token hover:bg-overlay/50",
      )}
    >
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold",
          meta ? `ring-2 ${meta.ring}` : "bg-overlay text-text-3",
        )}
        style={meta ? { color: meta.color, backgroundColor: meta.bg } : undefined}
      >
        {Icon ? <Icon className="h-4 w-4" /> : `#${entry.rank}`}
      </div>

      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full gradient-brand text-[11px] font-bold text-white">
        {initials(entry.name)}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-text-1">{entry.name}</p>
          {entry.isCurrentUser && (
            <span className="rounded-md bg-brand/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-brand">
              You
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[11px] text-text-3">
          {entry.wins}W · {entry.losses}L · {formatCurrency(entry.totalPrizesWon)} won
        </p>
      </div>

      <div className="text-right">
        <p className="font-mono text-sm font-bold text-text-1">
          {entry.score.toLocaleString("en-IN")}
        </p>
        <p className="text-[10px] uppercase tracking-wide text-text-3">pts</p>
      </div>
    </div>
  );
}

export function Podium({ entries }: { entries: LeaderboardEntry[] }) {
  const top3 = entries.slice(0, 3);
  if (top3.length < 3) return null;
  // Visual order: 2nd, 1st, 3rd
  const order = [top3[1], top3[0], top3[2]];
  const heights = ["h-20", "h-28", "h-16"];
  const colors = ["#94A3B8", "#F59E0B", "#CD7F32"];

  return (
    <div className="flex items-end justify-center gap-3 sm:gap-6">
      {order.map((entry, i) => {
        const actualRank = entry.rank;
        return (
          <div key={entry.userId} className="flex flex-col items-center gap-2">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold gradient-brand sm:h-14 sm:w-14"
              style={{ boxShadow: `0 0 24px ${colors[i]}40` }}
            >
              {initials(entry.name)}
            </div>
            <p className="max-w-[80px] truncate text-center text-xs font-semibold text-text-1 sm:max-w-[120px] sm:text-sm">
              {entry.name}
            </p>
            <p className="font-mono text-[11px] text-gold sm:text-xs">
              {formatCurrency(entry.totalPrizesWon)}
            </p>
            <div
              className={`${heights[i]} flex w-16 items-start justify-center rounded-t-lg pt-2 sm:w-20`}
              style={{ backgroundColor: `${colors[i]}22`, border: `1px solid ${colors[i]}55`, borderBottom: "none" }}
            >
              <span className="text-2xl font-black" style={{ color: colors[i] }}>
                #{actualRank}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
