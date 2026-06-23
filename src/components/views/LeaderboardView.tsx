"use client";

import { useState } from "react";
import { Trophy, Crown, TrendingUp } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { Podium, RankItem } from "@/components/leaderboard/RankItem";
import { cn } from "@/lib/utils";

type Period = "global" | "monthly";

export function LeaderboardView() {
  const { leaderboard } = useAppStore();
  const [period, setPeriod] = useState<Period>("global");

  const myEntry = leaderboard.find((e) => e.isCurrentUser);
  const top3 = leaderboard.slice(0, 3);
  const rest = leaderboard.slice(3);

  return (
    <div className="space-y-5 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-text-1">Leaderboard</h1>
        <p className="mt-1 text-sm text-text-3">Top players across all tournaments</p>
      </div>

      {/* Period tabs */}
      <div className="flex gap-2">
        {(["global", "monthly"] as Period[]).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={cn(
              "rounded-lg px-4 py-2 text-sm font-semibold transition-colors",
              period === p
                ? "bg-brand text-white"
                : "border border-token bg-overlay text-text-2 hover:border-brand/40",
            )}
          >
            {p === "global" ? "All-Time" : "This Month"}
          </button>
        ))}
      </div>

      {/* My rank summary */}
      {myEntry && (
        <div className="rounded-2xl border border-brand/40 bg-brand/10 p-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-brand" />
            <span className="text-xs font-semibold uppercase tracking-wide text-brand">Your Rank</span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/20 font-bold text-brand">
                #{myEntry.rank}
              </div>
              <div>
                <p className="text-sm font-bold text-text-1">{myEntry.name}</p>
                <p className="text-[11px] text-text-3">{myEntry.wins}W · {myEntry.losses}L</p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-mono text-lg font-bold text-gold">
                {myEntry.score.toLocaleString("en-IN")}
              </p>
              <p className="text-[10px] uppercase tracking-wide text-text-3">points</p>
            </div>
          </div>
        </div>
      )}

      {/* Podium */}
      <div className="rounded-2xl border border-token bg-raised p-5">
        <Podium entries={top3} />
      </div>

      {/* Full list */}
      <div>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-text-1">
          <Trophy className="h-4 w-4 text-gold" />
          Full Rankings
        </h2>
        <div className="space-y-1">
          {rest.map((entry) => (
            <RankItem key={entry.userId} entry={entry} />
          ))}
        </div>
      </div>
    </div>
  );
}
