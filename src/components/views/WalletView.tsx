"use client";

import { motion } from "framer-motion";
import {
  Plus,
  ArrowUpRight,
  Trophy,
  Gift,
  Wallet as WalletIcon,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { BannerZone } from "@/components/banners/BannerZone";
import { TransactionItem } from "@/components/wallet/TransactionItem";
import { formatCurrency } from "@/lib/utils";
import type { TransactionType } from "@/lib/types";

const TYPE_FILTERS: { key: TransactionType | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "deposit", label: "Deposits" },
  { key: "withdrawal", label: "Withdrawals" },
  { key: "entry_fee", label: "Entry Fees" },
  { key: "kill_reward", label: "Kill Rewards" },
  { key: "bonus", label: "Bonus" },
];

export function WalletView() {
  const { wallet, transactions, navigate } = useAppStore();

  const totalBalance = wallet.mainBalance + wallet.bonusBalance + wallet.winningBalance;

  return (
    <div className="space-y-5 fade-in">
      <BannerZone targetScreen="wallet" />

      <div>
        <h1 className="text-2xl font-bold text-text-1">Wallet</h1>
      </div>

      {/* Total Balance Header */}
      <div className="rounded-2xl border border-token bg-raised p-5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-text-3">Total Balance</p>
        <p className="mt-1 font-mono text-3xl font-bold text-text-1">{formatCurrency(totalBalance)}</p>
        <div className="mt-2 flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1 text-green-400">
            <Trophy className="h-3 w-3" />
            <span className="font-mono font-semibold">₹{wallet.totalWon.toLocaleString("en-IN")}</span>
            <span className="text-text-3">won</span>
          </span>
          <span className="flex items-center gap-1 text-text-3">
            <span>Withdrawn</span>
            <span className="font-mono font-semibold">₹{wallet.totalWithdrawn.toLocaleString("en-IN")}</span>
          </span>
        </div>
      </div>

      {/* 3 Balance Cards */}
      <div className="grid grid-cols-3 gap-3">
        <BalanceCard
          icon={WalletIcon}
          label="MAIN"
          amount={wallet.mainBalance}
          color="#7C3AED"
        />
        <BalanceCard
          icon={Gift}
          label="BONUS"
          amount={wallet.bonusBalance}
          color="#3B82F6"
        />
        <BalanceCard
          icon={Trophy}
          label="WINNING"
          amount={wallet.winningBalance}
          color="#F59E0B"
        />
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => navigate("wallet-add")}
          className="flex items-center justify-center gap-2 rounded-xl bg-green-500 py-3.5 text-sm font-bold text-white transition-transform active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Add Money
        </button>
        <button
          onClick={() => navigate("wallet-withdraw")}
          className="flex items-center justify-center gap-2 rounded-xl border border-token bg-overlay py-3.5 text-sm font-bold text-text-1 transition-colors hover:border-brand/40 active:scale-95"
        >
          <ArrowUpRight className="h-4 w-4" />
          Withdraw
        </button>
      </div>

      {/* Transactions */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-text-1">Transactions</h2>
          <span className="text-xs text-text-3">{transactions.length} records</span>
        </div>

        {/* Filters */}
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {TYPE_FILTERS.map((f) => {
            return (
              <button
                key={f.key}
                className="shrink-0 rounded-lg border border-token bg-overlay px-3 py-1.5 text-xs font-semibold text-text-2 hover:border-brand/40"
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Transaction list */}
        <div className="space-y-1">
          {transactions.slice(0, 30).map((tx) => (
            <TransactionItem key={tx.id} tx={tx} />
          ))}
        </div>
      </div>
    </div>
  );
}

function BalanceCard({
  icon: Icon,
  label,
  amount,
  color,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  label: string;
  amount: number;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-token bg-raised p-3 text-center">
      <div
        className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${color}22` }}
      >
        <Icon className="h-4 w-4" style={{ color }} />
      </div>
      <p className="mt-2 text-[9px] font-bold uppercase tracking-wide text-text-3">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-bold text-text-1">
        ₹{amount.toLocaleString("en-IN")}
      </p>
    </div>
  );
}
