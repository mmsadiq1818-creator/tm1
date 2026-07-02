"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  Save,
  Crosshair,
  IndianRupee,
  Trophy,
  Users,
  Lock,
  Plus,
  Trash2,
  X,
  Gamepad2,
  Key,
  Eye,
  EyeOff,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn} from "@/lib/utils";
import type { GameMatch, GameMatchCard } from "@/lib/types";
import { JoinedUsersList } from "@/components/game/JoinedUsersList";
import { useNow } from "@/lib/useNow";

const MODE_OPTIONS = ["Solo", "Duo", "Squad", "CS 1V1", "CS 2V2", "Lone Wolf", "1V1", "4P"];

export function AdminMatchPricingView() {
  const { editableMatchCards, updateMatchPricing, updateRoomCredentials, createNewMatch, deleteMatch, navigate, pushToast, user } = useAppStore();
  useNow(15000); // re-render every 15s for real-time slot updates
  const [creatingForCard, setCreatingForCard] = useState<string | null>(null);

  const handleSave = (matchId: string, entryFee: number, perKill: number, prizePool: number, matchTitle: string) => {
    if (entryFee < 0 || perKill < 0 || prizePool < 0) {
      pushToast({ title: "Invalid values", description: "Prices cannot be negative", variant: "destructive" });
      return;
    }
    updateMatchPricing(matchId, entryFee, perKill, prizePool);
    pushToast({
      title: "Match Pricing Updated ✓",
      description: `${matchTitle} — Entry ₹${entryFee} · Per Kill ₹${perKill} · Prize ₹${prizePool}`,
      variant: "success",
    });
  };

  const handleSaveRoom = (matchId: string, roomId: string, roomPassword: string, matchTitle: string) => {
    updateRoomCredentials(matchId, roomId, roomPassword);
    pushToast({
      title: "Room Credentials Saved ✓",
      description: `${matchTitle} — Room ID: ${roomId} · Password: ${roomPassword}`,
      variant: "success",
    });
  };

  const handleDelete = (matchId: string, matchTitle: string) => {
    deleteMatch(matchId);
    pushToast({
      title: "Match Deleted",
      description: `${matchTitle} has been removed from the match list`,
      variant: "info",
    });
  };

  const handleCreate = (cardId: string, data: { mode: string; map: string; entryFee: number; perKill: number; slotsTotal: number; startTime: string; prizePool?: number; roomId?: string; roomPassword?: string; matchName?: string }) => {
    createNewMatch(cardId, data);
    pushToast({
      title: "Match Created ✓",
      description: `${data.matchName || data.mode} — ${data.map} · Entry ₹${data.entryFee} · Per Kill ₹${data.perKill} · Prize ₹${data.prizePool || 'auto'} · ${data.slotsTotal} slots${data.roomId ? ' · Room set' : ''}`,
      variant: "success",
    });
    setCreatingForCard(null);
  };

  return (
    <div className="space-y-4 fade-in pb-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("admin-dashboard")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-text-1">Match Pricing</h1>
          <p className="text-[11px] text-text-3">Set entry fee, per-kill price, create & delete matches</p>
        </div>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-2 rounded-xl border border-orange-500/30 bg-orange-500/5 p-3">
        <Lock className="h-4 w-4 shrink-0 text-orange-400 mt-0.5" />
        <div>
          <p className="text-xs font-semibold text-orange-300">Admin & Super Admin Only</p>
          <p className="mt-0.5 text-[11px] text-orange-200/80">
            Changes apply instantly. Prize pool auto-calculated as entry fee × slots × 0.9 (10% commission).
          </p>
        </div>
      </div>

      {/* Match pricing cards per game */}
      {editableMatchCards.map((card, cardIdx) => (
        <div key={card.id}>
          <GamePricingSection
            card={card}
            cardIdx={cardIdx}
            onSave={handleSave}
            onSaveRoom={handleSaveRoom}
            onDelete={handleDelete}
            onCreateClick={() => setCreatingForCard(creatingForCard === card.id ? null : card.id)}
            isCreating={creatingForCard === card.id}
            onCreate={(data) => handleCreate(card.id, data)}
            currentUserId={user?.id}
          />
        </div>
      ))}

      {/* Create match modal */}
      <AnimatePresence>
        {creatingForCard && (
          <CreateMatchModal
            card={editableMatchCards.find((c) => c.id === creatingForCard)!}
            onClose={() => setCreatingForCard(null)}
            onCreate={(data) => handleCreate(creatingForCard, data)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function GamePricingSection({
  card,
  cardIdx,
  onSave,
  onSaveRoom,
  onDelete,
  onCreateClick,
  isCreating,
  onCreate,
  currentUserId,
}: {
  card: GameMatchCard;
  cardIdx: number;
  onSave: (matchId: string, entryFee: number, perKill: number, prizePool: number, matchTitle: string) => void;
  onSaveRoom: (matchId: string, roomId: string, roomPassword: string, matchTitle: string) => void;
  onDelete: (matchId: string, matchTitle: string) => void;
  onCreateClick: () => void;
  isCreating: boolean;
  onCreate: (data: { mode: string; map: string; entryFee: number; perKill: number; slotsTotal: number; startTime: string; prizePool?: number; roomId?: string; roomPassword?: string; matchName?: string }) => void;
  currentUserId?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: cardIdx * 0.05 }}
      className="overflow-hidden rounded-2xl border bg-raised"
      style={{ borderColor: `${card.primaryColor}40` }}
    >
      {/* Game header */}
      <div
        className="flex items-center gap-3 p-3"
        style={{ background: `linear-gradient(135deg, ${card.primaryColor}20 0%, transparent 100%)` }}
      >
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
          style={{ backgroundColor: `${card.primaryColor}22`, border: `1px solid ${card.primaryColor}55` }}
        >
          {card.icon}
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-bold text-text-1">{card.gameName}</h3>
          <p className="text-[11px] text-text-3">{card.matches.length} matches</p>
        </div>
        <button
          onClick={onCreateClick}
          className="flex items-center gap-1 rounded-lg border border-green-500/40 bg-green-500/10 px-2.5 py-1 text-[11px] font-bold text-green-400 hover:bg-green-500/20"
        >
          <Plus className="h-3 w-3" />
          Add Match
        </button>
      </div>

      {/* Match pricing rows */}
      <div className="divide-y divide-[#2E2E58]">
        {card.matches.map((match) => (
          <MatchPricingRow
            key={match.id}
            match={match}
            cardColor={card.primaryColor}
            onSave={onSave}
            onSaveRoom={onSaveRoom}
            onDelete={onDelete}
            currentUserId={currentUserId}
          />
        ))}
        {card.matches.length === 0 && (
          <div className="py-8 text-center">
            <Gamepad2 className="mx-auto h-8 w-8 text-text-3" />
            <p className="mt-2 text-xs text-text-3">No matches — add one above</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function MatchPricingRow({
  match,
  cardColor,
  onSave,
  onSaveRoom,
  onDelete,
  currentUserId,
}: {
  match: GameMatch;
  cardColor: string;
  onSave: (matchId: string, entryFee: number, perKill: number, prizePool: number, matchTitle: string) => void;
  onSaveRoom: (matchId: string, roomId: string, roomPassword: string, matchTitle: string) => void;
  onDelete: (matchId: string, matchTitle: string) => void;
  currentUserId?: string;
}) {
  const [entryFee, setEntryFee] = useState(match.entryFee.toString());
  const [perKill, setPerKill] = useState(match.perKill.toString());
  const [prizePool, setPrizePool] = useState(match.prizePool.toString());
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Room credentials state
  const [roomId, setRoomId] = useState(match.roomId || "");
  const [roomPassword, setRoomPassword] = useState(match.roomPassword || "");
  const [editingRoom, setEditingRoom] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const hasChanges =
    parseFloat(entryFee) !== match.entryFee ||
    parseFloat(perKill) !== match.perKill ||
    parseInt(prizePool) !== match.prizePool;

  const hasRoomChanges =
    roomId !== (match.roomId || "") || roomPassword !== (match.roomPassword || "");

  const handleSave = () => {
    onSave(
      match.id,
      parseFloat(entryFee) || 0,
      parseFloat(perKill) || 0,
      parseInt(prizePool) || 0,
      `${match.mode} ${match.title}`,
    );
    setEditing(false);
  };

  const handleAutoCalc = () => {
    const ef = parseFloat(entryFee) || 0;
    const auto = Math.round(ef * match.slotsTotal * 0.9);
    setPrizePool(auto.toString());
    setEditing(true);
  };

  const handleSaveRoom = () => {
    onSaveRoom(match.id, roomId, roomPassword, `${match.mode} ${match.title}`);
    setEditingRoom(false);
  };

  return (
    <div className="p-3">
      {/* Match info */}
      <div className="flex items-center gap-2 mb-3">
        <span className="rounded-md bg-brand/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand shrink-0">
          #{match.matchNumber}
        </span>
        <span className="text-sm font-bold text-text-1">{match.title}</span>
        <span
          className="rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase"
          style={{ backgroundColor: `${cardColor}22`, color: cardColor }}
        >
          {match.mode}
        </span>
        <span className="rounded-md bg-overlay px-1.5 py-0.5 text-[9px] font-bold uppercase text-text-2">
          {match.map}
        </span>
        <span className="flex items-center gap-1 text-[10px] text-text-3">
          <Users className="h-2.5 w-2.5" />
          {match.slotsFilled}/{match.slotsTotal}
        </span>

        {/* Delete button */}
        <div className="ml-auto">
          {confirmDelete ? (
            <div className="flex items-center gap-1">
              <button
                onClick={() => onDelete(match.id, `${match.mode} ${match.title}`)}
                className="rounded-md bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-400"
              >
                Confirm
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="rounded-md bg-overlay px-2 py-0.5 text-[10px] font-bold text-text-3"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="rounded-md p-1 text-text-3 hover:bg-red-500/10 hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Editable pricing fields */}
      <div className="grid grid-cols-3 gap-2">
        {/* Entry Fee */}
        <div>
          <label className="text-[9px] uppercase tracking-wide text-text-3 flex items-center gap-0.5">
            <IndianRupee className="h-2.5 w-2.5" />
            Entry Fee
          </label>
          <input
            type="number"
            value={entryFee}
            onChange={(e) => { setEntryFee(e.target.value); setEditing(true); }}
            step="0.25"
            min="0"
            className="mt-1 w-full rounded-lg border border-token bg-overlay px-2 py-1.5 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
          />
        </div>

        {/* Per Kill */}
        <div>
          <label className="text-[9px] uppercase tracking-wide text-text-3 flex items-center gap-0.5">
            <Crosshair className="h-2.5 w-2.5" />
            Per Kill
          </label>
          <input
            type="number"
            value={perKill}
            onChange={(e) => { setPerKill(e.target.value); setEditing(true); }}
            step="0.25"
            min="0"
            className="mt-1 w-full rounded-lg border border-token bg-overlay px-2 py-1.5 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
          />
        </div>

        {/* Prize Pool */}
        <div>
          <label className="text-[9px] uppercase tracking-wide text-text-3 flex items-center gap-0.5">
            <Trophy className="h-2.5 w-2.5" />
            Prize Pool
          </label>
          <div className="mt-1 flex gap-1">
            <input
              type="number"
              value={prizePool}
              onChange={(e) => { setPrizePool(e.target.value); setEditing(true); }}
              min="0"
              className="w-full rounded-lg border border-token bg-overlay px-2 py-1.5 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
            />
            <button
              onClick={handleAutoCalc}
              title="Auto-calculate (entry × slots × 0.9)"
              className="shrink-0 rounded-lg border border-token bg-overlay px-2 text-[10px] font-semibold text-text-2 hover:text-brand"
            >
              Auto
            </button>
          </div>
        </div>
      </div>

      {/* Save pricing button */}
      {editing && hasChanges && (
        <motion.button
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          onClick={handleSave}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg gradient-brand py-2 text-xs font-bold text-white transition-transform active:scale-95"
        >
          <Save className="h-3 w-3" />
          Save Pricing for {match.title}
        </motion.button>
      )}

      {/* Room Credentials Section */}
      <div className="mt-3 rounded-xl border border-orange-500/20 bg-orange-500/5 p-2.5">
        <div className="flex items-center gap-1.5 mb-2">
          <Key className="h-3 w-3 text-orange-400" />
          <span className="text-[10px] font-bold uppercase tracking-wide text-orange-300">Room Credentials</span>
          {match.roomId && !editingRoom && (
            <span className="ml-auto flex items-center gap-1 rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold text-green-400">
              <span className="h-1 w-1 rounded-full bg-green-400" />
              SET
            </span>
          )}
          {!match.roomId && !editingRoom && (
            <span className="ml-auto flex items-center gap-1 rounded-md bg-overlay px-1.5 py-0.5 text-[9px] font-bold text-text-3">
              NOT SET
            </span>
          )}
        </div>

        {!editingRoom ? (
          /* Display mode */
          <div className="flex items-center gap-2">
            <div className="flex-1 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-base/60 p-1.5">
                <p className="text-[8px] uppercase text-text-3">Room ID</p>
                <p className="font-mono text-xs font-bold text-text-1">{match.roomId || "—"}</p>
              </div>
              <div className="rounded-lg bg-base/60 p-1.5">
                <p className="text-[8px] uppercase text-text-3">Password</p>
                <p className="font-mono text-xs font-bold text-text-1">
                  {match.roomPassword ? (showPassword ? match.roomPassword : "••••••") : "—"}
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowPassword(!showPassword)}
              className="rounded-md p-1.5 text-text-3 hover:text-text-1"
              disabled={!match.roomPassword}
            >
              {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => { setEditingRoom(true); setRoomId(match.roomId || ""); setRoomPassword(match.roomPassword || ""); }}
              className="rounded-md border border-orange-500/30 bg-orange-500/10 px-2.5 py-1.5 text-[10px] font-bold text-orange-400 hover:bg-orange-500/20"
            >
              {match.roomId ? "Edit" : "Set"}
            </button>
          </div>
        ) : (
          /* Edit mode */
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[9px] uppercase tracking-wide text-text-3">Room ID</label>
                <input
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  placeholder="e.g. 538149"
                  className="mt-1 w-full rounded-lg border border-token bg-overlay px-2 py-1.5 text-sm font-mono font-bold text-text-1 placeholder:text-text-3 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase tracking-wide text-text-3">Password</label>
                <input
                  value={roomPassword}
                  onChange={(e) => setRoomPassword(e.target.value)}
                  placeholder="e.g. P9FQZ2"
                  className="mt-1 w-full rounded-lg border border-token bg-overlay px-2 py-1.5 text-sm font-mono font-bold text-text-1 placeholder:text-text-3 focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleSaveRoom}
                disabled={!roomId.trim() || !roomPassword.trim()}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-lg gradient-brand py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
              >
                <Save className="h-3 w-3" />
                Save Room Credentials
              </button>
              <button
                onClick={() => { setEditingRoom(false); setRoomId(match.roomId || ""); setRoomPassword(match.roomPassword || ""); }}
                className="rounded-lg border border-token bg-overlay px-3 py-1.5 text-[11px] font-semibold text-text-2"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Joined users list — shows who joined this match */}
      {match.joinedUsers && match.joinedUsers.length > 0 && (
        <div className="mt-2">
          <JoinedUsersList
            users={match.joinedUsers}
            maxSlots={match.slotsTotal}
            currentUserId={currentUserId}
            variant="compact"
          />
        </div>
      )}
    </div>
  );
}

// ============================================================
// CREATE MATCH MODAL
// ============================================================
function CreateMatchModal({
  card,
  onClose,
  onCreate,
}: {
  card: GameMatchCard;
  onClose: () => void;
  onCreate: (data: { mode: string; map: string; entryFee: number; perKill: number; slotsTotal: number; startTime: string; prizePool?: number; roomId?: string; roomPassword?: string; matchName?: string }) => void;
}) {
  const [mode, setMode] = useState("Solo");
  const [map, setMap] = useState("");
  const [matchName, setMatchName] = useState("");
  const [entryFee, setEntryFee] = useState("2");
  const [perKill, setPerKill] = useState("2");
  const [slotsTotal, setSlotsTotal] = useState("20");
  const [startInMinutes, setStartInMinutes] = useState("60");
  const [startDateTime, setStartDateTime] = useState("");
  const [commissionRate, setCommissionRate] = useState("10");
  const [prizePool, setPrizePool] = useState("");
  const [roomId, setRoomId] = useState("");
  const [roomPassword, setRoomPassword] = useState("");

  const autoPrize = Math.round((parseFloat(entryFee) || 0) * (parseInt(slotsTotal) || 4) * (1 - (parseInt(commissionRate) || 10) / 100));
  const finalPrize = prizePool && parseInt(prizePool) > 0 ? parseInt(prizePool) : autoPrize;

  const handleSubmit = () => {
    if (!map.trim()) return;
    // Use datetime-local if provided, otherwise use minutes-from-now
    const startTime = startDateTime
      ? new Date(startDateTime).toISOString()
      : new Date(Date.now() + parseInt(startInMinutes) * 60000).toISOString();
    onCreate({
      mode,
      map: map.trim(),
      entryFee: parseFloat(entryFee) || 0,
      perKill: parseFloat(perKill) || 0,
      slotsTotal: parseInt(slotsTotal) || 4,
      startTime,
      prizePool: finalPrize,
      roomId: roomId.trim() || undefined,
      roomPassword: roomPassword.trim() || undefined,
      matchName: matchName.trim() || undefined,
    });
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm"
      />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        className="fixed bottom-0 left-0 right-0 z-50 max-h-[90vh] overflow-y-auto rounded-t-3xl border-t border-token bg-raised p-6 pb-8"
      >
        <div className="mx-auto max-w-md">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
                style={{ backgroundColor: `${card.primaryColor}22`, border: `1px solid ${card.primaryColor}55` }}
              >
                {card.icon}
              </div>
              <div>
                <h3 className="text-lg font-bold text-text-1">New Match — {card.gameName}</h3>
                <p className="text-[11px] text-text-3">Create a match with full pricing & credentials</p>
              </div>
            </div>
            <button onClick={onClose} className="rounded-lg p-1 text-text-3 hover:text-text-1">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* ① Mode selector */}
          <div className="mb-3">
            <label className="text-[10px] font-bold uppercase tracking-wider text-brand">① Mode</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {MODE_OPTIONS.map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={cn(
                    "rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                    mode === m
                      ? "border-brand bg-brand/10 text-brand"
                      : "border-token bg-overlay text-text-2",
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* ② Map + Match Name */}
          <div className="mb-3">
            <label className="text-[10px] font-bold uppercase tracking-wider text-brand">② Map & Name</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <input
                value={map}
                onChange={(e) => setMap(e.target.value)}
                placeholder="Map (e.g. Bermuda)*"
                className="w-full rounded-xl border border-token bg-overlay py-2.5 px-3 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
              />
              <input
                value={matchName}
                onChange={(e) => setMatchName(e.target.value)}
                placeholder="Name (optional)"
                className="w-full rounded-xl border border-token bg-overlay py-2.5 px-3 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          {/* ③ Pricing */}
          <div className="mb-3">
            <label className="text-[10px] font-bold uppercase tracking-wider text-brand">③ Pricing</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <label className="text-[9px] uppercase text-text-3 flex items-center gap-0.5">
                  <IndianRupee className="h-2.5 w-2.5" /> Entry ₹
                </label>
                <input
                  type="number"
                  value={entryFee}
                  onChange={(e) => setEntryFee(e.target.value)}
                  step="0.25"
                  min="0"
                  className="mt-1 w-full rounded-lg border border-token bg-overlay py-2 px-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3 flex items-center gap-0.5">
                  <Crosshair className="h-2.5 w-2.5" /> Per Kill ₹
                </label>
                <input
                  type="number"
                  value={perKill}
                  onChange={(e) => setPerKill(e.target.value)}
                  step="0.25"
                  min="0"
                  className="mt-1 w-full rounded-lg border border-token bg-overlay py-2 px-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3 flex items-center gap-0.5">
                  <Users className="h-2.5 w-2.5" /> Slots
                </label>
                <input
                  type="number"
                  value={slotsTotal}
                  onChange={(e) => setSlotsTotal(e.target.value)}
                  min="2"
                  className="mt-1 w-full rounded-lg border border-token bg-overlay py-2 px-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3">Commission %</label>
                <input
                  type="number"
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  min="0"
                  max="50"
                  className="mt-1 w-full rounded-lg border border-token bg-overlay py-2 px-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
            </div>

            {/* Prize Pool manual override */}
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="text-[9px] uppercase text-text-3 flex items-center gap-0.5">
                  <Trophy className="h-2.5 w-2.5 text-gold" /> Prize Pool ₹ (manual)
                </label>
                <div className="mt-1 flex gap-1">
                  <input
                    type="number"
                    value={prizePool}
                    onChange={(e) => setPrizePool(e.target.value)}
                    placeholder={autoPrize.toString()}
                    min="0"
                    className="w-full rounded-lg border border-gold/30 bg-gold/5 py-2 px-2 text-sm font-mono font-bold text-gold placeholder:text-gold/40 focus:border-gold focus:outline-none"
                  />
                  <button
                    onClick={() => setPrizePool(autoPrize.toString())}
                    className="shrink-0 rounded-lg border border-token bg-overlay px-2 text-[10px] font-semibold text-text-2 hover:text-brand"
                  >
                    Auto
                  </button>
                </div>
              </div>
              <div className="flex items-end">
                <div className="w-full rounded-lg border border-gold/30 bg-gold/5 p-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1 text-text-2">
                      <Trophy className="h-3 w-3 text-gold" />
                      {prizePool && parseInt(prizePool) > 0 ? "Manual" : "Auto"}
                    </span>
                    <span className="font-mono font-bold text-gold">₹{finalPrize.toLocaleString("en-IN")}</span>
                  </div>
                  <p className="mt-0.5 text-[9px] text-text-3">
                    ₹{entryFee} × {slotsTotal} × {100 - (parseInt(commissionRate) || 10)}% = ₹{autoPrize}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ④ Schedule */}
          <div className="mb-3">
            <label className="text-[10px] font-bold uppercase tracking-wider text-brand">④ Schedule</label>
            <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="text-[9px] uppercase text-text-3">Start Date & Time (exact)</label>
                <input
                  type="datetime-local"
                  value={startDateTime}
                  onChange={(e) => setStartDateTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-token bg-overlay py-2.5 px-3 text-sm text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3">Or starts in (minutes)</label>
                <input
                  type="number"
                  value={startInMinutes}
                  onChange={(e) => setStartInMinutes(e.target.value)}
                  min="1"
                  disabled={!!startDateTime}
                  className="mt-1 w-full rounded-xl border border-token bg-overlay py-2.5 px-3 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none disabled:opacity-40"
                />
              </div>
            </div>
            <p className="mt-1 text-[10px] text-text-3">
              {startDateTime
                ? `Match starts at ${new Date(startDateTime).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
                : `Match starts in ${startInMinutes} min (${new Date(Date.now() + parseInt(startInMinutes) * 60000).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })})`}
            </p>
          </div>

          {/* ⑤ Room Credentials */}
          <div className="mb-4">
            <label className="text-[10px] font-bold uppercase tracking-wider text-brand">⑤ Room Credentials (optional)</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <div>
                <label className="text-[9px] uppercase text-text-3 flex items-center gap-0.5">
                  <Key className="h-2.5 w-2.5" /> Room ID
                </label>
                <input
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  placeholder="e.g. 538149"
                  className="mt-1 w-full rounded-lg border border-orange-500/20 bg-orange-500/5 py-2 px-2 text-sm font-mono text-text-1 placeholder:text-text-3 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3 flex items-center gap-0.5">
                  <Lock className="h-2.5 w-2.5" /> Password
                </label>
                <input
                  value={roomPassword}
                  onChange={(e) => setRoomPassword(e.target.value)}
                  placeholder="e.g. P9FQZ2"
                  className="mt-1 w-full rounded-lg border border-orange-500/20 bg-orange-500/5 py-2 px-2 text-sm font-mono text-text-1 placeholder:text-text-3 focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>
            <p className="mt-1 text-[10px] text-text-3">Visible to joined players 5 min before start. Can also set later.</p>
          </div>

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={!map.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-xl gradient-brand py-3.5 text-sm font-bold text-white transition-transform active:scale-95 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Create Match
          </button>
        </div>
      </motion.div>
    </>
  );
}
