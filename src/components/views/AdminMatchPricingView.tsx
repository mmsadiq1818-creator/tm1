"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Save,
  Crosshair,
  IndianRupee,
  Trophy,
  Users,
  Lock,
  Shield,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrency } from "@/lib/utils";
import type { GameMatch, GameMatchCard } from "@/lib/types";

export function AdminMatchPricingView() {
  const { editableMatchCards, updateMatchPricing, navigate, pushToast } = useAppStore();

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
          <p className="text-[11px] text-text-3">Set entry fee & per-kill price for every match</p>
        </div>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-2 rounded-xl border border-orange-500/30 bg-orange-500/5 p-3">
        <Lock className="h-4 w-4 shrink-0 text-orange-400 mt-0.5" />
        <div>
          <p className="text-xs font-semibold text-orange-300">Admin & Super Admin Only</p>
          <p className="mt-0.5 text-[11px] text-orange-200/80">
            Changes apply instantly to all match cards. Prize pool auto-calculated as entry fee × slots × 0.9 (10% platform commission). You can override the prize pool manually.
          </p>
        </div>
      </div>

      {/* Match pricing cards per game */}
      {editableMatchCards.map((card, cardIdx) => (
        <GamePricingSection
          key={card.id}
          card={card}
          cardIdx={cardIdx}
          onSave={handleSave}
        />
      ))}
    </div>
  );
}

function GamePricingSection({
  card,
  cardIdx,
  onSave,
}: {
  card: GameMatchCard;
  cardIdx: number;
  onSave: (matchId: string, entryFee: number, perKill: number, prizePool: number, matchTitle: string) => void;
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
      </div>

      {/* Match pricing rows */}
      <div className="divide-y divide-[#2E2E58]">
        {card.matches.map((match) => (
          <MatchPricingRow
            key={match.id}
            match={match}
            cardColor={card.primaryColor}
            onSave={onSave}
          />
        ))}
      </div>
    </motion.div>
  );
}

function MatchPricingRow({
  match,
  cardColor,
  onSave,
}: {
  match: GameMatch;
  cardColor: string;
  onSave: (matchId: string, entryFee: number, perKill: number, prizePool: number, matchTitle: string) => void;
}) {
  const [entryFee, setEntryFee] = useState(match.entryFee.toString());
  const [perKill, setPerKill] = useState(match.perKill.toString());
  const [prizePool, setPrizePool] = useState(match.prizePool.toString());
  const [editing, setEditing] = useState(false);

  const hasChanges =
    parseFloat(entryFee) !== match.entryFee ||
    parseFloat(perKill) !== match.perKill ||
    parseInt(prizePool) !== match.prizePool;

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
  };

  return (
    <div className="p-3">
      {/* Match info */}
      <div className="flex items-center gap-2 mb-3">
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
        <span className="ml-auto flex items-center gap-1 text-[10px] text-text-3">
          <Users className="h-2.5 w-2.5" />
          {match.slotsFilled}/{match.slotsTotal}
        </span>
      </div>

      {/* Editable fields */}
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

      {/* Save button */}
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
    </div>
  );
}
