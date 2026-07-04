"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Trophy,
  Users,
  Crosshair,
  Calendar,
  Clock,
  Bomb,
  IndianRupee,
  Gamepad2,
  Crown,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { GameMatch, GameMatchCard, KillSubmission } from "@/lib/types";
import { JoinedUsersList } from "@/components/game/JoinedUsersList";
import { getLiveMatchStatus } from "@/lib/gaming-adda-data";
import { useNow } from "@/lib/useNow";

// ============================================================
// GAME MATCHES VIEW — shows all matches for a specific game + mode
// e.g. Free Fire MAX → Solo → all Solo matches
// ============================================================

type TabFilter = "all" | "ongoing" | "upcoming" | "completed";

export function GameMatchesView() {
  const { navigate, navParams, editableMatchCards, joinMatch, pushToast, wallet, joinedMatchIds, user, killSubmissions } = useAppStore();
  useNow(30000); // re-render every 30s so match status stays live
  const gameSlug = navParams?.gameSlug;
  const mode = navParams?.mode;
  const [tab, setTab] = useState<TabFilter>("all");

  const card: GameMatchCard | undefined = useMemo(
    () => editableMatchCards.find((c) => c.gameSlug === gameSlug),
    [editableMatchCards, gameSlug],
  );

  const matches = useMemo(() => {
    if (!card || !mode) return [];
    return card.matches.filter((m) => m.mode === mode);
  }, [card, mode]);

  // LIVE matches are only visible to users who have joined them.
  // Upcoming + completed matches are visible to everyone.
  const visibleMatches = useMemo(() => {
    return matches.filter((m) => {
      const liveStatus = getLiveMatchStatus(m);
      if (liveStatus === "ongoing" && !joinedMatchIds.includes(m.id)) {
        return false; // hide LIVE match from non-joined users
      }
      return true;
    });
  }, [matches, joinedMatchIds]);

  const filtered = useMemo(() => {
    if (tab === "all") return visibleMatches;
    return visibleMatches.filter((m) => getLiveMatchStatus(m) === tab);
  }, [visibleMatches, tab]);

  const handleJoin = (match: GameMatch) => {
    // Read wallet FRESH from the store to avoid stale closure issues
    const currentWallet = useAppStore.getState().wallet;
    const totalBalance = currentWallet.mainBalance + currentWallet.bonusBalance;
    if (totalBalance < match.entryFee) {
      pushToast({
        title: "Insufficient balance",
        description: `Need ₹${match.entryFee} to join ${card?.gameName} ${match.title}. Your balance: ₹${totalBalance}. Add money to your wallet.`,
        variant: "destructive",
      });
      return;
    }
    const result = joinMatch(match.id);
    if (result.success) {
      pushToast({
        title: `Joined ${match.title} ✓`,
        description: `${card?.gameName} · ${match.mode} · Entry fee ₹${match.entryFee} deducted`,
        variant: "success",
      });
    } else {
      pushToast({
        title: "Could not join",
        description: result.error || "Unknown error",
        variant: "destructive",
      });
    }
  };

  if (!card || !mode) {
    return (
      <div className="space-y-4 fade-in">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("games")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-text-1">Mode not found</h1>
            <p className="text-[11px] text-text-3">The mode you selected doesn't exist</p>
          </div>
        </div>
        <button
          onClick={() => navigate("games")}
          className="rounded-xl gradient-brand px-4 py-2 text-sm font-bold text-white"
        >
          ← Back to Games
        </button>
      </div>
    );
  }

  // Stats for the mode (use live status + only visible matches)
  const totalPrize = visibleMatches.reduce((s, m) => s + m.prizePool, 0);
  const totalSlots = visibleMatches.reduce((s, m) => s + m.slotsTotal, 0);
  const filledSlots = visibleMatches.reduce((s, m) => s + m.slotsFilled, 0);
  const liveCount = visibleMatches.filter((m) => getLiveMatchStatus(m) === "ongoing").length;
  const perKillRate = visibleMatches.find((m) => m.perKill > 0)?.perKill || 0;

  return (
    <div className="space-y-4 fade-in pb-4">
      {/* Breadcrumb header */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => navigate("games")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2 hover:text-text-1"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-1.5 text-xs text-text-3">
          <button onClick={() => navigate("games")} className="hover:text-text-1">
            Games
          </button>
          <span>/</span>
          <button
            onClick={() => navigate("game-modes", { gameSlug: card.gameSlug })}
            className="flex items-center gap-1 hover:text-text-1"
          >
            <span>{card.icon}</span>
            <span>{card.gameName}</span>
          </button>
          <span>/</span>
          <span className="font-semibold text-text-1">{mode}</span>
        </div>
      </div>

      {/* Mode summary banner */}
      <div
        className="overflow-hidden rounded-2xl border-2 p-4"
        style={{
          borderColor: `${card.primaryColor}40`,
          background: `linear-gradient(135deg, ${card.primaryColor}15 0%, transparent 100%)`,
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl"
            style={{
              backgroundColor: `${card.primaryColor}22`,
              border: `1px solid ${card.primaryColor}44`,
            }}
          >
            {card.icon}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold text-text-1">
              {card.gameName} · {mode}
            </h1>
            <p className="text-[11px] text-text-3">
              {visibleMatches.length} matches available · {liveCount} live now
            </p>
          </div>
        </div>

        {/* Stats row */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg bg-overlay/60 p-2">
            <div className="flex items-center gap-1">
              <Trophy className="h-2.5 w-2.5 text-gold" />
              <span className="text-[9px] uppercase tracking-wide text-text-3">Prize</span>
            </div>
            <p className="mt-0.5 font-mono text-sm font-bold text-gold">
              ₹{totalPrize.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="rounded-lg bg-overlay/60 p-2">
            <div className="flex items-center gap-1">
              <Crosshair className="h-2.5 w-2.5 text-blue-400" />
              <span className="text-[9px] uppercase tracking-wide text-text-3">Per Kill</span>
            </div>
            <p className="mt-0.5 font-mono text-sm font-bold text-blue-400">
              {perKillRate > 0 ? `₹${perKillRate}` : "—"}
            </p>
          </div>
          <div className="rounded-lg bg-overlay/60 p-2">
            <div className="flex items-center gap-1">
              <Users className="h-2.5 w-2.5 text-text-2" />
              <span className="text-[9px] uppercase tracking-wide text-text-3">Slots</span>
            </div>
            <p className="mt-0.5 font-mono text-sm font-bold text-text-1">
              {filledSlots}/{totalSlots}
            </p>
          </div>
          <div className="rounded-lg bg-overlay/60 p-2">
            <div className="flex items-center gap-1">
              <Bomb className="h-2.5 w-2.5 text-text-2" />
              <span className="text-[9px] uppercase tracking-wide text-text-3">Matches</span>
            </div>
            <p className="mt-0.5 font-mono text-sm font-bold text-text-1">{visibleMatches.length}</p>
          </div>
        </div>
      </div>

      {/* Tab filter */}
      <div className="flex gap-2">
        {([
          { key: "all" as const, label: `All (${visibleMatches.length})` },
          { key: "ongoing" as const, label: `Live (${visibleMatches.filter((m) => getLiveMatchStatus(m) === "ongoing").length})` },
          { key: "upcoming" as const, label: `Upcoming (${visibleMatches.filter((m) => getLiveMatchStatus(m) === "upcoming").length})` },
          { key: "completed" as const, label: `Results (${visibleMatches.filter((m) => getLiveMatchStatus(m) === "completed").length})` },
        ]).map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
              tab === t.key
                ? "border-brand bg-brand/15 text-brand"
                : "border-token bg-overlay text-text-2 hover:text-text-1",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Match list */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-token bg-raised py-16">
          <Gamepad2 className="h-10 w-10 text-text-3" />
          <p className="mt-3 text-sm font-medium text-text-2">No {tab === "completed" ? "results" : tab} matches</p>
          <p className="mt-1 text-xs text-text-3">Try a different filter or check back later</p>
        </div>
      ) : tab === "completed" ? (
        /* Results view — shows kills + prize distribution per user */
        <div className="space-y-4">
          {filtered.map((match, idx) => (
            <ResultsCard
              key={match.id}
              match={match}
              card={card}
              delay={idx * 0.05}
              killSubmissions={killSubmissions.filter((s) => s.matchId === match.id)}
              currentUserId={user?.id}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((match, idx) => (
            <div
              key={match.id}
              onClick={() => navigate("match-detail", { matchId: match.id })}
              className="cursor-pointer"
            >
              <MatchRow
                match={match}
                card={card}
                delay={idx * 0.05}
                isJoined={joinedMatchIds.includes(match.id)}
                currentUserId={user?.id}
                onJoin={() => handleJoin(match)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// MATCH ROW — individual match card with join button + submit kills
// ============================================================
function MatchRow({
  match,
  card,
  delay,
  isJoined,
  currentUserId,
  onJoin,
}: {
  match: GameMatch;
  card: GameMatchCard;
  delay: number;
  isJoined: boolean;
  currentUserId?: string;
  onJoin: () => void;
}) {
  const fillPercent = (match.slotsFilled / match.slotsTotal) * 100;
  const schedule = new Date(match.startTime);
  const dateStr = schedule.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  const timeStr = schedule.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  const isOngoing = getLiveMatchStatus(match) === "ongoing";

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
      className="overflow-hidden rounded-2xl border bg-raised"
      style={{ borderLeftWidth: "3px", borderLeftColor: card.primaryColor }}
    >
      {/* Banner image for Solo mode matches */}
      {match.mode === "Solo" && (
        <div className="relative">
          <img
            src="/solo-match-banner.png"
            alt="Solo Tournament"
            className="h-36 w-full object-cover"
          />
          {/* Overlay match number + status on top of the banner */}
          <div className="absolute inset-0 flex items-start justify-between p-2">
            <span className="rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-sm">
              #{match.matchNumber}
            </span>
            {isOngoing ? (
              <span className="flex items-center gap-1 rounded-md bg-red-500/80 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white backdrop-blur-sm">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                </span>
                LIVE
              </span>
            ) : (
              <span className="rounded-md bg-green-500/80 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white backdrop-blur-sm">
                Upcoming
              </span>
            )}
          </div>
        </div>
      )}

      {/* Header — hidden for Solo (info is on the banner) */}
      {match.mode !== "Solo" && (
        <div
          className="flex items-center gap-2 p-3"
          style={{ background: `linear-gradient(135deg, ${card.primaryColor}15 0%, transparent 100%)` }}
        >
          <Bomb className="h-3.5 w-3.5 text-text-3 shrink-0" />
          <span className="rounded-md bg-brand/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand shrink-0">
            #{match.matchNumber}
          </span>
          <p className="text-sm font-bold text-text-1 flex-1 truncate">
            {card.gameName.split(" ")[0]} – {match.title}
          </p>
          <span className="rounded-md bg-overlay px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-text-2">
            {match.map}
          </span>
          {isOngoing ? (
            <span className="flex items-center gap-1 rounded-md bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-red-400">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
              </span>
              LIVE
            </span>
          ) : (
            <span className="rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-green-400">
              Upcoming
            </span>
          )}
        </div>
      )}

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

        {/* Slots progress + Join button */}
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="flex items-center justify-between text-[10px] mb-1">
              <span className="flex items-center gap-1 text-text-2">
                <Users className="h-2.5 w-2.5" />
                <span className="font-mono font-bold text-text-1">{match.slotsFilled}</span>
                <span className="text-text-3">/{match.slotsTotal}</span>
              </span>
              <span className="text-text-3">
                {match.slotsTotal - match.slotsFilled} slots left
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-overlay">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${fillPercent}%` }}
                transition={{ duration: 0.6 }}
                className="h-full rounded-full"
                style={{
                  backgroundColor: fillPercent >= 80 ? "#EF4444" : fillPercent >= 50 ? "#F59E0B" : card.primaryColor,
                }}
              />
            </div>
          </div>

          <button
            onClick={(e) => { e.stopPropagation(); onJoin(); }}
            disabled={isJoined || match.slotsFilled >= match.slotsTotal}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all active:scale-95",
              isJoined
                ? "bg-green-500/15 text-green-400"
                : match.slotsFilled >= match.slotsTotal
                  ? "bg-overlay text-text-3 cursor-not-allowed"
                  : "gradient-brand text-white",
            )}
          >
            {isJoined ? (
              <>✓ Joined</>
            ) : match.slotsFilled >= match.slotsTotal ? (
              "Full"
            ) : (
              <>
                <IndianRupee className="h-3 w-3" />
                {match.entryFee} JOIN
              </>
            )}
          </button>
        </div>

        {/* Joined users list */}
        {match.joinedUsers && match.joinedUsers.length > 0 && (
          <JoinedUsersList
            users={match.joinedUsers}
            maxSlots={match.slotsTotal}
            currentUserId={currentUserId}
            variant="compact"
          />
        )}
      </div>
    </motion.div>
  );
}

// ============================================================
// RESULTS CARD — shows completed match with kills + prize distribution
// ============================================================
function ResultsCard({
  match,
  card,
  delay,
  killSubmissions,
  currentUserId,
}: {
  match: GameMatch;
  card: GameMatchCard;
  delay: number;
  killSubmissions: KillSubmission[];
  currentUserId?: string;
}) {
  const schedule = new Date(match.startTime);
  const dateStr = schedule.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = schedule.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

  // Sort submissions by kills descending (top killers first)
  const sortedSubs = [...killSubmissions]
    .filter((s) => s.status === "approved")
    .sort((a, b) => b.kills - a.kills);

  const totalKills = sortedSubs.reduce((s, x) => s + x.kills, 0);
  const totalPrize = sortedSubs.reduce((s, x) => s + x.rewardAmount, 0);
  const joinedCount = match.joinedUsers?.length || 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="overflow-hidden rounded-2xl border bg-raised"
      style={{ borderLeftWidth: "3px", borderLeftColor: card.primaryColor }}
    >
      {/* Banner image for Solo mode */}
      {match.mode === "Solo" && (
        <div className="relative">
          <img
            src="/solo-match-banner.png"
            alt="Solo Tournament"
            className="h-36 w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between">
            <span className="rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-sm">
              #{match.matchNumber}
            </span>
            <span className="rounded-md bg-slate-500/80 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white backdrop-blur-sm">
              Completed
            </span>
          </div>
        </div>
      )}

      {/* Header for non-Solo modes */}
      {match.mode !== "Solo" && (
        <div
          className="flex items-center gap-2 p-3"
          style={{ background: `linear-gradient(135deg, ${card.primaryColor}15 0%, transparent 100%)` }}
        >
          <span className="rounded-md bg-brand/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand shrink-0">
            #{match.matchNumber}
          </span>
          <p className="text-sm font-bold text-text-1 flex-1 truncate">{match.title}</p>
          <span className="rounded-md bg-slate-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-400">
            Completed
          </span>
        </div>
      )}

      {/* Match summary bar */}
      <div className="flex items-center gap-3 border-b border-token bg-overlay/30 px-3 py-2 text-[10px]">
        <span className="text-text-3">{dateStr} · {timeStr}</span>
        <span className="text-text-3">·</span>
        <span className="flex items-center gap-0.5 text-text-2">
          <Users className="h-2.5 w-2.5" /> {joinedCount}/{match.slotsTotal} played
        </span>
        <span className="text-text-3">·</span>
        <span className="flex items-center gap-0.5 text-gold">
          <Trophy className="h-2.5 w-2.5" /> ₹{match.prizePool.toLocaleString("en-IN")} pool
        </span>
        {match.perKill > 0 && (
          <>
            <span className="text-text-3">·</span>
            <span className="flex items-center gap-0.5 text-blue-400">
              <Crosshair className="h-2.5 w-2.5" /> ₹{match.perKill}/kill
            </span>
          </>
        )}
      </div>

      {/* Results header */}
      <div className="px-3 pt-3">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-1">
          <Trophy className="h-4 w-4 text-gold" />
          Match Results — Kill Distribution
        </h3>
        <p className="mt-0.5 text-[10px] text-text-3">
          {sortedSubs.length} players rewarded · {totalKills} total kills · ₹{totalPrize.toLocaleString("en-IN")} distributed
        </p>
      </div>

      {/* Results table */}
      {sortedSubs.length > 0 ? (
        <div className="p-3">
          {/* Table header */}
          <div className="grid grid-cols-12 gap-2 border-b border-token pb-1.5 text-[9px] font-bold uppercase tracking-wide text-text-3">
            <div className="col-span-1">Rank</div>
            <div className="col-span-4">Player</div>
            <div className="col-span-2 text-center">Kills</div>
            <div className="col-span-2 text-center">Per Kill</div>
            <div className="col-span-3 text-right">Prize Won</div>
          </div>

          {/* Player rows */}
          <div className="mt-1 space-y-1">
            {sortedSubs.map((sub, idx) => {
              const isMe = sub.userId === currentUserId;
              const isFirst = idx === 0;
              return (
                <div
                  key={sub.id}
                  className={cn(
                    "grid grid-cols-12 gap-2 items-center rounded-lg px-2 py-2 text-[11px]",
                    isMe ? "bg-brand/10 border border-brand/20" : "bg-overlay/30",
                  )}
                >
                  {/* Rank */}
                  <div className="col-span-1 flex items-center gap-0.5">
                    {isFirst ? (
                      <Crown className="h-3 w-3 text-gold" />
                    ) : (
                      <span className="font-mono text-text-3">#{idx + 1}</span>
                    )}
                  </div>

                  {/* Player name + avatar */}
                  <div className="col-span-4 flex items-center gap-1.5 min-w-0">
                    <div
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white"
                      style={{ backgroundColor: isFirst ? "#F59E0B" : card.primaryColor }}
                    >
                      {sub.userAvatar || sub.userName.charAt(0)}
                    </div>
                    <span className="truncate font-semibold text-text-1">
                      {sub.userName}
                      {isMe && <span className="ml-1 text-[9px] text-brand">(You)</span>}
                    </span>
                  </div>

                  {/* Kills */}
                  <div className="col-span-2 text-center">
                    <span className="font-mono font-bold text-blue-400">{sub.kills}</span>
                  </div>

                  {/* Per-kill rate */}
                  <div className="col-span-2 text-center">
                    <span className="font-mono text-text-3">₹{sub.perKillRate}</span>
                  </div>

                  {/* Prize won */}
                  <div className="col-span-3 text-right">
                    <span className="font-mono font-bold text-green-400">+₹{sub.rewardAmount}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Totals footer */}
          <div className="mt-2 grid grid-cols-12 gap-2 border-t border-token pt-2 text-[10px] font-bold">
            <div className="col-span-5 text-text-3">TOTALS</div>
            <div className="col-span-2 text-center font-mono text-blue-400">{totalKills}</div>
            <div className="col-span-2"></div>
            <div className="col-span-3 text-right font-mono text-green-400">₹{totalPrize.toLocaleString("en-IN")}</div>
          </div>
        </div>
      ) : (
        <div className="p-6 text-center">
          <Crosshair className="mx-auto h-8 w-8 text-text-3" />
          <p className="mt-2 text-sm font-medium text-text-2">No kill submissions approved yet</p>
          <p className="mt-1 text-[11px] text-text-3">
            Results will appear here once the admin approves kill submissions for this match.
          </p>
        </div>
      )}
    </motion.div>
  );
}
