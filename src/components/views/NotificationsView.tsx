"use client";

import {
  Bell,
  Wallet,
  Trophy,
  Shield,
  AlertCircle,
  CheckCheck,
  ChevronLeft,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { relativeTime, cn } from "@/lib/utils";
import type { NotificationItem } from "@/lib/types";

const TYPE_META: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string; bg: string }> = {
  wallet: { icon: Wallet, color: "#10B981", bg: "rgba(16,185,129,0.15)" },
  tournament: { icon: Trophy, color: "#F59E0B", bg: "rgba(245,158,11,0.15)" },
  match: { icon: Trophy, color: "#7C3AED", bg: "rgba(124,58,237,0.15)" },
  system: { icon: Shield, color: "#3B82F6", bg: "rgba(59,130,246,0.15)" },
  withdrawal: { icon: AlertCircle, color: "#F59E0B", bg: "rgba(245,158,11,0.15)" },
  banner: { icon: Bell, color: "#7C3AED", bg: "rgba(124,58,237,0.15)" },
};

export function NotificationsView() {
  const { notifications, markNotificationRead, markAllNotificationsRead, navigate, pushToast } = useAppStore();

  return (
    <div className="space-y-4 fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("home")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h1 className="text-xl font-bold text-text-1">Notifications</h1>
        </div>
        {notifications.some((n) => !n.isRead) && (
          <button
            onClick={() => {
              markAllNotificationsRead();
              pushToast({ title: "All marked as read", variant: "info" });
            }}
            className="flex items-center gap-1 text-xs font-medium text-brand hover:underline"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-token bg-raised py-16 text-center">
          <Bell className="mx-auto h-10 w-10 text-text-3" />
          <p className="mt-3 text-sm font-medium text-text-2">No notifications</p>
          <p className="mt-1 text-xs text-text-3">You're all caught up!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <NotificationRow key={n.id} n={n} onRead={() => markNotificationRead(n.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationRow({ n, onRead }: { n: NotificationItem; onRead: () => void }) {
  const meta = TYPE_META[n.type] || TYPE_META.system;
  const Icon = meta.icon;

  return (
    <button
      onClick={onRead}
      className={cn(
        "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors",
        n.isRead
          ? "border-token bg-raised"
          : "border-brand/30 bg-brand/5",
      )}
    >
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
        style={{ backgroundColor: meta.bg }}
      >
        <Icon className="h-4 w-4" style={{ color: meta.color }} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className={cn("text-sm", n.isRead ? "font-medium text-text-2" : "font-bold text-text-1")}>
            {n.title}
          </p>
          <span className="shrink-0 text-[10px] text-text-3">{relativeTime(n.createdAt)}</span>
        </div>
        <p className="mt-0.5 text-xs text-text-3">{n.body}</p>
      </div>
      {!n.isRead && (
        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" />
      )}
    </button>
  );
}
