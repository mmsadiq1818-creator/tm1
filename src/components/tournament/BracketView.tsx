"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { Crown, ChevronLeft, Trophy, Users } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { generateTournamentBracket, cn, formatSchedule } from "@/lib/utils";
import type { BracketMatch } from "@/lib/types";

export function BracketView() {
  const { tournaments, navigate, navParams } = useAppStore();
  const tournament = tournaments.find((t) => t.id === navParams.tournamentId);

  const bracket = useMemo(() => {
    if (!tournament) return null;
    const isLive = tournament.status === "live";
    const isCompleted = tournament.status === "completed";
    return generateTournamentBracket(tournament.maxParticipants, {
      live: isLive,
      completed: isCompleted,
      seed: tournament.id,
    });
  }, [tournament]);

  if (!tournament || !bracket) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm text-text-2">Tournament not found.</p>
        <button onClick={() => navigate("games")} className="mt-3 text-brand">Browse games</button>
      </div>
    );
  }

  const schedule = formatSchedule(tournament.startTime);

  return (
    <div className="fade-in pb-8">
      {/* Header */}
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate("tournament-detail", { tournamentId: tournament.id })}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="truncate text-lg font-bold text-text-1 sm:text-xl">{tournament.name}</h1>
          <p className="text-xs text-text-3">{tournament.game} · Bracket View</p>
        </div>
        {bracket.champion && (
          <div className="flex items-center gap-1.5 rounded-lg bg-gold/15 px-3 py-1.5">
            <Crown className="h-4 w-4 text-gold" />
            <span className="text-xs font-bold text-gold">Champion</span>
          </div>
        )}
      </div>

      {/* Tournament summary */}
      <div className="mb-5 grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-token bg-raised p-3">
          <div className="flex items-center gap-1.5">
            <Users className="h-3 w-3 text-text-3" />
            <span className="text-[10px] uppercase tracking-wide text-text-3">Players</span>
          </div>
          <p className="mt-1 font-mono text-base font-bold text-text-1">{tournament.maxParticipants}</p>
        </div>
        <div className="rounded-xl border border-token bg-raised p-3">
          <div className="flex items-center gap-1.5">
            <Trophy className="h-3 w-3 text-gold" />
            <span className="text-[10px] uppercase tracking-wide text-text-3">Rounds</span>
          </div>
          <p className="mt-1 font-mono text-base font-bold text-text-1">{bracket.rounds.length}</p>
        </div>
        <div className="rounded-xl border border-token bg-raised p-3">
          <div className="flex items-center gap-1.5">
            <Trophy className="h-3 w-3 text-brand" />
            <span className="text-[10px] uppercase tracking-wide text-text-3">Format</span>
          </div>
          <p className="mt-1 text-xs font-bold text-text-1">Single Elim</p>
        </div>
      </div>

      {/* Champion banner */}
      {bracket.champion && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-5 overflow-hidden rounded-2xl border border-gold/40 bg-gradient-to-r from-gold/15 via-gold/5 to-transparent p-5"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl gradient-gold glow-gold">
              <Crown className="h-7 w-7 text-white" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-gold/80">Tournament Champion</p>
              <p className="text-xl font-bold text-text-1">{bracket.champion.name}</p>
              <p className="text-xs text-text-3">Won {formatSchedule(tournament.endTime).label}</p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Horizontal scrollable bracket */}
      <div className="overflow-x-auto pb-4 -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="flex min-w-max gap-6 sm:gap-8">
          {bracket.rounds.map((round) => (
            <div key={round.round} className="flex flex-col" style={{ minWidth: 220 }}>
              <div className="mb-3 sticky top-0 z-10">
                <div className="rounded-lg border border-token bg-overlay/80 backdrop-blur px-3 py-2 text-center">
                  <p className="text-xs font-bold uppercase tracking-wide text-text-1">{round.label}</p>
                  <p className="text-[10px] text-text-3">{round.matches.length} match{round.matches.length > 1 ? "es" : ""}</p>
                </div>
              </div>
              <div
                className="flex flex-1 flex-col justify-around gap-3"
                style={{
                  // progressively increase vertical spacing for outer rounds
                  gap: `${Math.pow(2, round.round - 1) * 8}px`,
                }}
              >
                {round.matches.map((match) => (
                  <MatchCard key={match.id} match={match} accentColor={tournament.gamePrimaryColor} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-6 flex flex-wrap items-center gap-4 rounded-xl border border-token bg-raised p-3 text-[11px]">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-green-400"></span>
          <span className="text-text-2">Completed</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-red-500 live-pulse"></span>
          <span className="text-text-2">Live now</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-text-3"></span>
          <span className="text-text-2">Scheduled</span>
        </span>
        <span className="ml-auto text-text-3">Scroll horizontally to view all rounds →</span>
      </div>
    </div>
  );
}

function MatchCard({ match, accentColor }: { match: BracketMatch; accentColor: string }) {
  const isLive = match.status === "live";
  const isCompleted = match.status === "completed";
  const isBye = match.status === "bye";

  return (
    <motion.div
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "relative overflow-hidden rounded-xl border bg-raised",
        isLive ? "border-red-500/50 shadow-lg shadow-red-500/10" : "border-token",
      )}
      style={isLive ? { boxShadow: "0 0 16px rgba(239,68,68,0.2)" } : undefined}
    >
      {isLive && (
        <div className="flex items-center justify-center gap-1.5 bg-red-500/15 py-1">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75"></span>
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500"></span>
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wide text-red-400">Live</span>
        </div>
      )}
      <div className="p-2.5">
        <PlayerRow player={match.player1} isWinner={match.player1?.isWinner} accentColor={accentColor} score={match.score?.split("-")[0]} />
        <div className="my-1 flex items-center gap-2">
          <div className="h-px flex-1 bg-border-token"></div>
          <span className="text-[9px] font-bold uppercase tracking-wider text-text-3">VS</span>
          <div className="h-px flex-1 bg-border-token"></div>
        </div>
        <PlayerRow player={match.player2} isWinner={match.player2?.isWinner} accentColor={accentColor} score={match.score?.split("-")[1]} />
      </div>
      {isBye && (
        <div className="absolute right-2 top-2 rounded-md bg-overlay px-1.5 py-0.5 text-[9px] font-bold uppercase text-text-3">
          BYE
        </div>
      )}
    </motion.div>
  );
}

function PlayerRow({
  player,
  isWinner,
  accentColor,
  score,
}: {
  player?: { id: string; name: string };
  isWinner?: boolean;
  accentColor: string;
  score?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors",
        isWinner ? "bg-green-500/10" : "bg-transparent",
      )}
      style={isWinner ? { borderLeft: `2px solid ${accentColor}` } : undefined}
    >
      <div
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded text-[10px] font-bold",
          isWinner ? "bg-green-500/20 text-green-400" : "bg-overlay text-text-3",
        )}
      >
        {player ? player.name.charAt(0).toUpperCase() : "?"}
      </div>
      <p
        className={cn(
          "flex-1 truncate text-xs",
          isWinner ? "font-bold text-text-1" : player ? "font-medium text-text-2" : "italic text-text-3",
        )}
      >
        {player ? player.name : "TBD"}
      </p>
      {score && (
        <span
          className={cn(
            "font-mono text-xs font-bold",
            isWinner ? "text-green-400" : "text-text-3",
          )}
        >
          {score}
        </span>
      )}
      {isWinner && <Crown className="h-3 w-3 text-gold" />}
    </div>
  );
}
