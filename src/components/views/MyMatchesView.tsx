"use client";

import { useState, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
  Camera,
  X,
  Upload,
  AlertCircle,
  Hourglass,
  XCircle,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrency } from "@/lib/utils";
import type { GameMatch, GameMatchCard, KillSubmission } from "@/lib/types";
import { RoomCredentials } from "@/components/game/RoomCredentials";
import { MatchLeaderboard } from "@/components/game/MatchLeaderboard";

type TabFilter = "all" | "ongoing" | "upcoming";

export function MyMatchesView() {
  const { navigate, joinedMatchIds, leaveMatch, pushToast, editableMatchCards, killSubmissions, submitKillSubmission, user } = useAppStore();
  const [tab, setTab] = useState<TabFilter>("all");
  const [submitModalMatch, setSubmitModalMatch] = useState<{ match: GameMatch; card: GameMatchCard } | null>(null);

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
    return match.status === tab;
  });

  const handleLeave = (match: GameMatch, card: GameMatchCard) => {
    leaveMatch(match.id);
    pushToast({
      title: `Left ${match.title}`,
      description: `${card.gameName} · ${match.mode} · Entry fee ₹${match.entryFee} refunded`,
      variant: "info",
    });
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
          {(["all", "ongoing", "upcoming"] as TabFilter[]).map((t) => {
            const count =
              t === "all"
                ? joinedMatches.length
                : joinedMatches.filter(({ match }) => match.status === t).length;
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
              submissions={killSubmissions.filter((s) => s.matchId === match.id && s.userId === user?.id)}
              onSubmitKills={() => setSubmitModalMatch({ match, card })}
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

      {/* Submit Kills Modal */}
      <AnimatePresence>
        {submitModalMatch && (
          <SubmitKillsModal
            match={submitModalMatch.match}
            card={submitModalMatch.card}
            onClose={() => setSubmitModalMatch(null)}
            onSubmit={(kills, imagePreview, imageName) => {
              const r = submitKillSubmission({
                matchId: submitModalMatch.match.id,
                kills,
                imagePreview,
                imageName,
              });
              if (r.success) {
                pushToast({
                  title: "Submission Sent ✓",
                  description: `${kills} kills · reward ₹${kills * submitModalMatch.match.perKill} pending admin approval`,
                  variant: "success",
                });
                setSubmitModalMatch(null);
              } else {
                pushToast({ title: "Submission failed", description: r.error, variant: "destructive" });
              }
            }}
          />
        )}
      </AnimatePresence>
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
  submissions,
  onSubmitKills,
}: {
  match: GameMatch;
  card: GameMatchCard;
  delay: number;
  onLeave: () => void;
  navigate: (view: any, params?: any) => void;
  currentUserId?: string;
  submissions: KillSubmission[];
  onSubmitKills: () => void;
}) {
  const fillPercent = (match.slotsFilled / match.slotsTotal) * 100;
  const schedule = new Date(match.startTime);
  const dateStr = schedule.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  const timeStr = schedule.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  const isOngoing = match.status === "ongoing";
  const canSubmit = isOngoing || match.status === "completed";
  const hasPending = submissions.some((s) => s.status === "pending");
  const latestSubmission = submissions[0]; // submissions are newest-first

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
          <p className="text-sm font-bold text-text-1 truncate">
            {card.gameName} · {match.mode}
          </p>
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

        {/* Submit Kills button — available for ongoing/completed matches with perKill > 0 */}
        {canSubmit && match.perKill > 0 && (
          <div className="rounded-xl border border-brand/30 bg-brand/5 p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Crosshair className="h-3.5 w-3.5 text-brand" />
                <p className="text-xs font-bold text-text-1">Submit Your Kills</p>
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

            <button
              onClick={onSubmitKills}
              disabled={hasPending}
              className={cn(
                "flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors",
                hasPending
                  ? "cursor-not-allowed bg-overlay text-text-3"
                  : "bg-brand text-white hover:bg-brand/90",
              )}
            >
              <Camera className="h-3 w-3" />
              {hasPending ? "Awaiting Review" : latestSubmission ? "Resubmit Kills" : "Submit Kills & Screenshot"}
            </button>
            {hasPending && (
              <p className="text-center text-[9px] text-text-3">Admin will review and credit your reward</p>
            )}
          </div>
        )}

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
