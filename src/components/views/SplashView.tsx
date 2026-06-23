"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Trophy, Zap, Shield, TrendingUp } from "lucide-react";
import { useAppStore } from "@/lib/store";

export function SplashView() {
  const { navigate, login } = useAppStore();
  const [stage, setStage] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    const timers: NodeJS.Timeout[] = [];
    timers.push(setTimeout(() => setStage(1), 200));
    timers.push(setTimeout(() => setStage(2), 800));
    timers.push(setTimeout(() => setStage(3), 1500));
    // Auto-login as demo user after 2.5s
    timers.push(setTimeout(() => {
      login();
      navigate("home");
    }, 2500));
    return () => timers.forEach(clearTimeout);
  }, [login, navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6">
      {/* Logo */}
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={stage >= 1 ? { scale: 1, opacity: 1 } : {}}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="relative"
      >
        <div className="flex h-24 w-24 items-center justify-center rounded-3xl gradient-brand glow-brand">
          <Trophy className="h-12 w-12 text-white" />
        </div>
        <motion.div
          initial={{ scale: 0 }}
          animate={stage >= 2 ? { scale: 1 } : {}}
          transition={{ type: "spring", stiffness: 400, damping: 15 }}
          className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-gold text-[10px] font-black text-base"
        >
          PRO
        </motion.div>
      </motion.div>

      {/* Tagline */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={stage >= 2 ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5 }}
        className="mt-6 text-center"
      >
        <h1 className="text-2xl font-bold text-text-1">TournamentHub Pro</h1>
        <p className="mt-1 text-sm text-text-2">Play. Compete. Win real money.</p>
      </motion.div>

      {/* Feature pills */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={stage >= 3 ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="mt-8 flex flex-wrap items-center justify-center gap-2"
      >
        <Pill icon={Zap} text="Instant UPI" />
        <Pill icon={Shield} text="Secure Wallet" />
        <Pill icon={TrendingUp} text="Live Leaderboards" />
      </motion.div>

      {/* Loading */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={stage >= 3 ? { opacity: 1 } : {}}
        className="mt-12 flex items-center gap-2 text-xs text-text-3"
      >
        <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand"></div>
        <span>Loading...</span>
      </motion.div>
    </div>
  );
}

function Pill({ icon: Icon, text }: { icon: React.ComponentType<{ className?: string }>; text: string }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-token bg-overlay px-3 py-1.5 text-xs font-medium text-text-2">
      <Icon className="h-3 w-3 text-brand" />
      {text}
    </span>
  );
}
