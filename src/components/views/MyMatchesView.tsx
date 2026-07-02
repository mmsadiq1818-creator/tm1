"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Trophy,
  Users,
  Crosshair,
  IndianRupee,
  Bomb,
  Calendar,
  Clock,
  Gamepad2,
  LogOut,
  CheckCircle2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn} from "@/lib/utils";
import type { GameMatch, GameMatchCard } from "@/lib/types";
import { RoomCredentials } from "@/components/game/RoomCredentials";
import { MatchLeaderboard } from "@/components/game/MatchLeaderboard";
import { SubmitKillsButton } from "@/components/game/SubmitKillsButton";
import { JoinedUsersList } from "@/components/game/JoinedUsersList";
import { getLiveMatchStatus } from "@/lib/gaming-adda-data";
import { useNow } from "@/lib/useNow";

type TabFilter = "all" | "ongoing" | "upcoming" | "completed";

export function MyMatchesView() {
  const { navigate, joinedMatchIds, leaveMatch, pushToast, editableMatchCards, user } = useAppStore();
  useNow(30000); // re-render every 30s so match status stays live
  const [tab, setTab] = useState<TabFilter>("all");

  // Find all joined matches across all game cards
  const joinedMatches = useMemo(() => {
    const result: { match: GameMatch; card: GameMatchCard }[] = [];
    editableMatchCards.forEach((card) => {
      card.matches.forEach((match) => {
        if (joinedMatchIds.includes(match.id)) {
          result.push({ match, card });
        }
      });
    });
    return result;
  }, [joinedMatchIds, editableMatchCards]);

  const filtered = joinedMatches.filter(({ match }) => {
    if (tab === "all") return true;
    return getLiveMatchStatus(match) === tab;
  });

  const handleLeave = (match: GameMatch, card: GameMatchCard) => {
    const result = leaveMatch(match.id);
    if (result.success) {
      pushToast({
        title: `Left ${match.title}`,
        description: `${card.gameName} · ${match.mode} · Entry fee ₹${match.entryFee} refunded to main wallet`,
        variant: "info",
      });
    } else {
      pushToast({
        title: "Could not leave",
        description: result.error || "Unknown error",
        variant: "destructive",
      });
    }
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
          <h1 className="text-xl font-bold text-text-1">My Matches</h1>
          <p className="text-[11px] text-text-3">
            {joinedMatches.length} match{joinedMatches.length !== 1 ? "es" : ""} joined
          </p>
        </div>
      </div>

      {/* Tab filter */}
      {joinedMatches.length > 0 && (
        <div className="flex gap-2">
          {(["all", "ongoing", "upcoming", "completed"] as TabFilter[]).map((t) => {
            const count =
              t === "all"
                ? joinedMatches.length
                : joinedMatches.filter(({ match }) => getLiveMatchStatus(match) === t).length;
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  "rounded-lg px-4 py-2 text-xs font-semibold capitalize transition-colors",
                  tab === t
                    ? "bg-brand text-white"
                    : "border border-token bg-overlay text-text-2 hover:border-brand/40",
                )}
              >
                {t}
                {count > 0 && (
                  <span className="ml-1.5 rounded-full bg-base/50 px-1.5 py-0.5 text-[9px] font-bold">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Empty state */}
      {joinedMatches.length === 0 ? (
        <div className="rounded-2xl border border-token bg-raised py-16 text-center">
          <Gamepad2 className="mx-auto h-12 w-12 text-text-3" />
          <p className="mt-4 text-sm font-medium text-text-2">No matches joined yet</p>
          <p className="mt-1 text-xs text-text-3">Browse tournaments and join to see them here</p>
          <button
            onClick={() => navigate("home")}
            className="mt-4 rounded-lg gradient-brand px-4 py-2 text-xs font-bold text-white"
          >
            Browse Matches
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-token bg-raised py-12 text-center">
          <Clock className="mx-auto h-8 w-8 text-text-3" />
          <p className="mt-2 text-xs text-text-2">No {tab} matches</p>
        </div>
      ) : (
        /* Match list */
        <div className="space-y-3">
          {filtered.map(({ match, card }, idx) => (
            <MyMatchCard
              key={match.id}
              match={match}
              card={card}
              delay={idx * 0.05}
              onLeave={() => handleLeave(match, card)}
              navigate={navigate}
              currentUserId={user?.id}
            />
          ))}
        </div>
      )}

      {/* Summary */}
      {joinedMatches.length > 0 && (
        <div className="rounded-2xl border border-token bg-raised p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-text-2 mb-3">Summary</h3>
          <div className="grid grid-cols-3 gap-3">
            <SummaryStat
              label="Total Joined"
              value={joinedMatches.length.toString()}
              color="#7C3AED"
              icon={CheckCircle2}
            />
            <SummaryStat
              label="Total Entry"
              value={`₹${joinedMatches.reduce((s, { match }) => s + match.entryFee, 0).toLocaleString("en-IN")}`}
              color="#F59E0B"
              icon={IndianRupee}
            />
            <SummaryStat
              label="Potential Prize"
              value={`₹${joinedMatches.reduce((s, { match }) => s + match.prizePool, 0).toLocaleString("en-IN")}`}
              color="#10B981"
              icon={Trophy}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryStat({
  label,
  value,
  color,
  icon: Icon,
}: {
  label: string;
  value: string;
  color: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}) {
  return (
    <div className="text-center">
      <Icon className="mx-auto h-3.5 w-3.5" style={{ color }} />
      <p className="mt-1 font-mono text-sm font-bold text-text-1">{value}</p>
      <p className="text-[9px] uppercase tracking-wide text-text-3">{label}</p>
    </div>
  );
}

// ============================================================
// MY MATCH CARD — shows a joined match with leave button
// ============================================================
function MyMatchCard({
  match,
  card,
  delay,
  onLeave,
  navigate,
  currentUserId,
}: {
  match: GameMatch;
  card: GameMatchCard;
  delay: number;
  onLeave: () => void;
  navigate: (view: any, params?: any) => void;
  currentUserId?: string;
}) {
  const fillPercent = (match.slotsFilled / match.slotsTotal) * 100;
  const schedule = new Date(match.startTime);
  const dateStr = schedule.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  const timeStr = schedule.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  const isOngoing = getLiveMatchStatus(match) === "ongoing";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="overflow-hidden rounded-2xl border bg-raised"
      style={{ borderLeftWidth: "3px", borderLeftColor: card.primaryColor }}
    >
      {/* Header with game + mode */}
      <div
        className="flex items-center gap-2 p-3"
        style={{ background: `linear-gradient(135deg, ${card.primaryColor}20 0%, transparent 100%)` }}
      >
        <span className="text-lg">{card.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="rounded-md bg-brand/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-brand shrink-0">
              #{match.matchNumber}
            </span>
            <p className="text-sm font-bold text-text-1 truncate">
              {card.gameName} · {match.mode}
            </p>
          </div>
          <p className="text-[11px] text-text-3">{match.title} · {match.map}</p>
        </div>
        {isOngoing ? (
          <span className="flex items-center gap-1 rounded-md bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-red-400">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75"></span>
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500"></span>
            </span>
            LIVE
          </span>
        ) : (
          <span className="rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-green-400">
            Upcoming
          </span>
        )}
      </div>

      {/* Details */}
      <div className="p-3 space-y-3">
        {/* 3-column grid */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-overlay/60 p-2">
            <div className="flex items-center gap-1">
              <Calendar className="h-2.5 w-2.5 text-red-400" />
              <span className="text-[8px] uppercase tracking-wide text-text-3">Date</span>
            </div>
            <p className="mt-0.5 text-[11px] font-semibold text-red-400">{dateStr}</p>
            <p className="text-[11px] font-semibold text-red-400">{timeStr}</p>
          </div>
          <div className="rounded-lg bg-overlay/60 p-2">
            <div className="flex items-center gap-1">
              <Trophy className="h-2.5 w-2.5 text-gold" />
              <span className="text-[8px] uppercase tracking-wide text-text-3">Prize</span>
            </div>
            <p className="mt-0.5 font-mono text-sm font-bold text-text-1">
              ₹{match.prizePool.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="rounded-lg bg-overlay/60 p-2">
            <div className="flex items-center gap-1">
              <Crosshair className="h-2.5 w-2.5 text-blue-400" />
              <span className="text-[8px] uppercase tracking-wide text-text-3">Per Kill</span>
            </div>
            <p className="mt-0.5 font-mono text-sm font-bold text-blue-400">
              {match.perKill > 0 ? `₹${match.perKill}` : "—"}
            </p>
          </div>
        </div>

        {/* Entry fee + slots */}
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="flex items-center justify-between text-[10px] mb-1">
              <span className="flex items-center gap-1 text-text-2">
                <Users className="h-2.5 w-2.5" />
                <span className="font-mono font-bold text-text-1">{match.slotsFilled}</span>
                <span className="text-text-3">/{match.slotsTotal}</span>
              </span>
              <span className="text-text-3">
                Entry: <span className="font-mono font-bold text-gold">₹{match.entryFee}</span>
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-overlay">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${fillPercent}%` }}
                transition={{ duration: 0.6, delay: delay + 0.1 }}
                className="h-full rounded-full"
                style={{ backgroundColor: card.primaryColor }}
              />
            </div>
          </div>
        </div>

        {/* Room credentials — shown for ongoing or 5min before start */}
        <RoomCredentials match={match} />

        {/* Joined users list */}
        {match.joinedUsers && match.joinedUsers.length > 0 && (
          <JoinedUsersList
            users={match.joinedUsers}
            maxSlots={match.slotsTotal}
            currentUserId={currentUserId}
            variant="full"
          />
        )}

        {/* Per-kill leaderboard — shown for ongoing/completed matches with perKill > 0 */}
        {match.leaderboard && match.leaderboard.length > 0 && (
          <MatchLeaderboard entries={match.leaderboard} />
        )}

        {/* View full results button */}
        {match.leaderboard && match.leaderboard.length > 0 && (
          <button
            onClick={() => navigate("match-results", { matchId: match.id })}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-gold/30 bg-gold/5 py-2 text-xs font-bold text-gold transition-colors hover:bg-gold/10"
          >
            <Trophy className="h-3 w-3" />
            View Full Results
          </button>
        )}

        {/* Submit Kills button — uses shared component (only renders for joined users on ongoing/completed matches with perKill > 0) */}
        <SubmitKillsButton match={match} card={card} variant="full" />

        {/* Leave button */}
        {!isOngoing && (
          <button
            onClick={onLeave}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/5 py-2 text-xs font-bold text-red-400 transition-colors hover:bg-red-500/10"
          >
            <LogOut className="h-3 w-3" />
            Leave Match (Refund ₹{match.entryFee})
          </button>
        )}
        {isOngoing && (
          <div className="flex items-center justify-center gap-1.5 rounded-lg bg-overlay py-2 text-xs font-medium text-text-3">
            <Clock className="h-3 w-3" />
            Match in progress — cannot leave
          </div>
        )}
      </div>
    </motion.div>
  );
}

