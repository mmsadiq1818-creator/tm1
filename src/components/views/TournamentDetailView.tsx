"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  Users,
  Trophy,
  Clock,
  Gamepad2,
  CheckCircle2,
  X,
  AlertTriangle,
  Shield,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PrizeTable } from "@/components/tournament/PrizeTable";
import { formatCurrency, formatSchedule, cn } from "@/lib/utils";

export function TournamentDetailView() {
  const { tournaments, navigate, navParams, joinTournament, joinedTournamentIds, wallet, pushToast } = useAppStore();
  const tournament = tournaments.find((t) => t.id === navParams.tournamentId);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showRules, setShowRules] = useState(false);

  if (!tournament) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm text-text-2">Tournament not found.</p>
        <button onClick={() => navigate("games")} className="mt-3 text-brand">Browse games</button>
      </div>
    );
  }

  const schedule = formatSchedule(tournament.startTime);
  const isJoined = joinedTournamentIds.includes(tournament.id);
  const isLive = tournament.status === "live";
  const isCompleted = tournament.status === "completed";
  const isCancelled = tournament.status === "cancelled";
  const isClosed = tournament.status === "registration_closed" && !isJoined;
  const isFull = tournament.currentParticipants >= tournament.maxParticipants;
  const fillPercent = (tournament.currentParticipants / tournament.maxParticipants) * 100;
  const totalBalance = wallet.mainBalance + wallet.bonusBalance;
  const canAfford = totalBalance >= tournament.entryFee;
  const bonusUsed = Math.min(tournament.entryFee, wallet.bonusBalance);
  const mainUsed = tournament.entryFee - bonusUsed;

  const handleJoin = () => {
    const result = joinTournament(tournament.id);
    if (result.success) {
      pushToast({
        title: "Tournament Joined!",
        description: `You're registered for ${tournament.name}. Be online 10 min before start.`,
        variant: "success",
      });
      setShowConfirm(false);
    } else {
      pushToast({
        title: "Could not join",
        description: result.error,
        variant: "destructive",
      });
    }
  };

  const buttonState = (() => {
    if (isJoined) return { label: "Registered ✓", disabled: true, color: "bg-green-500/15 text-green-400" };
    if (isLive) return { label: "Live Now — Watch", disabled: false, color: "bg-red-500 text-white" };
    if (isCompleted) return { label: "View Results", disabled: false, color: "bg-overlay text-text-2" };
    if (isCancelled) return { label: "Tournament Cancelled", disabled: true, color: "bg-overlay text-text-3" };
    if (isClosed || isFull) return { label: "Slots Full", disabled: true, color: "bg-overlay text-text-3" };
    if (!canAfford) return { label: "Insufficient Balance", disabled: false, color: "bg-orange-500 text-white" };
    return { label: `Join · ₹${tournament.entryFee}`, disabled: false, color: "gradient-brand text-white" };
  })();

  return (
    <div className="fade-in pb-24">
      {/* Hero with banner */}
      <div className="relative overflow-hidden rounded-2xl border border-token">
        <div
          className="h-40 sm:h-56"
          style={{
            background: `linear-gradient(135deg, ${tournament.gamePrimaryColor}40 0%, ${tournament.gamePrimaryColor}15 40%, #0F0F23 100%)`,
          }}
        />
        <button
          onClick={() => navigate("games")}
          className="absolute left-4 top-4 z-10 flex items-center gap-1 rounded-lg bg-base/50 px-2 py-1.5 text-xs font-medium text-text-2 backdrop-blur transition-colors hover:text-text-1"
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </button>
        <div className="absolute -bottom-8 left-4 flex items-end gap-3 sm:left-6">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-xl text-3xl sm:h-20 sm:w-20 sm:text-4xl"
            style={{
              backgroundColor: `${tournament.gamePrimaryColor}22`,
              border: `2px solid ${tournament.gamePrimaryColor}55`,
            }}
          >
            {tournament.gameIcon}
          </div>
        </div>
      </div>

      <div className="mt-10 px-1 sm:px-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-text-1 sm:text-2xl">{tournament.name}</h1>
            <p className="mt-1 text-sm text-text-3">{tournament.game} · {tournament.type.replace("_", " ")}</p>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide",
              isLive ? "bg-red-500/15 text-red-400" :
              tournament.status === "registration_open" ? "bg-green-500/15 text-green-400" :
              tournament.status === "completed" ? "bg-slate-500/15 text-slate-400" :
              "bg-slate-500/15 text-slate-400",
            )}
          >
            {tournament.status.replace("_", " ")}
          </span>
        </div>

        {/* Info grid */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <InfoTile icon={Trophy} label="Prize Pool" value={formatCurrency(tournament.prizePool)} color="#F59E0B" highlight />
          <InfoTile icon={Gamepad2} label="Entry Fee" value={formatCurrency(tournament.entryFee)} color="#7C3AED" />
          <InfoTile icon={Users} label="Players" value={`${tournament.currentParticipants}/${tournament.maxParticipants}`} color="#3B82F6" />
          <InfoTile icon={Clock} label="Starts" value={`${schedule.label} · ${schedule.time}`} color="#10B981" />
        </div>

        {/* Slot progress */}
        <div className="mt-4 rounded-xl border border-token bg-raised p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-text-1">Slot Progress</span>
            <span className="font-mono text-text-2">
              {tournament.maxParticipants - tournament.currentParticipants} slots left
            </span>
          </div>
          <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-overlay">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${fillPercent}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="h-full rounded-full"
              style={{
                backgroundColor: isFull ? "#F59E0B" : tournament.gamePrimaryColor,
              }}
            />
          </div>
          <p className="mt-2 text-xs text-text-3">
            {fillPercent.toFixed(0)}% filled · {tournament.currentParticipants} of {tournament.maxParticipants} players registered
          </p>
        </div>

        {/* Description */}
        <div className="mt-4 rounded-xl border border-token bg-raised p-4">
          <h3 className="text-sm font-bold text-text-1">About this tournament</h3>
          <p className="mt-2 text-sm leading-relaxed text-text-2">{tournament.description}</p>
        </div>

        {/* Prize distribution */}
        <div className="mt-4">
          <PrizeTable tiers={tournament.prizeDistribution} />
        </div>

        {/* Rules — expandable */}
        <div className="mt-4 overflow-hidden rounded-xl border border-token bg-raised">
          <button
            onClick={() => setShowRules(!showRules)}
            className="flex w-full items-center justify-between p-4"
          >
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-brand" />
              <span className="text-sm font-bold text-text-1">Tournament Rules</span>
            </div>
            <ChevronLeft className={cn("h-4 w-4 text-text-3 transition-transform", showRules && "-rotate-90")} />
          </button>
          <AnimatePresence>
            {showRules && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="border-t border-token"
              >
                <pre className="whitespace-pre-wrap p-4 text-xs leading-relaxed text-text-2">
                  {tournament.rules}
                </pre>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* If completed — show winners */}
        {isCompleted && (
          <div className="mt-4 rounded-xl border border-token bg-raised p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-text-1">
              <Trophy className="h-4 w-4 text-gold" />
              Winners
            </h3>
            <div className="mt-3 space-y-2">
              {tournament.prizeDistribution.map((tier) => (
                <div key={tier.rank} className="flex items-center justify-between rounded-lg bg-overlay/40 p-2.5">
                  <span className="text-sm font-medium text-text-1">Rank #{tier.rank}</span>
                  <span className="font-mono text-sm font-bold text-gold">{formatCurrency(tier.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sticky bottom join bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-token bg-base/95 backdrop-blur-lg md:bottom-0">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <div className="flex-1">
            <p className="text-[11px] uppercase tracking-wide text-text-3">Entry Fee</p>
            <p className="font-mono text-lg font-bold text-text-1">{formatCurrency(tournament.entryFee)}</p>
          </div>
          <button
            disabled={buttonState.disabled}
            onClick={() => {
              if (isJoined || isClosed || isFull || isCancelled) return;
              if (isCompleted) {
                pushToast({ title: "Tournament completed", description: "Results are shown above.", variant: "info" });
                return;
              }
              if (isLive) {
                pushToast({ title: "🔴 LIVE", description: "Tournament is live — watching feature coming soon.", variant: "info" });
                return;
              }
              if (!canAfford) {
                navigate("wallet-add");
                return;
              }
              setShowConfirm(true);
            }}
            className={cn(
              "flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold transition-transform active:scale-95 disabled:opacity-60",
              buttonState.color,
            )}
          >
            {buttonState.label}
          </button>
        </div>
      </div>

      {/* Confirmation sheet */}
      <AnimatePresence>
        {showConfirm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowConfirm(false)}
              className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl border-t border-token bg-raised p-6 pb-8"
            >
              <div className="mx-auto max-w-md">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-text-1">Confirm Registration</h3>
                  <button onClick={() => setShowConfirm(false)} className="rounded-lg p-1 text-text-3 hover:text-text-1">
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="rounded-xl border border-token bg-overlay p-4">
                  <p className="text-sm font-semibold text-text-1">{tournament.name}</p>
                  <p className="mt-1 text-xs text-text-3">{tournament.game} · {schedule.label} {schedule.time}</p>

                  <div className="my-4 h-px bg-border-token" />

                  <div className="space-y-2 text-sm">
                    <Row label="Entry Fee" value={formatCurrency(tournament.entryFee)} />
                    {bonusUsed > 0 && (
                      <Row label="From Bonus Wallet" value={`- ${formatCurrency(bonusUsed)}`} color="#3B82F6" />
                    )}
                    {mainUsed > 0 && (
                      <Row label="From Main Wallet" value={`- ${formatCurrency(mainUsed)}`} color="#7C3AED" />
                    )}
                    <div className="h-px bg-border-token my-2" />
                    <Row label="Potential Prize" value={formatCurrency(tournament.prizeDistribution[0]?.amount || 0)} color="#F59E0B" bold />
                  </div>
                </div>

                {!canAfford && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-orange-500/10 border border-orange-500/30 p-3">
                    <AlertTriangle className="h-4 w-4 text-orange-500 shrink-0" />
                    <p className="text-xs text-orange-300">
                      Insufficient balance. <button onClick={() => navigate("wallet-add")} className="underline font-semibold">Add money</button> to your wallet first.
                    </p>
                  </div>
                )}

                <button
                  onClick={handleJoin}
                  disabled={!canAfford}
                  className="mt-5 w-full rounded-xl gradient-brand py-3.5 text-sm font-bold text-white transition-transform active:scale-95 disabled:opacity-50"
                >
                  Confirm & Pay {formatCurrency(tournament.entryFee)}
                </button>
                <p className="mt-3 text-center text-[11px] text-text-3">
                  Entry fee is non-refundable once tournament starts. By joining you agree to the tournament rules.
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function InfoTile({
  icon: Icon,
  label,
  value,
  color,
  highlight,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border p-3",
        highlight ? "border-gold/30 bg-gold/5" : "border-token bg-raised",
      )}
    >
      <div className="flex items-center gap-1.5">
        <Icon className="h-3 w-3" style={{ color }} />
        <span className="text-[10px] uppercase tracking-wide text-text-3">{label}</span>
      </div>
      <p className="mt-1.5 font-mono text-base font-bold text-text-1">{value}</p>
    </div>
  );
}

function Row({ label, value, color, bold }: { label: string; value: string; color?: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-text-2">{label}</span>
      <span
        className={cn("font-mono", bold && "font-bold")}
        style={{ color: color || "#F8FAFC" }}
      >
        {value}
      </span>
    </div>
  );
}
