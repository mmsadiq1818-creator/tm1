"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Crosshair,
  Camera,
  X,
  Upload,
  AlertCircle,
  CheckCircle2,
  Hourglass,
  XCircle,
  Clock,
  LogIn,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { GameMatch, GameMatchCard } from "@/lib/types";
import { getLiveMatchStatus } from "@/lib/gaming-adda-data";

// ============================================================
// SUBMIT KILLS BUTTON — shown under match cards
// Adaptive states based on user's relationship to the match:
//   • Not joined               → "Join to Submit" (calls joinMatch)
//   • Joined + upcoming        → "Starts Soon" (disabled)
//   • Joined + ongoing + no submission → "Submit Kills" (active)
//   • Joined + pending submission      → "Pending" (disabled)
//   • Joined + approved/rejected       → status badge + "Resubmit"
// Only renders for matches with perKill > 0.
// ============================================================
export function SubmitKillsButton({
  match,
  card,
  variant = "full",
  onJoinFromParent,
}: {
  match: GameMatch;
  card: GameMatchCard;
  variant?: "compact" | "full";
  /** Optional join handler from parent (e.g. for wallet-balance checks). If not provided, calls store.joinMatch directly. */
  onJoinFromParent?: () => void;
}) {
  const { killSubmissions, submitKillSubmission, user, pushToast, joinedMatchIds, joinMatch, wallet } = useAppStore();
  const [showModal, setShowModal] = useState(false);

  // Only render for matches that have a per-kill reward (e.g. skip Ludo)
  if (match.perKill <= 0) return null;

  const isJoined = joinedMatchIds.includes(match.id);
  const liveStatus = getLiveMatchStatus(match);
  const isLive = liveStatus === "ongoing" || liveStatus === "completed";

  // Find user's submissions for this match
  const userSubmissions = killSubmissions.filter(
    (s) => s.matchId === match.id && s.userId === user?.id,
  );
  const hasPending = userSubmissions.some((s) => s.status === "pending");
  const latestSubmission = userSubmissions[0]; // newest-first

  // Determine button state
  type ButtonState = "join" | "upcoming" | "submit" | "pending" | "resubmit";
  let buttonState: ButtonState;
  if (!isJoined) {
    buttonState = "join";
  } else if (!isLive) {
    buttonState = "upcoming";
  } else if (hasPending) {
    buttonState = "pending";
  } else if (latestSubmission) {
    buttonState = "resubmit";
  } else {
    buttonState = "submit";
  }

  const handleJoin = () => {
    if (onJoinFromParent) {
      onJoinFromParent();
      return;
    }
    // Check total balance (main + bonus) — read FRESH from store to avoid stale closure
    const currentWallet = useAppStore.getState().wallet;
    const totalBalance = currentWallet.mainBalance + currentWallet.bonusBalance;
    if (totalBalance < match.entryFee) {
      pushToast({
        title: "Insufficient balance",
        description: `Need ₹${match.entryFee} to join ${card.gameName} ${match.title}. Your balance: ₹${totalBalance}. Add money to your wallet.`,
        variant: "destructive",
      });
      return;
    }
    const result = joinMatch(match.id);
    if (result.success) {
      pushToast({
        title: `Joined ${match.title} ✓`,
        description: `${card.gameName} · ${match.mode} · Entry fee ₹${match.entryFee} deducted`,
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

  const openModal = () => {
    if (!isJoined || !isLive) return;
    setShowModal(true);
  };

  // ============ COMPACT VARIANT ============
  if (variant === "compact") {
    return (
      <>
        <div
          className={cn(
            "mt-2 rounded-lg border p-1.5",
            buttonState === "submit" || buttonState === "resubmit"
              ? "border-brand/30 bg-brand/5"
              : "border-token bg-overlay/40",
          )}
        >
          <div className="flex items-center gap-1.5">
            <Crosshair
              className={cn(
                "h-3 w-3 shrink-0",
                buttonState === "submit" || buttonState === "resubmit" ? "text-brand" : "text-text-3",
              )}
            />
            <p className="flex-1 text-[10px] font-semibold text-text-2 truncate">
              <span className="text-text-3">#{match.matchNumber}</span> ₹{match.perKill}/kill
            </p>

            {latestSubmission && (
              <span
                className={cn(
                  "rounded px-1 py-0.5 text-[8px] font-bold uppercase",
                  latestSubmission.status === "pending" && "bg-yellow-500/15 text-yellow-400",
                  latestSubmission.status === "approved" && "bg-green-500/15 text-green-400",
                  latestSubmission.status === "rejected" && "bg-red-500/15 text-red-400",
                )}
              >
                {latestSubmission.status === "pending" && <Hourglass className="inline h-2 w-2" />}
                {latestSubmission.status === "approved" && <CheckCircle2 className="inline h-2 w-2" />}
                {latestSubmission.status === "rejected" && <XCircle className="inline h-2 w-2" />}
                {" "}{latestSubmission.kills}k · ₹{latestSubmission.rewardAmount}
              </span>
            )}

            <button
              onClick={() => {
                if (buttonState === "join") handleJoin();
                else if (buttonState === "submit" || buttonState === "resubmit") openModal();
              }}
              disabled={buttonState === "upcoming" || buttonState === "pending"}
              className={cn(
                "flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold transition-colors",
                buttonState === "submit" && "bg-brand text-white hover:bg-brand/90",
                buttonState === "resubmit" && "bg-brand/80 text-white hover:bg-brand",
                buttonState === "join" && "bg-green-500/15 text-green-400 hover:bg-green-500/25",
                (buttonState === "upcoming" || buttonState === "pending") &&
                  "cursor-not-allowed bg-overlay text-text-3",
              )}
            >
              {buttonState === "join" && <LogIn className="h-2.5 w-2.5" />}
              {buttonState === "upcoming" && <Clock className="h-2.5 w-2.5" />}
              {(buttonState === "submit" || buttonState === "resubmit") && <Camera className="h-2.5 w-2.5" />}
              {buttonState === "pending" && <Hourglass className="h-2.5 w-2.5" />}
              {buttonState === "join" && "Join to Submit"}
              {buttonState === "upcoming" && "Starts Soon"}
              {buttonState === "submit" && "Submit Kills"}
              {buttonState === "pending" && "Pending"}
              {buttonState === "resubmit" && "Resubmit"}
            </button>
          </div>

          {latestSubmission?.status === "rejected" && latestSubmission.adminNote && (
            <p className="mt-1 truncate text-[9px] text-red-400">
              ⚠ {latestSubmission.adminNote}
            </p>
          )}
          {latestSubmission?.status === "approved" && (
            <p className="mt-1 text-[9px] text-green-400">
              ✓ ₹{latestSubmission.rewardAmount} credited to winning wallet
            </p>
          )}
          {buttonState === "join" && (
            <p className="mt-1 text-[9px] text-text-3">
              Join this match to submit kills & earn rewards
            </p>
          )}
          {buttonState === "upcoming" && (
            <p className="mt-1 text-[9px] text-text-3">
              Match starts soon — kills can be submitted once live
            </p>
          )}
        </div>

        <AnimatePresence>
          {showModal && (
            <SubmitKillsModal
              match={match}
              card={card}
              onClose={() => setShowModal(false)}
              onSubmit={(kills, imagePreview, imageName) => {
                const r = submitKillSubmission({
                  matchId: match.id,
                  kills,
                  imagePreview,
                  imageName,
                });
                if (r.success) {
                  pushToast({
                    title: "Submission Sent ✓",
                    description: `${kills} kills · reward ₹${kills * match.perKill} pending admin approval`,
                    variant: "success",
                  });
                  setShowModal(false);
                } else {
                  pushToast({ title: "Submission failed", description: r.error, variant: "destructive" });
                }
              }}
            />
          )}
        </AnimatePresence>
      </>
    );
  }

  // ============ FULL VARIANT (used in My Matches view) ============
  return (
    <>
      <div className="rounded-xl border border-brand/30 bg-brand/5 p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Crosshair className="h-3.5 w-3.5 text-brand" />
            <p className="text-xs font-bold text-text-1">Submit Your Kills</p>
            <span className="rounded bg-overlay px-1.5 py-0.5 text-[9px] font-bold text-text-3">
              #{match.matchNumber}
            </span>
          </div>
          <p className="text-[10px] text-text-3">
            ₹{match.perKill} × kills = <span className="font-bold text-green-400">reward</span>
          </p>
        </div>

        {/* Submission status badges */}
        {latestSubmission && (
          <div className="rounded-lg bg-overlay/60 p-2 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-text-3">Last submission:</span>
              <span className="font-mono font-bold text-text-1">{latestSubmission.kills} kills</span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-text-3">Reward:</span>
              <span className="font-mono font-bold text-green-400">₹{latestSubmission.rewardAmount}</span>
            </div>
            <div className="flex items-center gap-1.5 pt-1">
              {latestSubmission.status === "pending" && (
                <span className="flex items-center gap-1 rounded-md bg-yellow-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-yellow-400">
                  <Hourglass className="h-2.5 w-2.5" /> Pending review
                </span>
              )}
              {latestSubmission.status === "approved" && (
                <span className="flex items-center gap-1 rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-green-400">
                  <CheckCircle2 className="h-2.5 w-2.5" /> Approved · ₹{latestSubmission.rewardAmount} credited
                </span>
              )}
              {latestSubmission.status === "rejected" && (
                <span className="flex items-center gap-1 rounded-md bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-red-400">
                  <XCircle className="h-2.5 w-2.5" /> Rejected
                  {latestSubmission.adminNote && <span className="ml-1 normal-case font-normal">— {latestSubmission.adminNote}</span>}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Adaptive button for full variant */}
        {buttonState === "upcoming" ? (
          <div className="flex items-center justify-center gap-1.5 rounded-lg bg-overlay py-2 text-xs font-medium text-text-3">
            <Clock className="h-3 w-3" />
            Match starts soon — submit kills once live
          </div>
        ) : buttonState === "pending" ? (
          <div className="flex items-center justify-center gap-1.5 rounded-lg bg-yellow-500/10 py-2 text-xs font-bold text-yellow-400">
            <Hourglass className="h-3 w-3" />
            Awaiting admin review
          </div>
        ) : (
          <button
            onClick={openModal}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand py-2 text-xs font-bold text-white transition-colors hover:bg-brand/90"
          >
            <Camera className="h-3 w-3" />
            {latestSubmission ? "Resubmit Kills" : "Submit Kills & Screenshot"}
          </button>
        )}
        {buttonState === "pending" && (
          <p className="text-center text-[9px] text-text-3">Admin will review and credit your reward</p>
        )}
      </div>

      <AnimatePresence>
        {showModal && (
          <SubmitKillsModal
            match={match}
            card={card}
            onClose={() => setShowModal(false)}
            onSubmit={(kills, imagePreview, imageName) => {
              const r = submitKillSubmission({
                matchId: match.id,
                kills,
                imagePreview,
                imageName,
              });
              if (r.success) {
                pushToast({
                  title: "Submission Sent ✓",
                  description: `${kills} kills · reward ₹${kills * match.perKill} pending admin approval`,
                  variant: "success",
                });
                setShowModal(false);
              } else {
                pushToast({ title: "Submission failed", description: r.error, variant: "destructive" });
              }
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

// ============================================================
// SUBMIT KILLS MODAL — dropdown kill count + image upload
// ============================================================
function SubmitKillsModal({
  match,
  card,
  onClose,
  onSubmit,
}: {
  match: GameMatch;
  card: GameMatchCard;
  onClose: () => void;
  onSubmit: (kills: number, imagePreview: string, imageName?: string) => void;
}) {
  const [kills, setKills] = useState<number>(0);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [imageName, setImageName] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const KILL_OPTIONS = Array.from({ length: 21 }, (_, i) => i); // 0..20

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please upload an image file (PNG, JPG, WEBP)");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError("Image must be under 3 MB");
      return;
    }
    setError("");
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
      setImageName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const rewardAmount = kills * match.perKill;
  const canSubmit = !!imagePreview && !error;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-token bg-base shadow-2xl"
      >
        {/* Header */}
        <div
          className="flex items-center gap-2 p-3 sticky top-0 z-10"
          style={{ background: `linear-gradient(135deg, ${card.primaryColor}30 0%, transparent 100%)`, backdropFilter: "blur(8px)" }}
        >
          <span className="text-lg">{card.icon}</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-text-1">Submit Your Kills</p>
            <p className="text-[11px] text-text-3 truncate">
              {card.gameName} · {match.mode} · {match.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md bg-overlay text-text-2 hover:text-text-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Per-kill info banner */}
          <div className="flex items-center justify-between rounded-xl border border-blue-500/30 bg-blue-500/5 p-2.5">
            <div className="flex items-center gap-2">
              <Crosshair className="h-4 w-4 text-blue-400" />
              <div>
                <p className="text-[10px] uppercase tracking-wide text-text-3">Per-kill rate</p>
                <p className="text-sm font-bold text-blue-400">₹{match.perKill} / kill</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wide text-text-3">Your reward</p>
              <p className="font-mono text-lg font-bold text-green-400">₹{rewardAmount}</p>
            </div>
          </div>

          {/* Kill count selector */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wide text-text-2">
              Number of Kills
            </label>
            <p className="mt-0.5 text-[10px] text-text-3">
              Select how many kills you got in this match
            </p>
            <div className="mt-2 grid grid-cols-7 gap-1.5">
              {KILL_OPTIONS.map((k) => (
                <button
                  key={k}
                  onClick={() => setKills(k)}
                  className={cn(
                    "aspect-square rounded-lg border text-sm font-bold transition-all",
                    kills === k
                      ? "border-brand bg-brand text-white scale-105"
                      : "border-token bg-overlay text-text-2 hover:border-brand/40 hover:text-text-1",
                  )}
                >
                  {k}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[10px] text-text-3">
              Got more than 20? Pick 20 and add a note in your screenshot.
            </p>
          </div>

          {/* Screenshot upload */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wide text-text-2">
              Stats Screenshot <span className="text-red-400">*</span>
            </label>
            <p className="mt-0.5 text-[10px] text-text-3">
              Upload the in-game results screen showing your kills
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileInput}
              className="hidden"
            />
            {!imagePreview ? (
              <button
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={cn(
                  "mt-2 flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 transition-colors",
                  isDragging ? "border-brand bg-brand/10" : "border-token bg-overlay/50 hover:border-brand/40",
                )}
              >
                <Upload className="h-7 w-7 text-text-3" />
                <p className="text-xs font-semibold text-text-2">
                  Tap to upload or drag &amp; drop
                </p>
                <p className="text-[10px] text-text-3">PNG, JPG, WEBP · max 3 MB</p>
              </button>
            ) : (
              <div className="mt-2 relative rounded-xl overflow-hidden border border-token">
                <img src={imagePreview} alt="Kill proof" className="w-full max-h-60 object-contain bg-black" />
                <button
                  onClick={() => { setImagePreview(""); setImageName(""); }}
                  className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-md bg-black/70 text-white hover:bg-red-500/80"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                  <p className="truncate text-[10px] text-white/90">{imageName}</p>
                </div>
              </div>
            )}
            {error && (
              <p className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-red-400">
                <AlertCircle className="h-3 w-3" /> {error}
              </p>
            )}
          </div>

          {/* Reward preview */}
          <div className="rounded-xl border border-green-500/30 bg-green-500/5 p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-wide text-text-3">Calculation</p>
                <p className="text-xs font-mono text-text-2">
                  {kills} kills × ₹{match.perKill} = <span className="font-bold text-green-400">₹{rewardAmount}</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wide text-text-3">You'll receive</p>
                <p className="font-mono text-xl font-bold text-green-400">₹{rewardAmount}</p>
              </div>
            </div>
            <p className="mt-1.5 text-[9px] text-text-3">
              Reward credits to your <span className="font-semibold text-green-400">Winning Wallet</span> after admin approval
            </p>
          </div>

          {/* Submit */}
          <button
            onClick={() => canSubmit && onSubmit(kills, imagePreview, imageName)}
            disabled={!canSubmit}
            className={cn(
              "flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition-all",
              canSubmit
                ? "gradient-green text-white active:scale-95"
                : "cursor-not-allowed bg-overlay text-text-3",
            )}
          >
            <CheckCircle2 className="h-4 w-4" />
            Submit {kills} {kills === 1 ? "Kill" : "Kills"} · Claim ₹{rewardAmount}
          </button>
          {!imagePreview && (
            <p className="text-center text-[10px] text-text-3">Screenshot required to submit</p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
