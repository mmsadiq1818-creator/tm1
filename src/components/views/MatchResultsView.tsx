"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Trophy,
  Crown,
  Medal,
  Crosshair,
  Users,
  Calendar,
  Clock,
  Gamepad2,
  Share2,
  Bomb,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { GAMING_ADDA_CARDS, findMatchById } from "@/lib/gaming-adda-data";
import { cn, formatCurrency, initials, relativeTime } from "@/lib/utils";
import type { MatchLeaderboardEntry, GameMatch, GameMatchCard } from "@/lib/types";

export function MatchResultsView() {
  const { navigate, navParams, pushToast, joinedMatchIds, editableMatchCards } = useAppStore();
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(navParams.matchId || null);

  // Find the selected match
  const selectedMatch = useMemo(() => {
    if (!selectedMatchId) return null;
    return findMatchById(selectedMatchId, editableMatchCards);
  }, [selectedMatchId, editableMatchCards]);

  // Find all completed/ongoing matches across all cards
  const completedMatches = useMemo(() => {
    const result: { match: GameMatch; card: GameMatchCard }[] = [];
    editableMatchCards.forEach((card) => {
      card.matches.forEach((match) => {
        if (match.status === "ongoing" || match.status === "completed") {
          result.push({ match, card });
        }
      });
    });
    return result;
  }, [editableMatchCards]);

  // If a specific match is selected, show its results
  if (selectedMatch && selectedMatch.match) {
    return (
      <MatchResultsDetail
        match={selectedMatch.match}
        card={selectedMatch.card}
        onBack={() => setSelectedMatchId(null)}
        navigate={navigate}
        pushToast={pushToast}
        joinedMatchIds={joinedMatchIds}
      />
    );
  }

  // Otherwise show the list of completed/ongoing matches
  return (
    <div className="space-y-4 fade-in">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("home")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-text-1">Match Results</h1>
          <p className="text-[11px] text-text-3">{completedMatches.length} completed matches</p>
        </div>
      </div>

      {completedMatches.length === 0 ? (
        <div className="rounded-2xl border border-token bg-raised py-16 text-center">
          <Trophy className="mx-auto h-12 w-12 text-text-3" />
          <p className="mt-4 text-sm font-medium text-text-2">No completed matches yet</p>
          <p className="mt-1 text-xs text-text-3">Results will appear here once matches finish</p>
        </div>
      ) : (
        <div className="space-y-3">
          {completedMatches.map(({ match, card }, idx) => (
            <motion.button
              key={match.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              onClick={() => setSelectedMatchId(match.id)}
              className="w-full overflow-hidden rounded-2xl border bg-raised text-left transition-colors hover:border-brand/40"
              style={{ borderLeftWidth: "3px", borderLeftColor: card.primaryColor }}
            >
              <div className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-base">{card.icon}</span>
                  <p className="text-sm font-bold text-text-1 flex-1 truncate">
                    {card.gameName} · {match.title}
                  </p>
                  {match.status === "ongoing" ? (
                    <span className="flex items-center gap-1 rounded-md bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-red-400">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75"></span>
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500"></span>
                      </span>
                      LIVE
                    </span>
                  ) : (
                    <span className="rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-green-400">
                      COMPLETED
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-[11px] text-text-3">
                  <span className="flex items-center gap-1">
                    <Gamepad2 className="h-3 w-3" />
                    {match.mode} · {match.map}
                  </span>
                  <span className="flex items-center gap-1">
                    <Trophy className="h-3 w-3 text-gold" />
                    ₹{match.prizePool.toLocaleString("en-IN")}
                  </span>
                  {match.leaderboard && match.leaderboard.length > 0 && (
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {match.leaderboard.length} players
                    </span>
                  )}
                  <span className="ml-auto text-brand font-semibold">View Results →</span>
                </div>
              </div>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// MATCH RESULTS DETAIL — podium + full standings
// ============================================================
function MatchResultsDetail({
  match,
  card,
  onBack,
  navigate,
  pushToast,
  joinedMatchIds,
}: {
  match: GameMatch;
  card: GameMatchCard;
  onBack: () => void;
  navigate: (view: any) => void;
  pushToast: (toast: any) => void;
  joinedMatchIds: string[];
}) {
  const entries = match.leaderboard || [];
  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);
  const isJoined = joinedMatchIds.includes(match.id);
  const myEntry = entries.find((e) => e.isCurrentUser);

  const handleShare = () => {
    const text = `Check out results for ${card.gameName} ${match.title} — ${match.mode} on TournamentHub Pro!`;
    if (navigator.share) {
      navigator.share({ title: "Match Results", text });
    } else {
      navigator.clipboard?.writeText(text);
      pushToast({ title: "Results link copied", variant: "success" });
    }
  };

  return (
    <div className="space-y-4 fade-in pb-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-text-1 truncate">{card.gameName} {match.title}</h1>
          <p className="text-[11px] text-text-3">{match.mode} · {match.map}</p>
        </div>
        <button
          onClick={handleShare}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <Share2 className="h-4 w-4" />
        </button>
      </div>

      {/* Match info bar */}
      <div
        className="rounded-2xl border p-4"
        style={{
          background: `linear-gradient(135deg, ${card.primaryColor}20 0%, transparent 100%)`,
          borderColor: `${card.primaryColor}40`,
        }}
      >
        <div className="grid grid-cols-4 gap-3">
          <InfoCell icon={Trophy} label="Prize Pool" value={formatCurrency(match.prizePool)} color="#F59E0B" />
          <InfoCell icon={Crosshair} label="Per Kill" value={match.perKill > 0 ? `₹${match.perKill}` : "—"} color="#3B82F6" />
          <InfoCell icon={Users} label="Players" value={`${match.slotsFilled}/${match.slotsTotal}`} color="#10B981" />
          <InfoCell
            icon={match.status === "ongoing" ? Clock : Calendar}
            label={match.status === "ongoing" ? "Live Since" : "Completed"}
            value={relativeTime(match.startTime)}
            color="#EF4444"
          />
        </div>
      </div>

      {/* My result banner */}
      {myEntry && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className={cn(
            "overflow-hidden rounded-2xl border-2 p-4",
            myEntry.rank === 1 ? "border-gold/40 bg-gold/10" :
            myEntry.rank <= 3 ? "border-brand/40 bg-brand/10" :
            "border-token bg-raised"
          )}
        >
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-12 w-12 items-center justify-center rounded-xl text-xl font-black",
                myEntry.rank === 1 ? "gradient-gold text-white" :
                "gradient-brand text-white"
              )}
            >
              #{myEntry.rank}
            </div>
            <div className="flex-1">
              <p className="text-xs uppercase tracking-wide text-text-3">Your Result</p>
              <p className="text-lg font-bold text-text-1">
                {myEntry.rank === 1 ? "🏆 Champion!" : myEntry.rank <= 3 ? "🎉 Podium Finish!" : "Good Game!"}
              </p>
              <p className="text-xs text-text-3">
                {myEntry.kills} kills · Won {formatCurrency(myEntry.prizeWon)}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-2xl font-bold text-gold">+{formatCurrency(myEntry.prizeWon)}</p>
              <p className="text-[10px] uppercase text-text-3">credited</p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Podium */}
      {top3.length >= 3 && (
        <div className="rounded-2xl border border-token bg-raised p-5">
          <h3 className="mb-4 text-center text-sm font-bold uppercase tracking-wide text-text-2">🏆 Top 3</h3>
          <div className="flex items-end justify-center gap-3 sm:gap-6">
            {/* 2nd place */}
            <PodiumSlot entry={top3[1]} place={2} color="#94A3B8" height="h-16" />
            {/* 1st place */}
            <PodiumSlot entry={top3[0]} place={1} color="#F59E0B" height="h-24" />
            {/* 3rd place */}
            <PodiumSlot entry={top3[2]} place={3} color="#CD7F32" height="h-12" />
          </div>
        </div>
      )}

      {/* Full standings */}
      <div>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-text-1">
          <Crosshair className="h-4 w-4 text-blue-400" />
          Final Standings
        </h3>
        <div className="overflow-hidden rounded-2xl border border-token bg-raised">
          <div className="divide-y divide-[#2E2E58]">
            {entries.map((entry, i) => {
              const isTop3 = entry.rank <= 3;
              const RankIcon = entry.rank === 1 ? Crown : Medal;
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className={cn(
                    "flex items-center gap-3 p-3 transition-colors hover:bg-overlay/30",
                    entry.isCurrentUser && "bg-brand/10",
                  )}
                >
                  {/* Rank */}
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                      entry.rank === 1 && "bg-yellow-500/15 text-yellow-400",
                      entry.rank === 2 && "bg-slate-400/15 text-slate-300",
                      entry.rank === 3 && "bg-orange-600/15 text-orange-400",
                      entry.rank > 3 && "bg-overlay text-text-3",
                    )}
                  >
                    {isTop3 ? <RankIcon className="h-4 w-4" /> : `#${entry.rank}`}
                  </div>

                  {/* Avatar */}
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                      entry.isCurrentUser ? "gradient-brand text-white" : "bg-overlay text-text-2",
                    )}
                  >
                    {initials(entry.playerName)}
                  </div>

                  {/* Name */}
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-semibold text-text-1">
                      {entry.playerName}
                      {entry.isCurrentUser && (
                        <span className="ml-1.5 text-[9px] font-bold uppercase text-brand">(You)</span>
                      )}
                    </p>
                  </div>

                  {/* Kills */}
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-blue-400">{entry.kills}</p>
                    <p className="text-[8px] uppercase text-text-3">kills</p>
                  </div>

                  {/* Prize */}
                  <div className="text-right" style={{ minWidth: 70 }}>
                    <p className="font-mono text-sm font-bold text-gold">+{formatCurrency(entry.prizeWon)}</p>
                    <p className="text-[8px] uppercase text-text-3">won</p>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="border-t border-token bg-overlay/30 px-3 py-2">
            <div className="flex items-center justify-between text-[10px] text-text-3">
              <span className="flex items-center gap-1">
                <Trophy className="h-2.5 w-2.5 text-gold" />
                Total prize distributed
              </span>
              <span className="font-mono font-bold text-gold">
                {formatCurrency(entries.reduce((s, e) => s + e.prizeWon, 0))}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        {isJoined && (
          <button
            onClick={() => navigate("my-matches")}
            className="flex-1 rounded-xl border border-token bg-overlay py-3 text-sm font-semibold text-text-2"
          >
            View in My Matches
          </button>
        )}
        <button
          onClick={() => navigate("home")}
          className="flex-1 rounded-xl gradient-brand py-3 text-sm font-bold text-white"
        >
          Back to Home
        </button>
      </div>
    </div>
  );
}

function PodiumSlot({
  entry,
  place,
  color,
  height,
}: {
  entry: MatchLeaderboardEntry;
  place: number;
  color: string;
  height: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: place * 0.15, type: "spring", stiffness: 300, damping: 20 }}
      className="flex flex-col items-center gap-2"
    >
      <div
        className="flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold text-white sm:h-14 sm:w-14"
        style={{ boxShadow: `0 0 20px ${color}40`, background: `linear-gradient(135deg, ${color}, ${color}aa)` }}
      >
        {initials(entry.playerName)}
      </div>
      <p className="max-w-[80px] truncate text-center text-xs font-semibold text-text-1 sm:max-w-[120px]">
        {entry.playerName}
      </p>
      <p className="font-mono text-[11px] text-blue-400">{entry.kills} kills</p>
      <p className="font-mono text-[11px] font-bold text-gold">+{formatCurrency(entry.prizeWon)}</p>
      <div
        className={`${height} flex w-14 items-start justify-center rounded-t-lg pt-1.5 sm:w-20`}
        style={{ backgroundColor: `${color}22`, border: `1px solid ${color}55`, borderBottom: "none" }}
      >
        <span className="text-2xl font-black" style={{ color }}>
          #{place}
        </span>
      </div>
    </motion.div>
  );
}

function InfoCell({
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
    <div className="text-center">
      <Icon className="mx-auto h-3.5 w-3.5" style={{ color }} />
      <p className="mt-1 font-mono text-sm font-bold text-text-1 truncate">{value}</p>
      <p className="text-[9px] uppercase tracking-wide text-text-3">{label}</p>
    </div>
  );
}
