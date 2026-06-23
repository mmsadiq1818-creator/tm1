"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy,
  X,
  ChevronRight,
  ChevronLeft,
  Crosshair,
  Camera,
  CheckCircle2,
  AlertCircle,
  Lock,
  Zap,
  Users,
  IndianRupee,
  Hourglass,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrency } from "@/lib/utils";

type Step = 1 | 2 | 3;

export function ResultsDeclarationModal({
  tournamentId,
  onClose,
}: {
  tournamentId: string;
  onClose: () => void;
}) {
  const { tournaments, declareTournamentResults, pushToast, killSubmissions, editableMatchCards } = useAppStore();
  const tournament = tournaments.find((t) => t.id === tournamentId);
  const [step, setStep] = useState<Step>(1);

  // Find all kill submissions for matches belonging to this tournament's game
  const pendingSubs = useMemo(() => {
    if (!tournament) return [];
    // Find the game card matching this tournament's game
    const card = editableMatchCards.find((c) => c.gameName === tournament.game);
    if (!card) return [];
    // Get match IDs for this game
    const matchIds = new Set(card.matches.map((m) => m.id));
    // Return pending submissions for these matches
    return killSubmissions.filter((s) => s.status === "pending" && matchIds.has(s.matchId));
  }, [tournament, killSubmissions, editableMatchCards]);

  const approvedSubs = useMemo(() => {
    if (!tournament) return [];
    const card = editableMatchCards.find((c) => c.gameName === tournament.game);
    if (!card) return [];
    const matchIds = new Set(card.matches.map((m) => m.id));
    return killSubmissions.filter((s) => s.status === "approved" && matchIds.has(s.matchId));
  }, [tournament, killSubmissions, editableMatchCards]);

  const pendingTotalCredit = pendingSubs.reduce((s, x) => s + x.rewardAmount, 0);
  const approvedTotalCredit = approvedSubs.reduce((s, x) => s + x.rewardAmount, 0);
  const totalCredit = pendingTotalCredit + approvedTotalCredit;

  if (!tournament) return null;

  const handleDeclare = () => {
    // declareTournamentResults now auto-approves all pending kill submissions
    // and marks the tournament as completed. No rank-based prizes.
    const result = declareTournamentResults(tournamentId, []);
    if (result.success) {
      pushToast({
        title: "Results Declared! 🏆",
        description: `${result.creditedCount} kill submissions auto-approved · Tournament marked completed · No rank-based prizes credited`,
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
            {[1, 2, 3].map((s) => (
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
                {s < 3 && (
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
                <Row label="Current Status" value={tournament.status.replace("_", " ")} color="#10B981" />
              </div>

              {/* Kill-based reward info */}
              <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-3">
                <div className="flex items-start gap-2">
                  <Crosshair className="h-4 w-4 shrink-0 text-blue-400 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-blue-300">Kill-Based Rewards Only</p>
                    <p className="mt-0.5 text-[11px] text-blue-200/80">
                      Results are declared based on user-submitted kill counts + screenshots.
                      No rank-based prizes (Rank 1/2/3) are credited. Each approved submission
                      credits <span className="font-bold">kills × perKill</span> to the user's
                      winning wallet.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3">
                <div className="flex items-start gap-2">
                  <Zap className="h-4 w-4 shrink-0 text-orange-400 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-orange-300">What happens on declare:</p>
                    <ul className="mt-1 space-y-1 text-[11px] text-orange-200/80">
                      <li>• All pending kill submissions are auto-approved</li>
                      <li>• Users get credited kills × perKill to winning wallet</li>
                      <li>• Tournament marked as completed</li>
                      <li>• Audit log created</li>
                      <li>• No rank-based prizes credited</li>
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 2: Kill Submissions Preview */}
          {step === 2 && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-3">
              <h4 className="text-sm font-bold text-text-1">Kill Submissions Summary</h4>

              {/* Stats grid */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-3 text-center">
                  <Hourglass className="mx-auto h-4 w-4 text-yellow-400" />
                  <p className="mt-1 font-mono text-lg font-bold text-yellow-400">{pendingSubs.length}</p>
                  <p className="text-[9px] uppercase text-text-3">Pending</p>
                </div>
                <div className="rounded-xl border border-green-500/30 bg-green-500/5 p-3 text-center">
                  <CheckCircle2 className="mx-auto h-4 w-4 text-green-400" />
                  <p className="mt-1 font-mono text-lg font-bold text-green-400">{approvedSubs.length}</p>
                  <p className="text-[9px] uppercase text-text-3">Already Approved</p>
                </div>
                <div className="rounded-xl border border-brand/30 bg-brand/5 p-3 text-center">
                  <IndianRupee className="mx-auto h-4 w-4 text-brand" />
                  <p className="mt-1 font-mono text-lg font-bold text-brand">
                    ₹{totalCredit.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[9px] uppercase text-text-3">Total Credit</p>
                </div>
              </div>

              {/* Pending submissions list */}
              {pendingSubs.length > 0 ? (
                <div>
                  <p className="mb-2 text-xs font-semibold text-text-2">
                    Pending submissions (will be auto-approved):
                  </p>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {pendingSubs.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex items-center gap-2 rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-2"
                      >
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brand/15 text-[10px] font-bold text-brand">
                          {sub.userAvatar || sub.userName.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="truncate text-xs font-semibold text-text-1">{sub.userName}</p>
                          <p className="text-[10px] text-text-3">{sub.matchTitle} · {sub.mode}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-sm font-bold text-blue-400">{sub.kills}</p>
                          <p className="text-[8px] text-text-3">kills</p>
                        </div>
                        <div className="text-right shrink-0 min-w-[50px]">
                          <p className="font-mono text-sm font-bold text-green-400">+₹{sub.rewardAmount}</p>
                          <p className="text-[8px] text-text-3">{sub.perKillRate}/kill</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-token bg-overlay/30 p-6 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-green-400" />
                  <p className="mt-2 text-sm font-semibold text-text-2">No pending submissions</p>
                  <p className="mt-1 text-[11px] text-text-3">
                    All kill submissions have already been approved. Declaring results will just
                    mark the tournament as completed.
                  </p>
                </div>
              )}

              {/* Already approved summary */}
              {approvedSubs.length > 0 && (
                <div className="rounded-xl border border-green-500/30 bg-green-500/5 p-3">
                  <p className="text-[11px] font-semibold text-green-400">
                    ✓ {approvedSubs.length} submissions already approved · ₹{approvedTotalCredit.toLocaleString("en-IN")} already credited
                  </p>
                </div>
              )}
            </motion.div>
          )}

          {/* Step 3: Confirm */}
          {step === 3 && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-3">
              <div className="rounded-2xl border-2 border-brand/40 bg-brand/5 p-5 text-center">
                <Lock className="mx-auto h-10 w-10 text-brand" />
                <h4 className="mt-3 text-base font-bold text-text-1">Confirm Results Declaration</h4>
                <p className="mt-1 text-xs text-text-3">
                  This action is irreversible. {pendingSubs.length} pending kill submissions will be
                  auto-approved and credited to users' winning wallets.
                </p>
              </div>

              <div className="rounded-xl border border-token bg-overlay p-3 space-y-1.5 text-sm">
                <Row label="Tournament" value={tournament.name} />
                <Row label="Pending to auto-approve" value={`${pendingSubs.length} submissions`} color="#F59E0B" />
                <Row label="Credit from pending" value={formatCurrency(pendingTotalCredit)} color="#10B981" />
                <Row label="Already credited" value={formatCurrency(approvedTotalCredit)} color="#94A3B8" />
                <div className="my-2 h-px bg-border-token" />
                <Row label="Total kill rewards" value={formatCurrency(totalCredit)} color="#F59E0B" />
                <Row label="Rank-based prizes" value="₹0 (disabled)" color="#94A3B8" />
              </div>

              <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-orange-400 mt-0.5" />
                <p className="text-[11px] text-orange-200/80">
                  No rank-based prizes (Rank 1/2/3) will be credited. Only kill-based rewards
                  (kills × perKill) are processed via the auto-approval of pending submissions.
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
            {step < 3 ? (
              <button
                onClick={() => setStep((step + 1) as Step)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl gradient-brand py-3 text-sm font-bold text-white transition-transform active:scale-95"
              >
                Continue
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={handleDeclare}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl gradient-gold py-3 text-sm font-bold text-white transition-transform active:scale-95"
              >
                <Trophy className="h-4 w-4" />
                Declare Results & Auto-Approve Kills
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
