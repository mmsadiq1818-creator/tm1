"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy,
  X,
  ChevronRight,
  ChevronLeft,
  Crown,
  Medal,
  Users,
  CheckCircle2,
  AlertCircle,
  Lock,
  Zap,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrency, initials } from "@/lib/utils";

// Pool of participant names (matches the bracket utility)
const PARTICIPANT_POOL = [
  { id: "lu1", name: "Phoenix_AK", color: "#F59E0B" },
  { id: "lu2", name: "GhostSniper", color: "#3B82F6" },
  { id: "lu3", name: "VenomX", color: "#EF4444" },
  { id: "lu4", name: "ShadowQueen", color: "#9B59B6" },
  { id: "lu5", name: "DragonSlayer", color: "#10B981" },
  { id: "lu6", name: "NoobMaster69", color: "#F97316" },
  { id: "lu7", name: "AcePilot", color: "#06B6D4" },
  { id: "lu8", name: "IronWolf", color: "#84CC16" },
  { id: "lu9", name: "CrimsonArrow", color: "#EC4899" },
  { id: "lu10", name: "NightOwl", color: "#8B5CF6" },
  { id: "u1", name: "Arjun Sharma (You)", color: "#7C3AED" },
  { id: "lu11", name: "ThunderBolt", color: "#14B8A6" },
  { id: "lu12", name: "FrostBlade", color: "#0EA5E9" },
  { id: "lu13", name: "MysticRider", color: "#A855F7" },
  { id: "lu14", name: "SilverFox", color: "#64748B" },
  { id: "lu15", name: "BlazeRunner", color: "#DC2626" },
];

type Step = 1 | 2 | 3 | 4;

