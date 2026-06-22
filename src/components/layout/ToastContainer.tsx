"use client";

import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const VARIANT_CONFIG = {
  success: { icon: CheckCircle2, color: "#10B981", bg: "rgba(16,185,129,0.15)" },
  destructive: { icon: AlertCircle, color: "#EF4444", bg: "rgba(239,68,68,0.15)" },
  warning: { icon: AlertTriangle, color: "#F59E0B", bg: "rgba(245,158,11,0.15)" },
  info: { icon: Info, color: "#3B82F6", bg: "rgba(59,130,246,0.15)" },
  default: { icon: Info, color: "#7C3AED", bg: "rgba(124,58,237,0.15)" },
};

export function ToastContainer() {
  const { toasts, dismissToast } = useAppStore();

  return (
    <div className="pointer-events-none fixed bottom-20 left-1/2 z-[60] w-full max-w-md -translate-x-1/2 space-y-2 px-4 md:bottom-6">
      <AnimatePresence>
        {toasts.map((toast) => {
          const config = VARIANT_CONFIG[toast.variant] || VARIANT_CONFIG.default;
          const Icon = config.icon;
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-token bg-raised p-3 shadow-2xl backdrop-blur-lg"
            >
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: config.bg }}
              >
                <Icon className="h-4 w-4" style={{ color: config.color }} />
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-sm font-semibold text-text-1">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-text-3">{toast.description}</p>
                )}
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                className="shrink-0 rounded-md p-1 text-text-3 hover:text-text-1"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
