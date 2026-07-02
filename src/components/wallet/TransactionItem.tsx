"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Trophy,
  Gift,
  RefreshCw,
  UserPlus,
  AlertCircle,
  Crosshair,
} from "lucide-react";
import type { Transaction } from "@/lib/types";
import { formatCurrency, relativeTime, walletTypeMeta } from "@/lib/utils";

const TYPE_ICON: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  deposit: ArrowDownLeft,
  withdrawal: ArrowUpRight,
  entry_fee: ArrowUpRight,
  prize: Trophy,
  kill_reward: Crosshair,
  refund: RefreshCw,
  bonus: Gift,
  referral: UserPlus,
  admin_credit: ArrowDownLeft,
  admin_debit: ArrowUpRight,
};

const TYPE_COLOR: Record<string, string> = {
  deposit: "#10B981",
  withdrawal: "#EF4444",
  entry_fee: "#EF4444",
  prize: "#F59E0B",
  kill_reward: "#3B82F6",
  refund: "#10B981",
  bonus: "#3B82F6",
  referral: "#7C3AED",
  admin_credit: "#10B981",
  admin_debit: "#EF4444",
};

const TYPE_LABEL: Record<string, string> = {
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  entry_fee: "Entry Fee",
  prize: "Prize Won",
  kill_reward: "Kill Reward",
  refund: "Refund",
  bonus: "Bonus",
  referral: "Referral",
  admin_credit: "Admin Credit",
  admin_debit: "Admin Debit",
};

export function TransactionItem({ tx }: { tx: Transaction }) {
  const Icon = TYPE_ICON[tx.type] || AlertCircle;
  const color = TYPE_COLOR[tx.type] || "#94A3B8";
  const isCredit = tx.amount > 0;
  const meta = walletTypeMeta(tx.walletType);

  return (
    <div className="flex items-center gap-3 rounded-xl border border-transparent p-3 transition-colors hover:border-token hover:bg-overlay/50">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${color}22` }}
      >
        <Icon className="h-4 w-4" style={{ color }} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-text-1">
          {TYPE_LABEL[tx.type]}
          {tx.tournamentName && (
            <span className="text-text-3"> · {tx.tournamentName}</span>
          )}
        </p>
        <p className="mt-0.5 truncate text-xs text-text-3">
          {tx.note || meta.sub} · {relativeTime(tx.createdAt)}
        </p>
      </div>
      <div className="text-right">
        <p
          className="font-mono text-sm font-bold"
          style={{ color: isCredit ? "#10B981" : "#F8FAFC" }}
        >
          {isCredit ? "+" : ""}
          {formatCurrency(tx.amount)}
        </p>
        <p className="mt-0.5 text-[10px] uppercase tracking-wide text-text-3">
          {tx.walletType}
        </p>
      </div>
    </div>
  );
}
