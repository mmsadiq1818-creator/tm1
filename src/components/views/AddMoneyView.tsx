"use client";

import { useState } from "react";
import { ChevronLeft, Plus, Minus, Wallet, Zap } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrency } from "@/lib/utils";

const QUICK_AMOUNTS = [50, 100, 200, 500, 1000, 2000];

export function AddMoneyView() {
  const { navigate, pushToast } = useAppStore();
  const [amount, setAmount] = useState(100);

  const handleProceed = () => {
    if (amount < 10) {
      pushToast({ title: "Minimum deposit is ₹10", variant: "destructive" });
      return;
    }
    if (amount > 100000) {
      pushToast({ title: "Maximum deposit is ₹1,00,000", variant: "destructive" });
      return;
    }
    navigate("wallet-qr", { amount });
  };

  return (
    <div className="fade-in">
      <Header title="Add Money" onBack={() => navigate("wallet")} />

      <div className="mx-auto max-w-md space-y-5">
        {/* Amount input */}
        <div className="rounded-2xl border border-token bg-raised p-5">
          <p className="text-xs uppercase tracking-wide text-text-3">Enter Amount</p>
          <div className="mt-2 flex items-center gap-2">
            <button
              onClick={() => setAmount(Math.max(10, amount - 50))}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
            >
              <Minus className="h-4 w-4" />
            </button>
            <div className="relative flex-1">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono text-2xl font-bold text-gold">₹</span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-full rounded-xl border border-token bg-overlay py-3 pl-10 pr-4 font-mono text-2xl font-bold text-text-1 focus:border-brand focus:outline-none"
              />
            </div>
            <button
              onClick={() => setAmount(amount + 50)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-[11px] text-text-3">Min ₹10 · Max ₹1,00,000 per transaction</p>
        </div>

        {/* Quick amounts */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-2">Quick Select</p>
          <div className="grid grid-cols-3 gap-2">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                onClick={() => setAmount(amt)}
                className={cn(
                  "rounded-xl border py-3 text-sm font-bold transition-colors",
                  amount === amt
                    ? "border-brand bg-brand/15 text-brand"
                    : "border-token bg-overlay text-text-1 hover:border-brand/40",
                )}
              >
                ₹{amt}
              </button>
            ))}
          </div>
        </div>

        {/* Promo banner */}
        <div className="rounded-xl border border-brand/30 bg-brand/5 p-3">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-brand" />
            <p className="text-xs font-semibold text-text-1">First deposit bonus</p>
          </div>
          <p className="mt-1 text-[11px] text-text-2">Get ₹50 bonus on your first deposit of ₹100 or more.</p>
        </div>

        {/* Payment method */}
        <div className="rounded-2xl border border-token bg-raised p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-2">Payment Method</p>
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-brand/40 bg-brand/5 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg gradient-brand text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-text-1">SpacePay UPI / QR</p>
              <p className="text-[11px] text-text-3">Pay via any UPI app · Instant credit</p>
            </div>
            <span className="rounded-md bg-green-500/15 px-2 py-0.5 text-[10px] font-bold text-green-400">SELECTED</span>
          </div>
        </div>

        {/* Summary + CTA */}
        <div className="rounded-2xl border border-token bg-raised p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-text-2">Amount payable</span>
            <span className="font-mono font-bold text-text-1">{formatCurrency(amount)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="text-text-2">Bonus credit</span>
            <span className="font-mono font-bold text-green-400">+ {formatCurrency(amount >= 100 ? 50 : 0)}</span>
          </div>
        </div>

        <button
          onClick={handleProceed}
          className="w-full rounded-xl gradient-brand py-3.5 text-sm font-bold text-white transition-transform active:scale-95"
        >
          Proceed to Pay {formatCurrency(amount)}
        </button>
      </div>
    </div>
  );
}

export function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <button
        onClick={onBack}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2 transition-colors hover:text-text-1"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <h1 className="text-xl font-bold text-text-1">{title}</h1>
    </div>
  );
}
