"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Trophy,
  Crosshair,
  Users,
  Calendar,
  Clock,
  Gamepad2,
  Share2,
  Bomb,
  Camera,
  CheckCircle2,
  XCircle,
  Hourglass,
  Image as ImageIcon,
  X,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { findMatchById, getLiveMatchStatus } from "@/lib/gaming-adda-data";
import { cn, formatCurrency, initials, relativeTime } from "@/lib/utils";
import type { GameMatch, GameMatchCard, KillSubmission } from "@/lib/types";
import { useNow } from "@/lib/useNow";

export function MatchResultsView() {
  const { navigate, navParams, editableMatchCards, killSubmissions } = useAppStore();
  useNow(30000);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(navParams.matchId || null);

  const selectedMatch = useMemo(() => {
    if (!selectedMatchId) return null;
    return findMatchById(selectedMatchId, editableMatchCards);
  }, [selectedMatchId, editableMatchCards]);

  // Find all completed/ongoing matches that have kill submissions
  const completedMatches = useMemo(() => {
    const result: { match: GameMatch; card: GameMatchCard; submissionCount: number }[] = [];
    editableMatchCards.forEach((card) => {
      card.matches.forEach((match) => {
        const status = getLiveMatchStatus(match);
        if (status === "ongoing" || status === "completed") {
          const submissions = killSubmissions.filter((s) => s.matchId === match.id);
          if (submissions.length > 0) {
            result.push({ match, card, submissionCount: submissions.length });
          }
        }
      });
    });
    return result;
  }, [editableMatchCards, killSubmissions]);

  if (selectedMatch && selectedMatch.match) {
    return (
      <MatchResultsDetail
        match={selectedMatch.match}
        card={selectedMatch.card}
        onBack={() => setSelectedMatchId(null)}
        navigate={navigate}
      />
    );
  }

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
          <p className="text-[11px] text-text-3">
            {completedMatches.length} matches with kill submissions
          </p>
        </div>
      </div>

      {completedMatches.length === 0 ? (
        <div className="rounded-2xl border border-token bg-raised py-16 text-center">
          <Trophy className="mx-auto h-12 w-12 text-text-3" />
          <p className="mt-4 text-sm font-medium text-text-2">No results yet</p>
          <p className="mt-1 text-xs text-text-3">
            Results appear here once users submit their kills and admin approves them
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {completedMatches.map(({ match, card, submissionCount }, idx) => {
            const status = getLiveMatchStatus(match);
            return (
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
                    {status === "ongoing" ? (
                      <span className="flex items-center gap-1 rounded-md bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-red-400">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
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
                      <Crosshair className="h-3 w-3 text-blue-400" />
                      ₹{match.perKill}/kill
                    </span>
                    <span className="flex items-center gap-1">
                      <Camera className="h-3 w-3" />
                      {submissionCount} submissions
                    </span>
                    <span className="ml-auto text-brand font-semibold">View Results →</span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================
// MATCH RESULTS DETAIL — shows kill submissions with screenshots
// ============================================================
function MatchResultsDetail({
  match,
  card,
  onBack,
  navigate,
}: {
  match: GameMatch;
  card: GameMatchCard;
  onBack: () => void;
  navigate: (view: any) => void;
}) {
  const { killSubmissions, pushToast } = useAppStore();
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Get all submissions for this match, sorted by kills (descending)
  const submissions = useMemo(() => {
    return killSubmissions
      .filter((s) => s.matchId === match.id)
      .sort((a, b) => b.kills - a.kills);
  }, [killSubmissions, match.id]);

  const approvedSubmissions = submissions.filter((s) => s.status === "approved");
  const pendingSubmissions = submissions.filter((s) => s.status === "pending");
  const rejectedSubmissions = submissions.filter((s) => s.status === "rejected");
  const totalKills = approvedSubmissions.reduce((s, x) => s + x.kills, 0);
  const totalCredited = approvedSubmissions.reduce((s, x) => s + x.rewardAmount, 0);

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
          <InfoCell icon={Crosshair} label="Per Kill" value={match.perKill > 0 ? `₹${match.perKill}` : "—"} color="#3B82F6" />
          <InfoCell icon={Camera} label="Submissions" value={submissions.length.toString()} color="#7C3AED" />
          <InfoCell icon={CheckCircle2} label="Approved" value={approvedSubmissions.length.toString()} color="#10B981" />
          <InfoCell icon={Trophy} label="Total Paid" value={formatCurrency(totalCredited)} color="#F59E0B" />
        </div>
      </div>

      {/* Summary */}
      <div className="rounded-xl border border-token bg-raised p-3">
        <p className="text-[11px] text-text-3">
          Results are based on user-submitted kill counts + screenshots. Each approved submission
          credits <span className="font-bold text-green-400">kills × ₹{match.perKill}</span> to the
          user's winning wallet automatically.
        </p>
        <div className="mt-2 flex gap-3 text-[11px]">
          <span className="flex items-center gap-1 text-green-400">
            <CheckCircle2 className="h-3 w-3" /> {approvedSubmissions.length} approved
          </span>
          {pendingSubmissions.length > 0 && (
            <span className="flex items-center gap-1 text-yellow-400">
              <Hourglass className="h-3 w-3" /> {pendingSubmissions.length} pending
            </span>
          )}
          {rejectedSubmissions.length > 0 && (
            <span className="flex items-center gap-1 text-red-400">
              <XCircle className="h-3 w-3" /> {rejectedSubmissions.length} rejected
            </span>
          )}
        </div>
      </div>

      {/* Kill submissions list (sorted by kills, highest first) */}
      {submissions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-token bg-raised py-12 text-center">
          <Camera className="mx-auto h-10 w-10 text-text-3" />
          <p className="mt-3 text-sm font-semibold text-text-2">No kill submissions yet</p>
          <p className="mt-1 text-xs text-text-3">
            Users need to submit their kills + screenshot from My Matches
          </p>
        </div>
      ) : (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-text-1">
            <Crosshair className="h-4 w-4 text-blue-400" />
            Kill Submissions ({submissions.length})
          </h3>
          <div className="space-y-2">
            {submissions.map((sub, idx) => (
              <SubmissionRow
                key={sub.id}
                submission={sub}
                rank={idx + 1}
                perKill={match.perKill}
                onImageClick={() => setLightboxImage(sub.imagePreview)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => navigate("home")}
          className="flex-1 rounded-xl gradient-brand py-3 text-sm font-bold text-white"
        >
          Back to Home
        </button>
      </div>

      {/* Image lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
        >
          <button
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Kill proof full size"
            className="max-w-full max-h-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

// ============================================================
// SUBMISSION ROW — shows one user's kill submission with screenshot
// ============================================================
function SubmissionRow({
  submission,
  rank,
  perKill,
  onImageClick,
}: {
  submission: KillSubmission;
  rank: number;
  perKill: number;
  onImageClick: () => void;
}) {
  const statusMeta = {
    approved: { color: "#10B981", bg: "bg-green-500/15", text: "text-green-400", icon: CheckCircle2, label: "Approved" },
    pending: { color: "#F59E0B", bg: "bg-yellow-500/15", text: "text-yellow-400", icon: Hourglass, label: "Pending" },
    rejected: { color: "#EF4444", bg: "bg-red-500/15", text: "text-red-400", icon: XCircle, label: "Rejected" },
  };
  const meta = statusMeta[submission.status];
  const StatusIcon = meta.icon;

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: rank * 0.03 }}
      className={cn(
        "overflow-hidden rounded-xl border bg-raised",
        submission.status === "approved" ? "border-green-500/20" :
        submission.status === "pending" ? "border-yellow-500/20" :
        "border-red-500/20",
      )}
    >
      {/* Main row */}
      <div className="flex items-center gap-3 p-3">
        {/* Rank by kills */}
        <div
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
            rank === 1 && "bg-yellow-500/15 text-yellow-400",
            rank === 2 && "bg-slate-400/15 text-slate-300",
            rank === 3 && "bg-orange-600/15 text-orange-400",
            rank > 3 && "bg-overlay text-text-3",
          )}
        >
          #{rank}
        </div>

        {/* Avatar */}
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/15 text-[10px] font-bold text-brand">
          {submission.userAvatar || submission.userName.charAt(0)}
        </div>

        {/* Name + status */}
        <div className="flex-1 min-w-0">
          <p className="truncate text-sm font-semibold text-text-1">
            {submission.userName}
          </p>
          <div className="flex items-center gap-1.5">
            <span className={cn("flex items-center gap-0.5 rounded px-1 py-0.5 text-[8px] font-bold uppercase", meta.bg, meta.text)}>
              <StatusIcon className="h-2 w-2" />
              {meta.label}
            </span>
            <span className="text-[9px] text-text-3">
              {relativeTime(submission.submittedAt)}
            </span>
          </div>
        </div>

        {/* Kills */}
        <div className="text-center shrink-0">
          <p className="font-mono text-lg font-bold text-blue-400">{submission.kills}</p>
          <p className="text-[8px] uppercase text-text-3">kills</p>
        </div>

        {/* Reward */}
        <div className="text-right shrink-0 min-w-[60px]">
          <p className={cn("font-mono text-sm font-bold", submission.status === "approved" ? "text-green-400" : "text-text-3")}>
            {submission.status === "approved" ? "+" : ""}₹{submission.rewardAmount}
          </p>
          <p className="text-[8px] text-text-3">{submission.kills} × ₹{perKill}</p>
        </div>
      </div>

      {/* Screenshot thumbnail */}
      <button
        onClick={onImageClick}
        className="relative block w-full border-t border-token"
      >
        <img
          src={submission.imagePreview}
          alt={`${submission.userName} kill proof`}
          className="w-full max-h-40 object-cover cursor-zoom-in"
        />
        <div className="absolute bottom-1 right-1 flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[9px] text-white">
          <ImageIcon className="h-2.5 w-2.5" />
          {submission.imageName || "screenshot"}
        </div>
        <div className="absolute top-1 left-1 flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[9px] text-white">
          <Camera className="h-2.5 w-2.5" />
          View Full
        </div>
      </button>

      {/* Rejection reason */}
      {submission.status === "rejected" && submission.adminNote && (
        <div className="border-t border-token bg-red-500/5 px-3 py-1.5">
          <p className="text-[10px] text-red-400">⚠ {submission.adminNote}</p>
        </div>
      )}

      {/* Approved credit confirmation */}
      {submission.status === "approved" && submission.transactionId && (
        <div className="border-t border-token bg-green-500/5 px-3 py-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1 text-[10px] text-green-400">
            <CheckCircle2 className="h-2.5 w-2.5" />
            ₹{submission.rewardAmount} credited to winning wallet
          </span>
          <span className="font-mono text-[9px] text-text-3">
            tx: {submission.transactionId.slice(0, 16)}…
          </span>
        </div>
      )}
    </motion.div>
  );
}

function InfoCell({ icon: Icon, label, value, color }: { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; label: string; value: string; color: string }) {
  return (
    <div>
      <div className="flex items-center gap-1">
        <Icon className="h-2.5 w-2.5" style={{ color }} />
        <span className="text-[8px] uppercase tracking-wide text-text-3">{label}</span>
      </div>
      <p className="mt-0.5 font-mono text-sm font-bold" style={{ color }}>{value}</p>
    </div>
  );
}
