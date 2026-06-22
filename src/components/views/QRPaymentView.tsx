"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, Clock, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { formatCurrency, countdown } from "@/lib/utils";

export function QRPaymentView() {
  const { navigate, navParams, addMoney, pushToast } = useAppStore();
  const amount = navParams.amount || 100;
  const [expiresAt] = useState(() => new Date(Date.now() + 5 * 60 * 1000).toISOString());
  const [timeLeft, setTimeLeft] = useState("");
  const [status, setStatus] = useState<"waiting" | "verifying" | "success">("waiting");
  const processedRef = useRef(false);

  // Idempotent payment processor — only runs once
  const processPayment = () => {
    if (processedRef.current) return;
    processedRef.current = true;
    setStatus("verifying");
    setTimeout(() => {
      setStatus("success");
      addMoney(amount, "main");
      if (amount >= 100) addMoney(50, "bonus");
      setTimeout(() => navigate("wallet-success", { amount }), 1500);
    }, 1500);
  };

  useEffect(() => {
    const tick = () => {
      const t = countdown(expiresAt);
      setTimeLeft(t);
      if (t === "00:00" && status === "waiting" && !processedRef.current) {
        pushToast({ title: "Payment expired", description: "Please try again.", variant: "destructive" });
        navigate("wallet-add");
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, status, navigate, pushToast]);

  // Simulate auto-success after 8s (will be no-op if user already clicked verify)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!processedRef.current) processPayment();
    }, 8000);
    return () => clearTimeout(timer);
  }, []);

  // QR code is mocked with a CSS pattern (we don't have a QR lib installed)
  // Use a deterministic grid pattern as a "QR code" placeholder
  const qrGrid = generateQrPattern(amount.toString());

  const urgentColor =
    timeLeft.startsWith("04") || timeLeft.startsWith("03") ? "#F59E0B" :
    timeLeft.startsWith("02") || timeLeft.startsWith("01") || timeLeft.startsWith("00") ? "#EF4444" :
    "#10B981";

  return (
    <div className="fade-in">
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate("wallet-add")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h1 className="text-xl font-bold text-text-1">Scan & Pay</h1>
      </div>

      <div className="mx-auto max-w-md space-y-5">
        {/* Status indicator */}
        <div className="flex items-center justify-center gap-2 text-sm">
          {status === "waiting" && (
            <>
              <Clock className="h-4 w-4 text-text-2" />
              <span className="text-text-2">Waiting for payment...</span>
            </>
          )}
          {status === "verifying" && (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-brand" />
              <span className="text-brand">Verifying payment...</span>
            </>
          )}
          {status === "success" && (
            <>
              <CheckCircle2 className="h-4 w-4 text-green-400" />
              <span className="text-green-400">Payment successful!</span>
            </>
          )}
        </div>

        {/* Amount + countdown */}
        <div className="rounded-2xl border border-token bg-raised p-5 text-center">
          <p className="text-xs uppercase tracking-wide text-text-3">Amount to Pay</p>
          <p className="mt-1 font-mono text-4xl font-bold text-gold">{formatCurrency(amount)}</p>
          <div className="mt-3 flex items-center justify-center gap-1.5">
            <Clock className="h-3.5 w-3.5" style={{ color: urgentColor }} />
            <span className="font-mono text-lg font-bold" style={{ color: urgentColor }}>
              {timeLeft}
            </span>
          </div>
        </div>

        {/* QR Code */}
        <div className="flex justify-center">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="relative rounded-2xl bg-white p-4"
          >
            <div className="grid grid-cols-[repeat(21,1fr)] gap-0.5" style={{ width: 240, height: 240 }}>
              {qrGrid.map((row, i) =>
                row.map((cell, j) => (
                  <div
                    key={`${i}-${j}`}
                    className="rounded-[1px]"
                    style={{
                      backgroundColor: cell ? "#000" : "transparent",
                    }}
                  />
                )),
              )}
            </div>
            {/* Corner markers */}
            <CornerMarker className="absolute left-2 top-2" />
            <CornerMarker className="absolute right-2 top-2" />
            <CornerMarker className="absolute left-2 bottom-2" />
            {/* Logo center */}
            <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-brand">
                <span className="text-[10px] font-black text-white">TH</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* UPI ID */}
        <div className="rounded-xl border border-token bg-raised p-4 text-center">
          <p className="text-[11px] uppercase tracking-wide text-text-3">Or pay via UPI ID</p>
          <p className="mt-1 font-mono text-sm font-bold text-text-1">tournamenthub@spacepay</p>
          <button
            onClick={() => pushToast({ title: "UPI ID copied", variant: "success" })}
            className="mt-2 text-xs font-semibold text-brand hover:underline"
          >
            Copy UPI ID
          </button>
        </div>

        {/* Instructions */}
        <div className="rounded-xl border border-token bg-overlay/50 p-4">
          <p className="text-xs font-semibold text-text-1">How to pay</p>
          <ol className="mt-2 space-y-1 text-[11px] text-text-2">
            <li>1. Open any UPI app (GPay, PhonePe, Paytm)</li>
            <li>2. Scan this QR code or pay to the UPI ID above</li>
            <li>3. Enter exactly <span className="font-mono font-bold text-gold">{formatCurrency(amount)}</span></li>
            <li>4. Payment will be detected automatically</li>
          </ol>
        </div>

        <button
          onClick={processPayment}
          disabled={status !== "waiting"}
          className="w-full rounded-xl border border-token bg-overlay py-3 text-sm font-semibold text-text-1 transition-colors hover:border-brand/40 disabled:opacity-50"
        >
          I've Paid — Verify Now
        </button>
      </div>
    </div>
  );
}

function CornerMarker({ className }: { className?: string }) {
  return (
    <div className={`${className} h-8 w-8 border-[3px] border-black`}>
      <div className="h-full w-full m-[3px] bg-black rounded-sm" />
    </div>
  );
}

// Generate a fake QR-like pattern from a seed
function generateQrPattern(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) & 0xffffffff;
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      hash = (hash * 1103515245 + 12345) & 0x7fffffff;
      grid[i][j] = (hash & 1) === 1;
    }
  }
  // Clear corners for markers
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      grid[i][j] = false;
      grid[i][size - 1 - j] = false;
      grid[size - 1 - i][j] = false;
    }
  }
  // Clear center for logo
  for (let i = 8; i < 13; i++) {
    for (let j = 8; j < 13; j++) {
      grid[i][j] = false;
    }
  }
  return grid;
}
