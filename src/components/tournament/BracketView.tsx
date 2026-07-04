"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Crown, ChevronLeft, Trophy, Users, GitBranch, Swords } from "lucide-react";
import { useAppStore } from "@/lib/store";
import {
  generateTournamentBracket,
  generateDoubleElimBracket,
  cn,
  formatSchedule,
} from "@/lib/utils";
import type { BracketMatch, Bracket, DoubleElimBracket } from "@/lib/types";

type Section = "winners" | "losers" | "grand-final";

export function BracketView() {
  const { tournaments, navigate, navParams } = useAppStore();
  const tournament = tournaments.find((t) => t.id === navParams.tournamentId);
  const isDoubleElim = tournament?.type === "double_elimination";
  const [section, setSection] = useState<Section>("winners");

  const singleBracket = useMemo(() => {
    if (!tournament || isDoubleElim) return null;
    const isLive = tournament.status === "live";
    const isCompleted = tournament.status === "completed";
    return generateTournamentBracket(tournament.maxParticipants, {
      live: isLive,
      completed: isCompleted,
      seed: tournament.id,
    });
  }, [tournament, isDoubleElim]);

  const doubleBracket = useMemo(() => {
    if (!tournament || !isDoubleElim) return null;
    const isLive = tournament.status === "live";
    const isCompleted = tournament.status === "completed";
    return generateDoubleElimBracket(tournament.maxParticipants, {
      live: isLive,
      completed: isCompleted,
      seed: tournament.id,
    });
  }, [tournament, isDoubleElim]);

  if (!tournament) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm text-text-2">Tournament not found.</p>
        <button onClick={() => navigate("games")} className="mt-3 text-brand">Browse games</button>
      </div>
    );
  }

  const champion = isDoubleElim ? doubleBracket?.champion : singleBracket?.champion;
  const totalRounds = isDoubleElim
    ? (doubleBracket?.winners.rounds.length || 0) + (doubleBracket?.losers.rounds.length || 0) + 1
    : singleBracket?.rounds.length || 0;

  // Pick the active bracket to render
  let activeBracket: Bracket | null = null;
  if (isDoubleElim && doubleBracket) {
    if (section === "winners") activeBracket = doubleBracket.winners;
    else if (section === "losers") activeBracket = doubleBracket.losers;
  } else if (singleBracket) {
    activeBracket = singleBracket;
  }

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
        {champion && (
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
          <p className="mt-1 font-mono text-base font-bold text-text-1">{totalRounds}</p>
        </div>
        <div className="rounded-xl border border-token bg-raised p-3">
          <div className="flex items-center gap-1.5">
            <GitBranch className="h-3 w-3 text-brand" />
            <span className="text-[10px] uppercase tracking-wide text-text-3">Format</span>
          </div>
          <p className="mt-1 text-xs font-bold text-text-1">
            {isDoubleElim ? "Double Elim" : "Single Elim"}
          </p>
        </div>
      </div>

      {/* Champion banner */}
      {champion && (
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
              <p className="text-xl font-bold text-text-1">{champion.name}</p>
              <p className="text-xs text-text-3">Won {formatSchedule(tournament.endTime).label}</p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Double-elim section selector */}
      {isDoubleElim && doubleBracket && (
        <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
          <SectionTab
            active={section === "winners"}
            onClick={() => setSection("winners")}
            icon={Trophy}
            label="Winners Bracket"
            count={doubleBracket.winners.rounds.length}
            color="#10B981"
          />
          <SectionTab
            active={section === "losers"}
            onClick={() => setSection("losers")}
            icon={Swords}
            label="Losers Bracket"
            count={doubleBracket.losers.rounds.length}
            color="#EF4444"
          />
          <SectionTab
            active={section === "grand-final"}
            onClick={() => setSection("grand-final")}
            icon={Crown}
            label="Grand Final"
            count={1}
            color="#F59E0B"
          />
        </div>
      )}

      {/* Grand Final special view */}
      {isDoubleElim && section === "grand-final" && doubleBracket?.grandFinal && (
        <GrandFinalView match={doubleBracket.grandFinal} accentColor={tournament.gamePrimaryColor} />
      )}

      {/* Horizontal scrollable bracket (single elim, or winners/losers of double) */}
      {(!isDoubleElim || section !== "grand-final") && activeBracket && (
        <div className="overflow-x-auto pb-4 -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="flex min-w-max gap-6 sm:gap-8">
            {activeBracket.rounds.map((round) => (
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
      )}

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

function SectionTab({
  active,
  onClick,
  icon: Icon,
  label,
  count,
  color,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  count: number;
  color: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
        active ? "border-transparent text-white" : "border-token bg-overlay text-text-2",
      )}
      style={active ? { backgroundColor: color } : undefined}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
      <span
        className={cn(
          "rounded-md px-1.5 py-0.5 text-[10px] font-bold",
          active ? "bg-white/20" : "bg-overlay text-text-3",
        )}
      >
        {count}
      </span>
    </button>
  );
}

function GrandFinalView({ match, accentColor }: { match: DoubleElimBracket["grandFinal"]; accentColor: string }) {
  if (!match) {
    return (
      <div className="rounded-2xl border border-token bg-raised p-8 text-center">
        <Crown className="mx-auto h-10 w-10 text-text-3" />
        <p className="mt-3 text-sm text-text-2">Grand Final not yet scheduled</p>
        <p className="mt-1 text-xs text-text-3">Will be played after Winners and Losers brackets complete</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="relative overflow-hidden rounded-2xl border-2 border-gold/40 bg-gradient-to-br from-gold/10 via-raised to-raised p-6"
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-gold/20 blur-3xl" />
      <div className="relative">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-gold/15 px-3 py-1">
            <Crown className="h-3.5 w-3.5 text-gold" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-gold">Grand Final</span>
          </div>
          <p className="mt-3 text-xs text-text-3">Winners Bracket Champion vs Losers Bracket Champion</p>
        </div>

        <div className="mt-6 flex items-center justify-center gap-4 sm:gap-8">
          <PlayerSlot player={match.player1} label="Winners Bracket" color="#10B981" isWinner={match.player1?.isWinner} score={match.score?.split("-")[0]} />
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-bold uppercase tracking-widest text-text-3">VS</span>
            <div className="my-2 h-12 w-px bg-border-token"></div>
            {match.status === "live" && (
              <span className="rounded-md bg-red-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-400">
                🔴 Live
              </span>
            )}
            {match.status === "completed" && (
              <span className="rounded-md bg-green-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-400">
                Final
              </span>
            )}
            {match.status === "scheduled" && (
              <span className="rounded-md bg-overlay px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-text-3">
                Scheduled
              </span>
            )}
          </div>
          <PlayerSlot player={match.player2} label="Losers Bracket" color="#EF4444" isWinner={match.player2?.isWinner} score={match.score?.split("-")[1]} />
        </div>

        {match.score && (
          <div className="mt-6 text-center">
            <p className="text-[10px] uppercase tracking-wide text-text-3">Final Score</p>
            <p className="mt-1 font-mono text-2xl font-bold text-gold">{match.score}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function PlayerSlot({
  player,
  label,
  color,
  isWinner,
  score,
}: {
  player?: { id: string; name: string };
  label: string;
  color: string;
  isWinner?: boolean;
  score?: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center text-center" style={{ maxWidth: 200 }}>
      <div
        className={cn(
          "flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-bold sm:h-20 sm:w-20 sm:text-2xl",
          isWinner ? "text-white" : "bg-overlay text-text-2",
        )}
        style={isWinner ? { background: `linear-gradient(135deg, ${color}, ${color}aa)` } : undefined}
      >
        {player ? player.name.charAt(0).toUpperCase() : "?"}
      </div>
      <p
        className={cn(
          "mt-2 text-xs font-bold uppercase tracking-wide",
        )}
        style={{ color }}
      >
        {label}
      </p>
      <p className={cn("mt-1 text-sm font-bold", isWinner ? "text-text-1" : "text-text-2")}>
        {player ? player.name : "TBD"}
      </p>
      {score && (
        <span className="mt-1 font-mono text-lg font-bold" style={{ color: isWinner ? "#10B981" : "#94A3B8" }}>
          {score}
        </span>
      )}
      {isWinner && <Crown className="mx-auto mt-1 h-4 w-4 text-gold" />}
    </div>
  );
}

function MatchCard({ match, accentColor }: { match: BracketMatch; accentColor: string }) {
  const isLive = match.status === "live";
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
