"use client";

import { Trophy, ChevronLeft } from "lucide-react";
import { useAppStore } from "@/lib/store";

export function MatchResultsView() {
  const { navigate, navParams } = useAppStore();
  const matchId = navParams?.matchId;

  return (
    <div className="fade-in mx-auto max-w-md space-y-5 py-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-overlay">
        <Trophy className="h-7 w-7 text-gold" />
      </div>
      <div>
        <h1 className="text-lg font-bold text-text-1">Match Results</h1>
        <p className="mt-2 text-sm text-text-3">
          Kill rewards for this match are recorded by the admin. Check your{" "}
          <button
            onClick={() => navigate("wallet")}
            className="font-semibold text-brand hover:underline"
          >
            wallet transactions
          </button>{" "}
          for any credited rewards.
        </p>
      </div>
      <button
        onClick={() => navigate("my-matches")}
        className="inline-flex items-center gap-2 rounded-xl border border-token bg-overlay px-4 py-2 text-sm font-semibold text-text-2 hover:text-text-1"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to My Matches
      </button>
    </div>
  );
}
