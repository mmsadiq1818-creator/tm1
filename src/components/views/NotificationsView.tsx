"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  Wallet,
  Trophy,
  Shield,
  AlertCircle,
  CheckCheck,
  ChevronLeft,
  Search,
  Trash2,
  ChevronRight,
  Inbox,
  Sparkles,
  Users,
  Megaphone,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { relativeTime, cn } from "@/lib/utils";
import type { NotificationItem } from "@/lib/types";

type TypeFilter = "all" | "unread" | "wallet" | "tournament" | "withdrawal" | "achievement" | "system";

const TYPE_FILTERS: { key: TypeFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "wallet", label: "Wallet" },
  { key: "tournament", label: "Tournament" },
  { key: "withdrawal", label: "Withdrawals" },
  { key: "achievement", label: "Achievements" },
  { key: "system", label: "System" },
];

const TYPE_META: Record<string, { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; color: string; bg: string }> = {
  wallet: { icon: Wallet, color: "#10B981", bg: "rgba(16,185,129,0.15)" },
  tournament: { icon: Trophy, color: "#F59E0B", bg: "rgba(245,158,11,0.15)" },
  match: { icon: Trophy, color: "#7C3AED", bg: "rgba(124,58,237,0.15)" },
  system: { icon: Shield, color: "#3B82F6", bg: "rgba(59,130,246,0.15)" },
  withdrawal: { icon: AlertCircle, color: "#F59E0B", bg: "rgba(245,158,11,0.15)" },
  banner: { icon: Megaphone, color: "#7C3AED", bg: "rgba(124,58,237,0.15)" },
  achievement: { icon: Sparkles, color: "#F59E0B", bg: "rgba(245,158,11,0.15)" },
  referral: { icon: Users, color: "#7C3AED", bg: "rgba(124,58,237,0.15)" },
};

function getDateGroup(iso: string): { label: string; key: string } {
  const date = new Date(iso);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart.getTime() - 24 * 3600 * 1000);
  const weekStart = new Date(todayStart.getTime() - 7 * 24 * 3600 * 1000);
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (dateStart.getTime() >= todayStart.getTime()) {
    return { label: "Today", key: "today" };
  }
  if (dateStart.getTime() >= yesterdayStart.getTime()) {
    return { label: "Yesterday", key: "yesterday" };
  }
  if (dateStart.getTime() >= weekStart.getTime()) {
    return { label: "This Week", key: "week" };
  }
  return {
    label: date.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
    key: `${date.getFullYear()}-${date.getMonth()}`,
  };
}

