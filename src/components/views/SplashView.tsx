"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useAppStore } from "@/lib/store";

export function SplashView() {
  const { navigate, login } = useAppStore();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Animate the loading progress bar from 0 to 100 over ~2.5s
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(interval);
          return 100;
        }
        return p + 2;
      });
    }, 50);

    // Auto-login as demo user after 2.5s
    const timer = setTimeout(() => {
      login();
      navigate("home");
    }, 2500);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [login, navigate]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-base">
      {/* Full-screen splash image — object-contain fits the ENTIRE image (no cropping at top or bottom) */}
      <img
        src="/splash.png"
        alt="TournamentHub Pro — Loading"
        className="absolute inset-0 m-auto max-h-full max-w-full object-contain"
      />

      {/* Loading progress bar at the bottom */}
      <div className="absolute bottom-0 left-0 right-0 z-10 p-6">
        <div className="mx-auto max-w-md">
          <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-white/80">
            <span>Loading…</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
            <motion.div
              className="h-full rounded-full bg-white"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1.5 text-center text-[9px] text-white/60">
            Preparing the ultimate battle experience
          </p>
        </div>
      </div>
    </div>
  );
}
