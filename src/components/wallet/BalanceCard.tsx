"use client";

import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { useEffect, useState } from "react";
import { Wallet as WalletIcon, Plus, ArrowUpRight, Gift, Trophy } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { formatCurrency, walletTypeMeta } from "@/lib/utils";
import type { WalletType } from "@/lib/types";

function AnimatedNumber({ value, prefix = "₹" }: { value: number; prefix?: string }) {
  const motionValue = useMotionValue(0);
  const rounded = useTransform(motionValue, (v) => `${prefix}${Math.round(v).toLocaleString("en-IN")}`);
  const [display, setDisplay] = useState(`${prefix}0`);

  useEffect(() => {
    const controls = animate(motionValue, value, {
      duration: 0.8,
      ease: "easeOut",
    });
    const unsub = rounded.on("change", (v) => setDisplay(v));
    return () => {
      controls.stop();
      unsub();
    };
  }, [value, motionValue, rounded]);

  return <span>{display}</span>;
}

export function BalanceCard() {
  const { wallet, navigate } = useAppStore();
  const total = wallet.mainBalance + wallet.bonusBalance + wallet.winningBalance;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-token bg-raised">
      {/* Glow effect */}
      <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-brand/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-gold/10 blur-3xl" />

      <div className="relative p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <WalletIcon className="h-4 w-4 text-text-2" />
            <span className="text-xs font-medium uppercase tracking-wider text-text-2">
              Total Balance
            </span>
          </div>
          {wallet.isFrozen && (
            <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-400">
              Frozen
            </span>
          )}
        </div>

        <div className="mt-3 font-mono text-3xl font-bold tracking-tight text-text-1 sm:text-4xl">
          <AnimatedNumber value={total} />
        </div>

        <div className="mt-2 flex items-center gap-3 text-xs text-text-3">
          <span className="flex items-center gap-1">
            <Trophy className="h-3 w-3 text-green-400" />
            ₹{wallet.totalWon.toLocaleString("en-IN")} won
          </span>
          <span>·</span>
          <span>Withdrawn ₹{wallet.totalWithdrawn.toLocaleString("en-IN")}</span>
        </div>

        {/* Three wallet pills */}
        <div className="mt-5 grid grid-cols-3 gap-2">
          <WalletPill type="main" amount={wallet.mainBalance} onClick={() => navigate("wallet")} />
          <WalletPill type="bonus" amount={wallet.bonusBalance} onClick={() => navigate("wallet")} />
          <WalletPill type="winning" amount={wallet.winningBalance} onClick={() => navigate("wallet")} />
        </div>

        {/* Actions */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            onClick={() => navigate("wallet-add")}
            className="flex items-center justify-center gap-2 rounded-xl gradient-green py-2.5 text-sm font-semibold text-white transition-transform active:scale-95"
          >
            <Plus className="h-4 w-4" />
            Add Money
          </button>
          <button
            onClick={() => navigate("wallet-withdraw")}
            className="flex items-center justify-center gap-2 rounded-xl border border-token bg-overlay py-2.5 text-sm font-semibold text-text-1 transition-colors hover:border-brand/40 active:scale-95"
          >
            <ArrowUpRight className="h-4 w-4" />
            Withdraw
          </button>
        </div>
      </div>
    </div>
  );
}

function WalletPill({
  type,
  amount,
  onClick,
}: {
  type: WalletType;
  amount: number;
  onClick: () => void;
}) {
  const meta = walletTypeMeta(type);
  const Icon = type === "main" ? WalletIcon : type === "bonus" ? Gift : Trophy;

  return (
    <button
      onClick={onClick}
      className="group rounded-xl border border-token bg-overlay p-2.5 text-left transition-colors hover:border-brand/40"
    >
      <div className="flex items-center gap-1.5">
        <Icon className="h-3 w-3" style={{ color: meta.color }} />
        <span className="text-[10px] font-medium uppercase tracking-wide text-text-3">
          {type}
        </span>
      </div>
      <p className="mt-1 font-mono text-sm font-bold text-text-1">
        ₹{amount.toLocaleString("en-IN")}
      </p>
    </button>
  );
}