export function NotificationsView() {
  const { notifications, markNotificationRead, markAllNotificationsRead, navigate, pushToast } = useAppStore();
  const [filter, setFilter] = useState<TypeFilter>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);

  const filtered = useMemo(() => {
    return notifications
      .filter((n) => {
        if (filter === "all") return true;
        if (filter === "unread") return !n.isRead;
        return n.type === filter;
      })
      .filter(
        (n) =>
          !search ||
          n.title.toLowerCase().includes(search.toLowerCase()) ||
          n.body.toLowerCase().includes(search.toLowerCase()),
      );
  }, [notifications, filter, search]);

  // Group by date
  const grouped = useMemo(() => {
    const groups: { label: string; key: string; items: NotificationItem[] }[] = [];
    filtered.forEach((n) => {
      const group = getDateGroup(n.createdAt);
      let existing = groups.find((g) => g.key === group.key);
      if (!existing) {
        existing = { ...group, items: [] };
        groups.push(existing);
      }
      existing.items.push(n);
    });
    return groups;
  }, [filtered]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const filteredUnreadCount = filtered.filter((n) => !n.isRead).length;

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    setSelected(new Set(filtered.map((n) => n.id)));
  };

  const clearSelection = () => {
    setSelected(new Set());
    setSelectMode(false);
  };

  const markSelectedRead = () => {
    selected.forEach((id) => markNotificationRead(id));
    pushToast({
      title: `${selected.size} notification${selected.size === 1 ? "" : "s"} marked as read`,
      variant: "success",
    });
    clearSelection();
  };

  return (
    <div className="space-y-4 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("home")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-text-1">Notifications</h1>
            <p className="text-[11px] text-text-3">
              {notifications.length} total · {unreadCount} unread
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setSelectMode(!selectMode);
              if (selectMode) clearSelection();
            }}
            className={cn(
              "rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
              selectMode
                ? "border-brand bg-brand/15 text-brand"
                : "border-token bg-overlay text-text-2 hover:text-text-1",
            )}
          >
            {selectMode ? "Cancel" : "Select"}
          </button>
          {unreadCount > 0 && !selectMode && (
            <button
              onClick={() => {
                markAllNotificationsRead();
                pushToast({ title: "All marked as read", variant: "info" });
              }}
              className="flex items-center gap-1 rounded-lg border border-brand/40 bg-brand/10 px-2.5 py-1.5 text-xs font-semibold text-brand"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all
            </button>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-3" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search notifications..."
          className="w-full rounded-xl border border-token bg-overlay py-2.5 pl-10 pr-4 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
        />
      </div>

      {/* Type filters */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
        {TYPE_FILTERS.map((f) => {
          const count =
            f.key === "all"
              ? notifications.length
              : f.key === "unread"
                ? unreadCount
                : notifications.filter((n) => n.type === f.key).length;
          return (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                filter === f.key
                  ? "border-brand bg-brand/15 text-brand"
                  : "border-token bg-overlay text-text-2 hover:border-brand/40",
              )}
            >
              {f.label}
              {count > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[9px] font-bold",
                    f.key === "unread" ? "bg-red-500 text-white" : "bg-base/50 text-text-3",
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bulk actions bar */}
      <AnimatePresence>
        {selectMode && selected.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex items-center gap-2 rounded-xl border border-brand/40 bg-brand/5 p-2"
          >
            <span className="px-2 text-xs font-semibold text-text-1">
              {selected.size} selected
            </span>
            <button
              onClick={selectAll}
              className="rounded-md bg-overlay px-2 py-1 text-[11px] font-semibold text-text-2 hover:text-text-1"
            >
              Select all
            </button>
            <button
              onClick={markSelectedRead}
              className="flex items-center gap-1 rounded-md bg-green-500/15 px-2 py-1 text-[11px] font-semibold text-green-400"
            >
              <CheckCheck className="h-3 w-3" />
              Mark read
            </button>
            <button
              onClick={clearSelection}
              className="ml-auto rounded-md bg-overlay px-2 py-1 text-[11px] font-semibold text-text-2"
            >
              Clear
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Notifications grouped by date */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-token bg-raised py-16 text-center">
          <Inbox className="mx-auto h-10 w-10 text-text-3" />
          <p className="mt-3 text-sm font-medium text-text-2">
            {search ? "No matches found" : "No notifications"}
          </p>
          <p className="mt-1 text-xs text-text-3">
            {search ? "Try a different search term" : "You're all caught up!"}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <div key={group.key}>
              <div className="mb-2 flex items-center gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-3">
                  {group.label}
                </h3>
                <span className="text-[10px] text-text-3">
                  {group.items.length} item{group.items.length === 1 ? "" : "s"}
                </span>
                {group.items.some((n) => !n.isRead) && (
                  <span className="rounded-full bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold text-red-400">
                    {group.items.filter((n) => !n.isRead).length} new
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {group.items.map((n) => (
                  <NotificationRow
                    key={n.id}
                    notification={n}
                    onRead={() => markNotificationRead(n.id)}
                    onSelect={() => toggleSelect(n.id)}
                    isSelected={selected.has(n.id)}
                    selectMode={selectMode}
                    onAction={() => {
                      if (n.actionView) {
                        navigate(n.actionView, n.actionParams);
                      }
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filtered count footer */}
      {filtered.length > 0 && (
        <p className="text-center text-[11px] text-text-3">
          Showing {filtered.length} of {notifications.length} notifications
          {filteredUnreadCount > 0 && ` · ${filteredUnreadCount} unread`}
        </p>
      )}
    </div>
  );
}

function NotificationRow({
  notification,
  onRead,
  onSelect,
  isSelected,
  selectMode,
  onAction,
}: {
  notification: NotificationItem;
  onRead: () => void;
  onSelect: () => void;
  isSelected: boolean;
  selectMode: boolean;
  onAction: () => void;
}) {
  const meta = TYPE_META[notification.type] || TYPE_META.system;
  const Icon = meta.icon;
  const isHighPriority = notification.priority === "high";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3 transition-colors",
        notification.isRead
          ? "border-token bg-raised"
          : "border-brand/30 bg-brand/5",
        isHighPriority && !notification.isRead && "border-gold/40 bg-gold/5",
        isSelected && "ring-2 ring-brand",
      )}
    >
      {selectMode && (
        <button
          onClick={onSelect}
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
            isSelected ? "border-brand bg-brand text-white" : "border-text-3",
          )}
        >
          {isSelected && <CheckCheck className="h-3.5 w-3.5" />}
        </button>
      )}

      <button
        onClick={() => {
          onRead();
          if (notification.actionView) onAction();
        }}
        className="flex flex-1 items-start gap-3 text-left"
      >
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: meta.bg }}
        >
          <Icon className="h-4 w-4" style={{ color: meta.color }} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className={cn("text-sm", notification.isRead ? "font-medium text-text-2" : "font-bold text-text-1")}>
              {notification.title}
            </p>
            <span className="shrink-0 text-[10px] text-text-3">
              {relativeTime(notification.createdAt)}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-text-3">{notification.body}</p>
          {notification.actionLabel && notification.actionView && (
            <span className="mt-1.5 inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand">
              {notification.actionLabel}
              <ChevronRight className="h-3 w-3" />
            </span>
          )}
        </div>
      </button>

      {!notification.isRead && !selectMode && (
        <button
          onClick={onRead}
          className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand"
          aria-label="Mark as read"
        />
      )}
    </motion.div>
  );
}
