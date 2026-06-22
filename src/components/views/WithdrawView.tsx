"use client";

import { useState } from "react";
import { ChevronLeft, AlertCircle, CheckCircle2, Shield } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { Header } from "./AddMoneyView";
import { formatCurrency, isValidUpiId, cn } from "@/lib/utils";
import type { WalletType } from "@/lib/types";

export function WithdrawView() {
  const { wallet, navigate, requestWithdrawal, pushToast, user } = useAppStore();
  const [amount, setAmount] = useState(500);
  const [walletType, setWalletType] = useState<WalletType>("winning");
  const [upiId, setUpiId] = useState("arjun@okhdfcbank");
  const [accountName, setAccountName] = useState(user?.name || "");

  const availableBalance = walletType === "main" ? wallet.mainBalance : wallet.winningBalance;
  const isKycApproved = user?.kycStatus === "approved";

  const handleSubmit = () => {
    if (amount < 100) {
      pushToast({ title: "Minimum withdrawal is ₹100", variant: "destructive" });
      return;
    }
    if (amount > 50000) {
      pushToast({ title: "Daily withdrawal limit is ₹50,000", variant: "destructive" });
      return;
    }
    if (walletType === "winning" && !isKycApproved) {
      pushToast({ title: "KYC required", description: "Verify your KYC to withdraw from winning wallet.", variant: "destructive" });
      return;
    }
    if (!isValidUpiId(upiId)) {
      pushToast({ title: "Invalid UPI ID", description: "Format: name@bank", variant: "destructive" });
      return;
    }
    if (!accountName.trim()) {
      pushToast({ title: "Account name required", variant: "destructive" });
      return;
    }
    if (amount > availableBalance) {
      pushToast({ title: "Insufficient balance", variant: "destructive" });
      return;
    }

    const result = requestWithdrawal(amount, upiId, accountName, walletType);
    if (result.success) {
      pushToast({
        title: "Withdrawal requested!",
        description: amount > 5000
          ? "Requires admin approval (large amount). Will be processed within 6 hours."
          : "Auto-processed. Will be credited within 6 hours.",
        variant: "success",
      });
      navigate("wallet");
    } else {
      pushToast({ title: "Could not withdraw", description: result.error, variant: "destructive" });
    }
  };

  return (
    <div className="fade-in">
      <Header title="Withdraw Money" onBack={() => navigate("wallet")} />

      <div className="mx-auto max-w-md space-y-5">
        {/* Available balance */}
        <div className="rounded-2xl border border-token bg-raised p-4">
          <p className="text-xs uppercase tracking-wide text-text-3">Available to withdraw</p>
          <div className="mt-1 flex items-center gap-3">
            <p className="font-mono text-2xl font-bold text-gold">{formatCurrency(availableBalance)}</p>
            <span className="rounded-md bg-overlay px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-text-2">
              {walletType} wallet
            </span>
          </div>
        </div>

        {/* KYC warning */}
        {walletType === "winning" && !isKycApproved && (
          <div className="flex items-start gap-2 rounded-xl border border-orange-500/30 bg-orange-500/10 p-3">
            <AlertCircle className="h-4 w-4 shrink-0 text-orange-500 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-orange-300">KYC verification required</p>
              <p className="mt-0.5 text-[11px] text-orange-200/80">
                Winning wallet withdrawals require KYC approval. Complete your KYC to unlock withdrawals.
              </p>
            </div>
          </div>
        )}

        {/* Wallet selector */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-2">Withdraw From</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setWalletType("winning")}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors",
                walletType === "winning"
                  ? "border-green-500/40 bg-green-500/10"
                  : "border-token bg-overlay hover:border-brand/40",
              )}
            >
              <p className="text-sm font-semibold text-text-1">Winning Wallet</p>
              <p className="mt-0.5 text-[11px] text-text-3">{formatCurrency(wallet.winningBalance)} available</p>
            </button>
            <button
              onClick={() => setWalletType("main")}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors",
                walletType === "main"
                  ? "border-brand/40 bg-brand/10"
                  : "border-token bg-overlay hover:border-brand/40",
              )}
            >
              <p className="text-sm font-semibold text-text-1">Main Wallet</p>
              <p className="mt-0.5 text-[11px] text-text-3">{formatCurrency(wallet.mainBalance)} available</p>
            </button>
          </div>
        </div>

        {/* Amount */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-2">Amount</p>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono text-xl font-bold text-gold">₹</span>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-full rounded-xl border border-token bg-overlay py-3 pl-10 pr-4 font-mono text-xl font-bold text-text-1 focus:border-brand focus:outline-none"
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-text-3">
            <span>Min ₹100 · Max ₹50,000/day</span>
            <button
              onClick={() => setAmount(availableBalance)}
              className="font-semibold text-brand hover:underline"
            >
              Withdraw all
            </button>
          </div>
        </div>

        {/* UPI ID */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-2">UPI ID</p>
          <input
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="yourname@bank"
            className="w-full rounded-xl border border-token bg-overlay px-4 py-3 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
          />
          {upiId && !isValidUpiId(upiId) && (
            <p className="mt-1.5 text-[11px] text-red-400">Invalid UPI ID format</p>
          )}
        </div>

        {/* Account name */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-2">Account Holder Name</p>
          <input
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="As per bank records"
            className="w-full rounded-xl border border-token bg-overlay px-4 py-3 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
          />
        </div>

        {/* Info */}
        <div className="rounded-xl border border-token bg-overlay/50 p-3">
          <div className="flex items-start gap-2">
            <Shield className="h-4 w-4 shrink-0 text-brand mt-0.5" />
            <div className="text-[11px] text-text-2">
              <p>• Withdrawals &gt; ₹5,000 require admin approval.</p>
              <p>• Auto-processed withdrawals complete within 6 hours.</p>
              <p>• Daily limit: ₹50,000 per user.</p>
            </div>
          </div>
        </div>

        <button
          onClick={handleSubmit}
          disabled={amount > availableBalance || (walletType === "winning" && !isKycApproved)}
          className="w-full rounded-xl gradient-brand py-3.5 text-sm font-bold text-white transition-transform active:scale-95 disabled:opacity-50"
        >
          Withdraw {formatCurrency(amount)}
        </button>
      </div>
    </div>
  );
}
