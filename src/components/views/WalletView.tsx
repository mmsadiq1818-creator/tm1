"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Trophy,
  Gift,
  Plus,
  ChevronRight,
  Filter,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { BannerZone } from "@/components/banners/BannerZone";
import { TransactionItem } from "@/components/wallet/TransactionItem";
import { formatCurrency, walletTypeMeta, cn } from "@/lib/utils";
import type { WalletType, TransactionType } from "@/lib/types";

const TYPE_FILTERS: { key: TransactionType | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "deposit", label: "Deposits" },
  { key: "withdrawal", label: "Withdrawals" },
  { key: "entry_fee", label: "Entry Fees" },
  { key: "kill_reward", label: "Kill Rewards" },
  { key: "prize", label: "Prizes" },
  { key: "bonus", label: "Bonus" },
  { key: "referral", label: "Referrals" },
];

export function WalletView() {
  const { wallet, transactions, navigate } = useAppStore();
  const [filter, setFilter] = useState<TransactionType | "all">("all");

  const filtered = filter === "all" ? transactions : transactions.filter((t) => t.type === filter);

  return (
    <div className="space-y-5 fade-in">
      <BannerZone targetScreen="wallet" />

      <div>
        <h1 className="text-2xl font-bold text-text-1">My Wallet</h1>
        <p className="mt-1 text-sm text-text-3">Manage your balances and transactions</p>
      </div>

      {/* Three wallet cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <WalletCard
          type="main"
          balance={wallet.mainBalance}
          onAction={() => navigate("wallet-add")}
          actionLabel="Add Money"
          showAction
        />
        <WalletCard
          type="bonus"
          balance={wallet.bonusBalance}
          subtitle="Use for entry fees · Non-withdrawable"
        />
        <WalletCard
          type="winning"
          balance={wallet.winningBalance}
          onAction={() => navigate("wallet-withdraw")}
          actionLabel="Withdraw"
          showAction
          subtitle="From kill rewards & prizes · Withdrawable after KYC"
        />
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3">
        <SummaryCard label="Total Deposited" value={wallet.totalDeposited} color="#10B981" icon={ArrowDownLeft} />
        <SummaryCard label="Total Withdrawn" value={wallet.totalWithdrawn} color="#EF4444" icon={ArrowUpRight} />
        <SummaryCard label="Total Won" value={wallet.totalWon} color="#F59E0B" icon={Trophy} />
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => navigate("wallet-add")}
          className="flex items-center justify-center gap-2 rounded-xl gradient-green py-3 text-sm font-bold text-white transition-transform active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Add Money
        </button>
        <button
          onClick={() => navigate("wallet-withdraw")}
          className="flex items-center justify-center gap-2 rounded-xl border border-token bg-overlay py-3 text-sm font-bold text-text-1 transition-colors hover:border-brand/40 active:scale-95"
        >
          <ArrowUpRight className="h-4 w-4" />
          Withdraw
        </button>
      </div>

      {/* Transactions */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-text-1">Transactions</h2>
          <span className="text-xs text-text-3">{filtered.length} records</span>
        </div>

        {/* Filter chips */}
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                filter === f.key
                  ? "border-brand bg-brand/15 text-brand"
                  : "border-token bg-overlay text-text-2 hover:border-brand/40",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="space-y-1">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-token bg-raised py-12 text-center">
              <p className="text-sm text-text-2">No transactions found</p>
              <p className="mt-1 text-xs text-text-3">Try a different filter</p>
            </div>
          ) : (
            filtered.map((tx) => (
              <TransactionItem key={tx.id} tx={tx} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function WalletCard({
  type,
  balance,
  subtitle,
  onAction,
  actionLabel,
  showAction,
}: {
  type: WalletType;
  balance: number;
  subtitle?: string;
  onAction?: () => void;
  actionLabel?: string;
  showAction?: boolean;
}) {
  const meta = walletTypeMeta(type);
  const Icon = type === "main" ? ArrowDownLeft : type === "bonus" ? Gift : Trophy;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-2xl border border-token bg-raised p-4"
    >
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-20 blur-2xl"
        style={{ backgroundColor: meta.color }}
      />
      <div className="relative">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${meta.color}22` }}
            >
              <Icon className="h-4 w-4" style={{ color: meta.color }} />
            </div>
            <div>
              <p className="text-sm font-semibold text-text-1">{meta.label}</p>
              <p className="text-[10px] uppercase tracking-wide text-text-3">{type}</p>
            </div>
          </div>
        </div>
        <p className="mt-3 font-mono text-2xl font-bold text-text-1">
          {formatCurrency(balance)}
        </p>
        {subtitle && <p className="mt-1 text-[11px] text-text-3">{subtitle}</p>}
        {showAction && onAction && (
          <button
            onClick={onAction}
            className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-token bg-overlay py-2 text-xs font-semibold text-text-1 transition-colors hover:border-brand/40"
          >
            {actionLabel}
            <ChevronRight className="h-3 w-3" />
          </button>
        )}
      </div>
    </motion.div>
  );
}

function SummaryCard({
  label,
  value,
  color,
  icon: Icon,
}: {
  label: string;
  value: number;
  color: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}) {
  return (
    <div className="rounded-xl border border-token bg-raised p-3">
      <div className="flex items-center gap-1.5">
        <Icon className="h-3 w-3" style={{ color }} />
        <span className="text-[10px] uppercase tracking-wide text-text-3">{label}</span>
      </div>
      <p className="mt-1.5 font-mono text-sm font-bold text-text-1">
        {formatCurrency(value)}
      </p>
    </div>
  );
}
