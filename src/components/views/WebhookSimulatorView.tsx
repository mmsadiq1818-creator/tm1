"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  Key,
  Lock,
  CheckCircle2,
  XCircle,
  Info,
  Play,
  RotateCcw,
  Zap,
  AlertTriangle,
  Database,
  Bell,
  ChevronLeft,
} from "lucide-react";
import {
  simulateWebhookVerification,
  createSampleOrder,
  type WebhookSimulationResult,
  type StoredOrder,
  type WebhookPayload,
  SPACEPAY_SECRET_DISPLAY,
} from "@/lib/webhook-sim";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrency } from "@/lib/utils";

type Scenario = "valid" | "tampered-sig" | "amount-mismatch" | "duplicate" | "failed";

const SCENARIOS: { key: Scenario; label: string; desc: string; color: string }[] = [
  { key: "valid", label: "Valid Success", desc: "Legit payment · should credit wallet", color: "#10B981" },
  { key: "tampered-sig", label: "Tampered Signature", desc: "Attacker modifies body · must reject", color: "#EF4444" },
  { key: "amount-mismatch", label: "Amount Mismatch", desc: "Webhook amount ≠ stored amount", color: "#F59E0B" },
  { key: "duplicate", label: "Duplicate Webhook", desc: "Already-success order · idempotent return", color: "#3B82F6" },
  { key: "failed", label: "Payment Failed", desc: "User's payment failed at UPI", color: "#94A3B8" },
];