export function ResultsDeclarationModal({
  tournamentId,
  onClose,
}: {
  tournamentId: string;
  onClose: () => void;
}) {
  const { tournaments, declareTournamentResults, pushToast, user } = useAppStore();
  const tournament = tournaments.find((t) => t.id === tournamentId);

  const [step, setStep] = useState<Step>(1);
  // rankings: rank -> userId
  const [rankings, setRankings] = useState<Record<number, { userId: string; userName: string }>>({});

  // Available participants (mock — pick first N from pool based on maxParticipants)
  const participants = useMemo(() => {
    if (!tournament) return [];
    return PARTICIPANT_POOL.slice(0, Math.min(16, tournament.maxParticipants));
  }, [tournament]);

  if (!tournament) return null;

  const prizeTiers = tournament.prizeDistribution;
  const totalPrize = prizeTiers.reduce((s, t) => s + t.amount, 0);
  const assignedCount = Object.keys(rankings).length;
  const allAssigned = assignedCount === prizeTiers.length;

  const handleAssign = (rank: number, participant: { userId: string; userName: string } | null) => {
    setRankings((prev) => {
      const next = { ...prev };
      if (participant === null) {
        delete next[rank];
      } else {
        // Remove this participant from any other rank they were assigned to
        Object.keys(next).forEach((r) => {
          if (next[Number(r)].userId === participant.userId) {
            delete next[Number(r)];
          }
        });
        next[rank] = participant;
      }
      return next;
    });
  };

  const handleDeclare = () => {
    const rankingList = prizeTiers
      .filter((tier) => rankings[tier.rank])
      .map((tier) => ({
        userId: rankings[tier.rank].userId,
        userName: rankings[tier.rank].userName,
        rank: tier.rank,
        prizeWon: tier.amount,
      }));

    const result = declareTournamentResults(tournamentId, rankingList);
    if (result.success) {
      pushToast({
        title: "Results Declared! 🏆",
        description: `${result.creditedCount} winners credited atomically · Tournament marked completed · Audit log created`,
        variant: "success",
      });
      onClose();
    } else {
      pushToast({
        title: "Could not declare results",
        description: result.error,
        variant: "destructive",
      });
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
      />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        className="fixed bottom-0 left-0 right-0 z-50 max-h-[92vh] overflow-y-auto rounded-t-3xl border-t border-token bg-raised p-6 pb-8"
      >
        <div className="mx-auto max-w-2xl">
          {/* Header */}
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl gradient-gold glow-gold">
                <Trophy className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-text-1">Declare Results</h3>
                <p className="text-[11px] text-text-3">{tournament.name}</p>
              </div>
            </div>
            <button onClick={onClose} className="rounded-lg p-1 text-text-3 hover:text-text-1">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Step indicator */}
          <div className="mb-5 flex items-center gap-2">
            {[1, 2, 3, 4].map((s) => (
              <div key={s} className="flex flex-1 items-center gap-2">
                <div
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-colors",
                    s < step
                      ? "bg-green-500 text-white"
                      : s === step
                        ? "bg-brand text-white"
                        : "bg-overlay text-text-3",
                  )}
                >
                  {s < step ? <CheckCircle2 className="h-4 w-4" /> : s}
                </div>
                {s < 4 && (
                  <div className={cn("h-px flex-1", s < step ? "bg-green-500" : "bg-border-token")} />
                )}
              </div>
            ))}
          </div>

          {/* Step 1: Overview */}
          {step === 1 && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-3">
              <h4 className="text-sm font-bold text-text-1">Review Tournament</h4>
              <div className="rounded-xl border border-token bg-overlay p-4 space-y-2 text-sm">
                <Row label="Tournament" value={tournament.name} />
                <Row label="Game" value={tournament.game} />
                <Row label="Entry Fee" value={formatCurrency(tournament.entryFee)} />
                <Row label="Prize Pool" value={formatCurrency(tournament.prizePool)} color="#F59E0B" />
                <Row label="Winner Count" value={`${tournament.winnerCount} ranks`} />
                <Row label="Current Status" value={tournament.status.replace("_", " ")} color="#10B981" />
              </div>

              <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-orange-400 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-orange-300">Atomic Operation</p>
                    <p className="mt-0.5 text-[11px] text-orange-200/80">
                      Declaring results will credit ALL winners in a single MongoDB transaction. If any credit fails, the entire operation rolls back — no partial prizes.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 2: Assign winners */}
          {step === 2 && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-text-1">Assign Ranks</h4>
                <span className="text-xs text-text-3">{assignedCount}/{prizeTiers.length} assigned</span>
              </div>

              <div className="space-y-3">
                {prizeTiers.map((tier) => {
                  const assigned = rankings[tier.rank];
                  const RankIcon = tier.rank === 1 ? Crown : Medal;
                  return (
                    <div key={tier.rank} className="rounded-xl border border-token bg-overlay p-3">
                      <div className="flex items-center gap-3 mb-2">
                        <div
                          className="flex h-8 w-8 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor:
                              tier.rank === 1 ? "rgba(245,158,11,0.15)" :
                              tier.rank === 2 ? "rgba(148,163,184,0.15)" :
                              "rgba(205,127,50,0.15)",
                          }}
                        >
                          <RankIcon className="h-4 w-4" style={{
                            color:
                              tier.rank === 1 ? "#F59E0B" :
                              tier.rank === 2 ? "#94A3B8" :
                              "#CD7F32",
                          }} />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-bold text-text-1">Rank #{tier.rank}</p>
                          <p className="text-[11px] text-gold font-mono">{formatCurrency(tier.amount)} · {tier.percentage}% of pool</p>
                        </div>
                        {assigned && (
                          <button
                            onClick={() => handleAssign(tier.rank, null)}
                            className="text-[11px] text-red-400 hover:underline"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <select
                        value={assigned?.userId || ""}
                        onChange={(e) => {
                          const p = participants.find((p) => p.id === e.target.value);
                          if (p) handleAssign(tier.rank, { userId: p.id, userName: p.name });
                        }}
                        className="w-full rounded-lg border border-token bg-base px-3 py-2 text-sm text-text-1 focus:border-brand focus:outline-none"
                      >
                        <option value="">— Select winner —</option>
                        {participants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Step 3: Preview */}
          {step === 3 && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-3">
              <h4 className="text-sm font-bold text-text-1">Preview Prize Distribution</h4>

              <div className="rounded-xl border border-token bg-overlay divide-y divide-[#2E2E58]">
                {prizeTiers.map((tier) => {
                  const assigned = rankings[tier.rank];
                  return (
                    <div key={tier.rank} className="flex items-center gap-3 p-3">
                      <span className="font-mono text-sm font-bold text-text-3 w-12">#{tier.rank}</span>
                      {assigned ? (
                        <>
                          <div
                            className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: PARTICIPANT_POOL.find((p) => p.id === assigned.userId)?.color || "#7C3AED" }}
                          >
                            {initials(assigned.userName)}
                          </div>
                          <span className="flex-1 text-sm font-medium text-text-1">{assigned.userName}</span>
                          <span className="font-mono text-sm font-bold text-gold">+{formatCurrency(tier.amount)}</span>
                        </>
                      ) : (
                        <span className="flex-1 text-sm italic text-text-3">Not assigned</span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-brand/40 bg-brand/5 p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-text-2">Total prizes to credit</span>
                  <span className="font-mono font-bold text-gold">{formatCurrency(totalPrize)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-text-3">Winners credited</span>
                  <span className="text-text-2">{assignedCount} players</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-text-3">Platform commission (already deducted)</span>
                  <span className="text-text-2">{(tournament.commissionRate * 100).toFixed(0)}%</span>
                </div>
              </div>

              <div className="rounded-xl border border-token bg-overlay p-3">
                <p className="text-xs font-semibold text-text-1 mb-2">Post-declaration actions:</p>
                <ul className="space-y-1 text-[11px] text-text-2">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3 w-3 text-green-400" />
                    Credit winning wallets (atomic MongoDB session)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3 w-3 text-green-400" />
                    Create Transaction records with reference IDs
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3 w-3 text-green-400" />
                    Mark tournament status as "completed"
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3 w-3 text-green-400" />
                    Send notifications to all winners
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3 w-3 text-green-400" />
                    Create AuditLog entry with old/new values
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3 w-3 text-green-400" />
                    Emit Socket.io event `results_declared` to tournament room
                  </li>
                </ul>
              </div>
            </motion.div>
          )}

          {/* Step 4: Confirm */}
          {step === 4 && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-3">
              <div className="rounded-2xl border-2 border-brand/40 bg-brand/5 p-5 text-center">
                <Lock className="mx-auto h-10 w-10 text-brand" />
                <h4 className="mt-3 text-base font-bold text-text-1">Confirm Results Declaration</h4>
                <p className="mt-1 text-xs text-text-3">
                  This action is irreversible. Once declared, all {assignedCount} winners will be credited atomically.
                </p>
              </div>

              <div className="rounded-xl border border-token bg-overlay p-3 space-y-1.5 text-sm">
                <Row label="Tournament" value={tournament.name} />
                <Row label="Winners" value={`${assignedCount} players`} />
                <Row label="Total prizes" value={formatCurrency(totalPrize)} color="#F59E0B" />
                <Row label="Atomic session" value="MongoDB transaction" color="#10B981" />
              </div>

              <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3 flex items-start gap-2">
                <Zap className="h-4 w-4 shrink-0 text-orange-400 mt-0.5" />
                <p className="text-[11px] text-orange-200/80">
                  If current user (you) is among the winners, your winning wallet will be credited instantly and a notification will appear.
                </p>
              </div>
            </motion.div>
          )}

          {/* Navigation */}
          <div className="mt-6 flex gap-2">
            {step > 1 && (
              <button
                onClick={() => setStep((step - 1) as Step)}
                className="flex items-center gap-1 rounded-xl border border-token bg-overlay px-4 py-3 text-sm font-semibold text-text-2"
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
            )}
            {step < 4 ? (
              <button
                onClick={() => setStep((step + 1) as Step)}
                disabled={step === 2 && !allAssigned}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl gradient-brand py-3 text-sm font-bold text-white transition-transform active:scale-95 disabled:opacity-50"
              >
                {step === 2 && !allAssigned ? `Assign all ranks (${assignedCount}/${prizeTiers.length})` : "Continue"}
                {step !== 2 || allAssigned ? <ChevronRight className="h-4 w-4" /> : null}
              </button>
            ) : (
              <button
                onClick={handleDeclare}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl gradient-gold py-3 text-sm font-bold text-white transition-transform active:scale-95"
              >
                <Trophy className="h-4 w-4" />
                Declare Results & Credit Winners
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-text-3">{label}</span>
      <span className="font-medium" style={{ color: color || "#F8FAFC" }}>{value}</span>
    </div>
  );
}
