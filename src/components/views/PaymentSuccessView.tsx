"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, ArrowRight, Trophy } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { formatCurrency } from "@/lib/utils";

export function PaymentSuccessView() {
  const { navigate, navParams } = useAppStore();
  const amount = navParams.amount || 100;
  const [showConfetti, setShowConfetti] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setShowConfetti(false), 3000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="fade-in relative min-h-[80vh] flex flex-col items-center justify-center text-center">
      {/* Confetti */}
      {showConfetti && <Confetti />}

      {/* Animated checkmark */}
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 20 }}
        className="relative"
      >
        <svg width="100" height="100" viewBox="0 0 100 100">
          <motion.circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="#10B981"
            strokeWidth="4"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
          <motion.path
            d="M 30 50 L 45 65 L 70 35"
            fill="none"
            stroke="#10B981"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.4, delay: 0.4, ease: "easeOut" }}
          />
        </svg>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
        className="mt-6"
      >
        <h1 className="text-2xl font-bold text-text-1">Payment Successful!</h1>
        <p className="mt-1 text-sm text-text-2">Your wallet has been credited</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.0 }}
        className="mt-6 w-full max-w-sm rounded-2xl border border-token bg-raised p-5"
      >
        <div className="flex items-center justify-between text-sm">
          <span className="text-text-2">Amount deposited</span>
          <span className="font-mono font-bold text-text-1">{formatCurrency(amount)}</span>
        </div>
        {amount >= 100 && (
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="text-text-2">First deposit bonus</span>
            <span className="font-mono font-bold text-green-400">+ {formatCurrency(50)}</span>
          </div>
        )}
        <div className="my-3 h-px bg-border-token" />
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-text-1">Total credited</span>
          <span className="font-mono text-lg font-bold text-gold">
            {formatCurrency(amount + (amount >= 100 ? 50 : 0))}
          </span>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.2 }}
        className="mt-6 flex w-full max-w-sm flex-col gap-3"
      >
        <button
          onClick={() => navigate("games")}
          className="flex items-center justify-center gap-2 rounded-xl gradient-brand py-3.5 text-sm font-bold text-white transition-transform active:scale-95"
        >
          <Trophy className="h-4 w-4" />
          Browse Tournaments
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          onClick={() => navigate("wallet")}
          className="rounded-xl border border-token bg-overlay py-3 text-sm font-semibold text-text-1 transition-colors hover:border-brand/40"
        >
          Back to Wallet
        </button>
      </motion.div>
    </div>
  );
}

function Confetti() {
  const pieces = Array.from({ length: 30 });
  const colors = ["#7C3AED", "#F59E0B", "#10B981", "#EF4444", "#3B82F6", "#FFD700"];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((_, i) => {
        const left = Math.random() * 100;
        const delay = Math.random() * 0.5;
        const duration = 2 + Math.random() * 1.5;
        const color = colors[i % colors.length];
        const size = 6 + Math.random() * 6;
        return (
          <motion.div
            key={i}
            initial={{ y: -20, x: 0, rotate: 0, opacity: 1 }}
            animate={{ y: "100vh", x: `${(Math.random() - 0.5) * 200}px`, rotate: 720, opacity: 0 }}
            transition={{ duration, delay, ease: "easeIn" }}
            style={{
              position: "absolute",
              left: `${left}%`,
              top: 0,
              width: size,
              height: size * 1.5,
              backgroundColor: color,
              borderRadius: 2,
            }}
          />
        );
      })}
    </div>
  );
}
