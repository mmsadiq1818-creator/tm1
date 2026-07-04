"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Trophy,
  Users,
  Crosshair,
  Calendar,
  Clock,
  IndianRupee,
  MapPin,
  Gamepad2,
  Crown,
  Lock,
  CheckCircle2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrency } from "@/lib/utils";
import { getLiveMatchStatus, shouldShowRoomCredentials, getRoomCredentials } from "@/lib/gaming-adda-data";
import { RoomCredentials } from "@/components/game/RoomCredentials";
import { JoinedUsersList } from "@/components/game/JoinedUsersList";

type DetailTab = "description" | "joined";

export function MatchDetailView() {
  const { navigate, navParams, editableMatchCards, joinMatch, pushToast, wallet, joinedMatchIds, user, killSubmissions } = useAppStore();
  const [tab, setTab] = useState<DetailTab>("description");

  const matchId = navParams?.matchId;

  // Find the match + card
  const { match: foundMatch, card: foundCard } = useMemo(() => {
    for (const c of editableMatchCards) {
      const m = c.matches.find((mm) => mm.id === matchId);
      if (m) return { match: m, card: c };
    }
    return { match: null, card: null };
  }, [editableMatchCards, matchId]);

  if (!foundMatch || !foundCard) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm text-text-2">Match not found.</p>
        <button onClick={() => navigate("home")} className="mt-3 text-brand">Go home</button>
      </div>
    );
  }

  const match = foundMatch;
  const card = foundCard;
  const isJoined = joinedMatchIds.includes(match.id);
  const liveStatus = getLiveMatchStatus(match);
  const isOngoing = liveStatus === "ongoing";
  const isCompleted = liveStatus === "completed";
  const schedule = new Date(match.startTime);
  const dateStr = schedule.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = schedule.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  const fillPercent = (match.slotsFilled / match.slotsTotal) * 100;

  // Kill submissions for results
  const matchSubs = killSubmissions
    .filter((s) => s.matchId === match.id && s.status === "approved")
    .sort((a, b) => b.kills - a.kills);

  const handleJoin = () => {
    const currentWallet = useAppStore.getState().wallet;
    const currentUser = useAppStore.getState().user;
    // Game restriction
    if (currentUser?.selectedGame && card.gameSlug !== currentUser.selectedGame) {
      const userGame = useAppStore.getState().games.find((g) => g.slug === currentUser.selectedGame);
      pushToast({
        title: "Game not allowed",
        description: `You can only join ${userGame?.name || "your selected game"} matches.`,
        variant: "destructive",
      });
      return;
    }
    const totalBalance = currentWallet.mainBalance + currentWallet.bonusBalance + currentWallet.winningBalance;
    if (totalBalance < match.entryFee) {
      pushToast({
        title: "Insufficient balance",
        description: `Need ₹${match.entryFee}. Your total balance: ₹${totalBalance}.`,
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
      pushToast({ title: "Could not join", description: result.error, variant: "destructive" });
    }
  };

  return (
    <div className="fade-in pb-24">
      {/* Back button */}
      <div className="mb-3 flex items-center gap-3">
        <button
          onClick={() => navigate("home")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-text-1">{card.gameName} · {match.mode}</h1>
          <p className="text-[11px] text-text-3">Match Details</p>
        </div>
      </div>

      {/* Hero banner */}
      {match.mode === "Solo" && (
        <div className="relative overflow-hidden rounded-2xl">
          <img
            src="/solo-match-banner.png"
            alt="Solo Tournament"
            className="h-48 w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
            <div>
              <p className="text-lg font-bold text-white drop-shadow">{match.title}</p>
              <p className="text-[11px] text-white/80">#{match.matchNumber} · {card.gameName}</p>
            </div>
            {isOngoing ? (
              <span className="flex items-center gap-1 rounded-md bg-red-500/90 px-2 py-1 text-[9px] font-bold uppercase text-white">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                </span>
                LIVE
              </span>
            ) : isCompleted ? (
              <span className="rounded-md bg-slate-500/90 px-2 py-1 text-[9px] font-bold uppercase text-white">Completed</span>
            ) : (
              <span className="rounded-md bg-green-500/90 px-2 py-1 text-[9px] font-bold uppercase text-white">Upcoming</span>
            )}
          </div>
        </div>
      )}

      {/* Non-Solo header */}
      {match.mode !== "Solo" && (
        <div
          className="rounded-2xl border p-4"
          style={{
            borderColor: `${card.primaryColor}40`,
            background: `linear-gradient(135deg, ${card.primaryColor}15 0%, transparent 100%)`,
          }}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-lg font-bold text-text-1">{match.title}</p>
              <p className="text-[11px] text-text-3">#{match.matchNumber} · {card.gameName} · {match.mode}</p>
            </div>
            {isOngoing ? (
              <span className="flex items-center gap-1 rounded-md bg-red-500/15 px-2 py-1 text-[9px] font-bold uppercase text-red-400">LIVE</span>
            ) : isCompleted ? (
              <span className="rounded-md bg-slate-500/15 px-2 py-1 text-[9px] font-bold uppercase text-slate-400">Completed</span>
            ) : (
              <span className="rounded-md bg-green-500/15 px-2 py-1 text-[9px] font-bold uppercase text-green-400">Upcoming</span>
            )}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="mt-4 flex gap-1 rounded-xl border border-token bg-overlay p-1">
        <button
          onClick={() => setTab("description")}
          className={cn(
            "flex-1 rounded-lg py-2 text-xs font-bold transition-colors",
            tab === "description" ? "bg-brand text-white" : "text-text-2 hover:text-text-1",
          )}
        >
          DESCRIPTION
        </button>
        <button
          onClick={() => setTab("joined")}
          className={cn(
            "flex-1 rounded-lg py-2 text-xs font-bold transition-colors",
            tab === "joined" ? "bg-brand text-white" : "text-text-2 hover:text-text-1",
          )}
        >
          JOINED MEMBER ({match.joinedUsers?.length || 0})
        </button>
      </div>

      {/* Tab content */}
      {tab === "description" ? (
        <motion.div
          key="desc"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 space-y-4"
        >
          {/* Match Info */}
          <div className="rounded-2xl border border-token bg-raised p-4">
            <h3 className="text-sm font-bold text-text-1 mb-3">Match Information</h3>
            <div className="grid grid-cols-2 gap-3">
              <InfoRow icon={Gamepad2} label="Game" value={card.gameName} />
              <InfoRow icon={Users} label="Team" value={match.mode} />
              <InfoRow icon={IndianRupee} label="Entry Fee" value={`₹${match.entryFee}`} />
              <InfoRow icon={MapPin} label="Map" value={match.map} />
              <InfoRow icon={Calendar} label="Schedule" value={dateStr} />
              <InfoRow icon={Clock} label="Time" value={timeStr} />
              <InfoRow icon={Trophy} label="Winning Prize" value={`₹${match.prizePool.toLocaleString("en-IN")}`} highlight="gold" />
              <InfoRow icon={Crosshair} label="Per Kill" value={match.perKill > 0 ? `₹${match.perKill}` : "—"} highlight="blue" />
            </div>
            {/* Slots progress */}
            <div className="mt-3">
              <div className="flex items-center justify-between text-[10px] mb-1">
                <span className="text-text-2">Slots: {match.slotsFilled}/{match.slotsTotal}</span>
                <span className="text-text-3">{match.slotsTotal - match.slotsFilled} left</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-overlay">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${fillPercent}%`,
                    backgroundColor: fillPercent >= 80 ? "#EF4444" : fillPercent >= 50 ? "#F59E0B" : card.primaryColor,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Room credentials (if joined + visible) */}
          {isJoined && (
            <RoomCredentials match={match} />
          )}

          {/* Price Details */}
          <div className="rounded-2xl border border-token bg-raised p-4">
            <h3 className="text-sm font-bold text-text-1 mb-3">Price Details</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-text-3">Winning Prize</span>
                <span className="font-mono font-bold text-gold">₹{match.prizePool.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-3">Per Kill Reward</span>
                <span className="font-mono font-bold text-blue-400">{match.perKill > 0 ? `₹${match.perKill}` : "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-3">Entry Fee</span>
                <span className="font-mono font-bold text-text-1">₹{match.entryFee}</span>
              </div>
            </div>
          </div>

          {/* About this Match */}
          <div className="rounded-2xl border border-token bg-raised p-4">
            <h3 className="text-sm font-bold text-text-1 mb-2">About this Match</h3>
            <p className="text-[11px] leading-relaxed text-text-2">
              {card.gameName} — {match.mode} · {match.map}. Compete in a single-round tournament for a prize pool of
              ₹{match.prizePool.toLocaleString("en-IN")}. {match.perKill > 0 ? `Earn ₹${match.perKill} per kill credited to your winning wallet after admin review.` : "No per-kill rewards for this mode."}
            </p>
          </div>

          {/* Joining Instructions */}
          <div className="rounded-2xl border border-token bg-raised p-4">
            <h3 className="text-sm font-bold text-text-1 mb-2">Joining Instructions</h3>
            <ul className="space-y-1.5 text-[11px] text-text-2">
              <li>• Enter your correct {card.gameName} in-game name when registering.</li>
              <li>• Use only one in-game account — multiple accounts are prohibited.</li>
              <li>• Room ID & Password will be shared 5–10 minutes before match start.</li>
              <li>• Join the custom room on time — late joiners will be disqualified.</li>
              <li>• Keep in-game recording ON for dispute resolution.</li>
            </ul>
          </div>

          {/* Eligibility Rules */}
          <div className="rounded-2xl border border-token bg-raised p-4">
            <h3 className="text-sm font-bold text-text-1 mb-2">Eligibility Rules</h3>
            <ul className="space-y-1.5 text-[11px] text-text-2">
              <li>• Only players with Level 40+ IDs are eligible to participate.</li>
              <li>• BR career headshot rate must not exceed 70%.</li>
              <li>• A minimum of 50 matches are required on your account.</li>
              <li>• Match must be played on a smartphone/tablet — emulators are prohibited.</li>
            </ul>
          </div>

          {/* Prohibited Behavior */}
          <div className="rounded-2xl border border-token bg-raised p-4">
            <h3 className="text-sm font-bold text-text-1 mb-2">Prohibited Behavior</h3>
            <ul className="space-y-1.5 text-[11px] text-text-2">
              <li>• Using aimbots, no-recoil apps, or any third-party tools is strictly banned.</li>
              <li>• Teaming with opponents for unfair advantage is prohibited.</li>
              <li>• Adding unregistered players to eliminate them for kills is banned.</li>
              <li>• Exploiting game bugs or glitches will result in immediate disqualification.</li>
            </ul>
          </div>

          {/* Important Notes */}
          <div className="rounded-2xl border border-token bg-raised p-4">
            <h3 className="text-sm font-bold text-text-1 mb-2">Important Notes</h3>
            <ul className="space-y-1.5 text-[11px] text-text-2">
              <li>• Results will be generated within 1 to 1.5 hours after match time.</li>
              <li>• Refunds will not be provided for missed matches.</li>
              <li>• Once joined, your registration cannot be canceled.</li>
              <li>• Always start mobile screen recording before joining the match.</li>
              <li>• TournamentHub reserves the right to modify prizes, rules & regulations.</li>
            </ul>
          </div>
        </motion.div>
      ) : (
        /* JOINED MEMBER tab */
        <motion.div
          key="joined"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 space-y-4"
        >
          {/* Room credentials (if joined + visible) */}
          {isJoined && (
            <RoomCredentials match={match} />
          )}

          {/* Joined players list */}
          <div>
            <h3 className="mb-2 text-sm font-bold text-text-1">
              Joined Players ({match.joinedUsers?.length || 0}/{match.slotsTotal})
            </h3>
            <JoinedUsersList
              users={match.joinedUsers || []}
              maxSlots={match.slotsTotal}
              currentUserId={user?.id}
              variant="full"
            />
          </div>

          {/* Results (if completed) */}
          {isCompleted && matchSubs.length > 0 && (
            <div className="rounded-2xl border border-token bg-raised p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-1 mb-3">
                <Trophy className="h-4 w-4 text-gold" />
                Match Results — Kill Distribution
              </h3>
              {/* Table header */}
              <div className="grid grid-cols-12 gap-2 border-b border-token pb-1.5 text-[9px] font-bold uppercase tracking-wide text-text-3">
                <div className="col-span-1">#</div>
                <div className="col-span-5">Player</div>
                <div className="col-span-2 text-center">Kills</div>
                <div className="col-span-4 text-right">Prize Won</div>
              </div>
              {/* Rows */}
              <div className="mt-1 space-y-1">
                {matchSubs.map((sub, idx) => {
                  const isMe = sub.userId === user?.id;
                  const isFirst = idx === 0;
                  return (
                    <div
                      key={sub.id}
                      className={cn(
                        "grid grid-cols-12 gap-2 items-center rounded-lg px-2 py-2 text-[11px]",
                        isMe ? "bg-brand/10 border border-brand/20" : "bg-overlay/30",
                      )}
                    >
                      <div className="col-span-1">
                        {isFirst ? <Crown className="h-3 w-3 text-gold" /> : <span className="font-mono text-text-3">#{idx + 1}</span>}
                      </div>
                      <div className="col-span-5 flex items-center gap-1.5 min-w-0">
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
                      <div className="col-span-2 text-center font-mono font-bold text-blue-400">{sub.kills}</div>
                      <div className="col-span-4 text-right font-mono font-bold text-green-400">+₹{sub.rewardAmount}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* Bottom JOIN button (fixed) */}
      {!isCompleted && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-token bg-base/95 backdrop-blur-lg md:bottom-0">
          <div className="mx-auto max-w-7xl px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                {isJoined ? (
                  <p className="text-sm font-bold text-green-400">✓ You're registered</p>
                ) : (
                  <p className="text-sm font-bold text-text-1">Entry Fee: ₹{match.entryFee}</p>
                )}
                <p className="text-[10px] text-text-3">
                  {isOngoing ? "Match in progress" : `${match.slotsTotal - match.slotsFilled} slots remaining`}
                </p>
              </div>
              {isJoined ? (
                <div className="flex items-center gap-2 rounded-xl bg-green-500/15 px-6 py-3 text-sm font-bold text-green-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Joined
                </div>
              ) : (
                <button
                  onClick={handleJoin}
                  disabled={match.slotsFilled >= match.slotsTotal}
                  className="flex items-center gap-2 rounded-xl gradient-brand px-8 py-3 text-sm font-bold text-white transition-transform active:scale-95 disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" />
                  JOIN NOW · ₹{match.entryFee}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
  highlight,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  highlight?: "gold" | "blue";
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon className={cn("h-3.5 w-3.5 shrink-0", highlight === "gold" ? "text-gold" : highlight === "blue" ? "text-blue-400" : "text-text-3")} />
      <div className="min-w-0">
        <p className="text-[9px] uppercase tracking-wide text-text-3">{label}</p>
        <p className={cn("text-xs font-semibold truncate", highlight === "gold" ? "text-gold" : highlight === "blue" ? "text-blue-400" : "text-text-1")}>
          {value}
        </p>
      </div>
    </div>
  );
}