export function WebhookSimulatorView() {
  const [scenario, setScenario] = useState<Scenario>("valid");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<WebhookSimulationResult | null>(null);
  const [order, setOrder] = useState<StoredOrder | null>(null);
  const [payload, setPayload] = useState<WebhookPayload | null>(null);
  const [balanceBefore, setBalanceBefore] = useState(1250);

  const handleRun = async () => {
    setRunning(true);
    setResult(null);

    // Build order + payload based on scenario
    const sample = createSampleOrder(balanceBefore);
    let o = sample.order;
    let p = { ...sample.payload };

    if (scenario === "duplicate") {
      o.status = "success"; // already succeeded
    }
    if (scenario === "amount-mismatch") {
      p.amount = 50100; // ₹501 instead of ₹500
    }
    if (scenario === "failed") {
      p.status = "failed";
    }

    setOrder(o);
    setPayload(p);

    // Run verification
    const options: Parameters<typeof simulateWebhookVerification>[2] = {
      tamperSignature: scenario === "tampered-sig",
      tamperAmount: scenario === "amount-mismatch",
      alreadySuccess: scenario === "duplicate",
      userBalanceBefore: balanceBefore,
    };

    // Small delay for visual effect
    await new Promise((r) => setTimeout(r, 600));
    const r = await simulateWebhookVerification(o, p, options);
    setResult(r);
    setRunning(false);

    // Update balance if credited
    if (r.finalStatus === "credited" && r.newBalance !== undefined) {
      setBalanceBefore(r.newBalance);
    }
  };

  const handleReset = () => {
    setResult(null);
    setOrder(null);
    setPayload(null);
    setBalanceBefore(1250);
  };

  return (
    <div className="space-y-5 fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => useAppStore.getState().navigate("admin-dashboard")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-brand" />
            <h1 className="text-xl font-bold text-text-1">SpacePay Webhook Simulator</h1>
          </div>
          <p className="text-[11px] text-text-3">
            Step-by-step signature verification · timingSafeEqual · idempotency · amount cross-check
          </p>
        </div>
      </div>

      {/* Secret key banner */}
      <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3">
        <div className="flex items-start gap-2">
          <Key className="h-4 w-4 shrink-0 text-orange-400 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-orange-300">SPACEPAY_SECRET_KEY (server-side only)</p>
            <p className="mt-1 font-mono text-[11px] text-orange-200/80 break-all">
              {SPACEPAY_SECRET_DISPLAY}
            </p>
            <p className="mt-1 text-[10px] text-orange-200/60">
              ⚠️ Never logged, never sent to client. Used only for HMAC verification on the server.
            </p>
          </div>
        </div>
      </div>

      {/* User balance display */}
      <div className="rounded-2xl border border-token bg-raised p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-text-3">Test User Wallet</p>
            <p className="mt-1 font-mono text-2xl font-bold text-text-1">
              {formatCurrency(balanceBefore)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wide text-text-3">Order Amount</p>
            <p className="mt-1 font-mono text-lg font-bold text-gold">₹500.00</p>
          </div>
        </div>
      </div>

      {/* Scenario selector */}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-2">Test Scenario</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SCENARIOS.map((s) => (
            <button
              key={s.key}
              onClick={() => { setScenario(s.key); setResult(null); }}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors",
                scenario === s.key
                  ? "border-transparent"
                  : "border-token bg-overlay hover:border-brand/40",
              )}
              style={scenario === s.key ? { backgroundColor: `${s.color}22`, borderColor: `${s.color}66` } : undefined}
            >
              <div className="flex items-center gap-2">
                <div
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <p className="text-sm font-bold text-text-1">{s.label}</p>
              </div>
              <p className="mt-1 text-[11px] text-text-3">{s.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex gap-2">
        <button
          onClick={handleRun}
          disabled={running}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl gradient-brand py-3 text-sm font-bold text-white transition-transform active:scale-95 disabled:opacity-50"
        >
          {running ? (
            <>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              >
                <RotateCcw className="h-4 w-4" />
              </motion.div>
              Verifying...
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Simulate Webhook
            </>
          )}
        </button>
        <button
          onClick={handleReset}
          className="rounded-xl border border-token bg-overlay px-4 py-3 text-sm font-semibold text-text-2"
        >
          Reset
        </button>
      </div>

      {/* Stored order (mock DB) */}
      {order && (
        <div className="rounded-2xl border border-token bg-raised p-4">
          <div className="flex items-center gap-2 mb-2">
            <Database className="h-4 w-4 text-text-3" />
            <h3 className="text-xs font-bold uppercase tracking-wide text-text-2">Stored Order (DB)</h3>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <DBField label="orderId" value={order.orderId} />
            <DBField label="userId" value={order.userId} />
            <DBField label="amount" value={`₹${order.amountRupees}`} />
            <DBField label="status" value={order.status} highlight={order.status === "success" ? "green" : "yellow"} />
          </div>
        </div>
      )}

      {/* Webhook payload (raw body) */}
      {payload && (
        <div className="rounded-2xl border border-token bg-raised p-4">
          <div className="flex items-center gap-2 mb-2">
            <Zap className="h-4 w-4 text-orange-400" />
            <h3 className="text-xs font-bold uppercase tracking-wide text-text-2">Incoming Webhook (raw body)</h3>
          </div>
          <pre className="overflow-x-auto rounded-lg bg-base p-3 font-mono text-[11px] leading-relaxed text-text-2">
{`POST /api/v1/payments/webhook
X-SpacePay-Signature: ${result?.receivedSignature?.slice(0, 32) || "<computed>"}...

${JSON.stringify(payload, null, 2)}`}
          </pre>
        </div>
      )}

      {/* Verification steps */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-2"
          >
            <h3 className="flex items-center gap-2 text-sm font-bold text-text-1">
              <Shield className="h-4 w-4 text-brand" />
              Verification Pipeline
            </h3>

            {result.results.map((step, i) => (
              <motion.div
                key={step.step}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08 }}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3",
                  step.status === "pass" && "border-green-500/30 bg-green-500/5",
                  step.status === "fail" && "border-red-500/30 bg-red-500/5",
                  step.status === "info" && "border-blue-500/30 bg-blue-500/5",
                )}
              >
                <div
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                    step.status === "pass" && "bg-green-500/15",
                    step.status === "fail" && "bg-red-500/15",
                    step.status === "info" && "bg-blue-500/15",
                  )}
                >
                  {step.status === "pass" && <CheckCircle2 className="h-4 w-4 text-green-400" />}
                  {step.status === "fail" && <XCircle className="h-4 w-4 text-red-400" />}
                  {step.status === "info" && <Info className="h-4 w-4 text-blue-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-bold text-text-1">
                      <span className="text-text-3 mr-1.5">#{step.step}</span>
                      {step.name}
                    </p>
                    {step.durationMs > 0 && (
                      <span className="font-mono text-[10px] text-text-3">{step.durationMs}ms</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-text-2 break-all">{step.detail}</p>
                </div>
              </motion.div>
            ))}

            {/* Final result banner */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5 }}
              className={cn(
                "mt-4 overflow-hidden rounded-2xl border-2 p-4",
                result.finalStatus === "credited" && "border-green-500/40 bg-green-500/10",
                result.finalStatus === "rejected" && "border-red-500/40 bg-red-500/10",
                result.finalStatus === "duplicate" && "border-blue-500/40 bg-blue-500/10",
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-2xl",
                    result.finalStatus === "credited" && "bg-green-500/20",
                    result.finalStatus === "rejected" && "bg-red-500/20",
                    result.finalStatus === "duplicate" && "bg-blue-500/20",
                  )}
                >
                  {result.finalStatus === "credited" && <CheckCircle2 className="h-6 w-6 text-green-400" />}
                  {result.finalStatus === "rejected" && <XCircle className="h-6 w-6 text-red-400" />}
                  {result.finalStatus === "duplicate" && <Info className="h-6 w-6 text-blue-400" />}
                </div>
                <div className="flex-1">
                  <p
                    className={cn(
                      "text-lg font-bold",
                      result.finalStatus === "credited" && "text-green-400",
                      result.finalStatus === "rejected" && "text-red-400",
                      result.finalStatus === "duplicate" && "text-blue-400",
                    )}
                  >
                    {result.finalStatus === "credited" && "Payment Credited ✓"}
                    {result.finalStatus === "rejected" && "Webhook Rejected"}
                    {result.finalStatus === "duplicate" && "Duplicate (Ignored)"}
                  </p>
                  <p className="text-xs text-text-3">
                    {result.finalStatus === "credited" && `₹500 added to user wallet · new balance ${formatCurrency(result.newBalance || 0)}`}
                    {result.finalStatus === "rejected" && "No wallet mutation · logged for investigation"}
                    {result.finalStatus === "duplicate" && "Already-success order · idempotent return (HTTP 200)"}
                  </p>
                </div>
                {result.finalStatus === "credited" && (
                  <Bell className="h-5 w-5 text-green-400" />
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Security checklist */}
      <div className="rounded-2xl border border-token bg-raised p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-text-1">
          <AlertTriangle className="h-4 w-4 text-orange-400" />
          Security Checklist (matches production spec)
        </h3>
        <div className="mt-3 space-y-1.5 text-xs">
          {[
            "HMAC-SHA256 signature verified BEFORE any DB read/write",
            "crypto.timingSafeEqual used for signature comparison (no short-circuit)",
            "Raw body parsed AFTER signature verification (prevents JSON injection)",
            "Amount cross-verified: webhook paise/100 must match stored rupees ±₹0.01",
            "Idempotency: unique reference index prevents double-credit on duplicate webhook",
            "Wallet mutation wrapped in MongoDB session (ACID)",
            "Notification + AuditLog entry created AFTER successful credit",
            "No secrets logged — signature never appears in logs",
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-2">
              <CheckCircle2 className="h-3 w-3 shrink-0 text-green-400 mt-0.5" />
              <span className="text-text-2">{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DBField({ label, value, highlight }: { label: string; value: string; highlight?: "green" | "yellow" }) {
  return (
    <div className="rounded-lg bg-overlay p-2">
      <p className="text-[9px] uppercase tracking-wide text-text-3">{label}</p>
      <p
        className={cn(
          "mt-0.5 font-mono text-xs font-bold truncate",
          highlight === "green" && "text-green-400",
          highlight === "yellow" && "text-yellow-400",
          !highlight && "text-text-1",
        )}
      >
        {value}
      </p>
    </div>
  );
}
