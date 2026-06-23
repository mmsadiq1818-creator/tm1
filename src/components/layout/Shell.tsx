"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home,
  Gamepad2,
  Wallet,
  Trophy,
  User,
  Bell,
  Menu,
  X,
  Settings,
  Shield,
  LogOut,
  ChevronRight,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrency, initials } from "@/lib/utils";
import type { ViewKey } from "@/lib/types";

interface NavItem {
  key: ViewKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TABS: NavItem[] = [
  { key: "home", label: "Home", icon: Home },
  { key: "games", label: "Games", icon: Gamepad2 },
  { key: "wallet", label: "Wallet", icon: Wallet },
  { key: "leaderboard", label: "Ranks", icon: Trophy },
  { key: "profile", label: "Profile", icon: User },
];

export function Topbar() {
  const { user, wallet, navigate, currentView, notifications, logout } = useAppStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const totalBalance = wallet.mainBalance + wallet.bonusBalance + wallet.winningBalance;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-token bg-base/80 backdrop-blur-lg">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
          {/* Logo */}
          <button
            onClick={() => navigate("home")}
            className="flex items-center gap-2"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg gradient-brand glow-brand">
              <Trophy className="h-4 w-4 text-white" />
            </div>
            <div className="hidden sm:block">
              <p className="text-[15px] font-bold leading-none text-text-1">
                TournamentHub
              </p>
              <p className="mt-0.5 text-[10px] font-medium tracking-widest text-brand">
                PRO
              </p>
            </div>
          </button>

          {/* Desktop nav */}
          <nav className="mx-6 hidden flex-1 items-center gap-1 md:flex">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = currentView === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => navigate(tab.key)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-brand/15 text-brand"
                      : "text-text-2 hover:bg-overlay hover:text-text-1",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2 md:ml-0">
            {/* Balance pill — desktop */}
            <button
              onClick={() => navigate("wallet")}
              className="hidden items-center gap-2 rounded-lg border border-token bg-overlay px-3 py-1.5 text-sm transition-colors hover:border-brand/40 sm:flex"
            >
              <Wallet className="h-3.5 w-3.5 text-green-400" />
              <span className="font-mono font-semibold text-text-1">
                {formatCurrency(totalBalance)}
              </span>
            </button>

            {/* Notifications */}
            <button
              onClick={() => navigate("notifications")}
              className="relative rounded-lg border border-token bg-overlay p-2 text-text-2 transition-colors hover:border-brand/40 hover:text-text-1"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* User menu */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center gap-2 rounded-lg border border-token bg-overlay p-1 transition-colors hover:border-brand/40"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-md gradient-brand text-[11px] font-bold text-white">
                {user ? initials(user.name) : "?"}
              </div>
              <ChevronRight className={cn("h-3 w-3 text-text-3 transition-transform", menuOpen && "rotate-90")} />
            </button>
          </div>
        </div>
      </header>

      {/* User dropdown */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setMenuOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              className="absolute right-4 top-14 z-50 w-64 overflow-hidden rounded-xl border border-token bg-raised shadow-2xl sm:right-6"
            >
              <div className="border-b border-token p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg gradient-brand text-sm font-bold text-white">
                    {user ? initials(user.name) : "?"}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text-1">{user?.name}</p>
                    <p className="truncate text-xs text-text-3">{user?.email}</p>
                  </div>
                </div>
              </div>
              <div className="p-1.5">
                <MenuItem icon={User} label="Profile" onClick={() => { navigate("profile"); setMenuOpen(false); }} />
                <MenuItem icon={Settings} label="Settings" onClick={() => { navigate("settings"); setMenuOpen(false); }} />
                <MenuItem icon={Shield} label="Admin Dashboard" onClick={() => { navigate("admin-dashboard"); setMenuOpen(false); }} />
                <div className="my-1 h-px bg-border-token" />
                <MenuItem icon={LogOut} label="Logout" danger onClick={() => { logout(); setMenuOpen(false); }} />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        danger
          ? "text-red-400 hover:bg-red-500/10"
          : "text-text-2 hover:bg-overlay hover:text-text-1",
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

export function BottomNav() {
  const { currentView, navigate } = useAppStore();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-token bg-base/95 backdrop-blur-lg md:hidden">
      <div className="mx-auto flex max-w-md items-center justify-around px-2 py-1.5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = currentView === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => navigate(tab.key)}
              className={cn(
                "relative flex flex-1 flex-col items-center gap-1 rounded-lg py-1.5 transition-colors",
                active ? "text-brand" : "text-text-3",
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[10px] font-medium">{tab.label}</span>
              {active && (
                <motion.div
                  layoutId="bottom-nav-active"
                  className="absolute -top-0.5 h-0.5 w-8 rounded-full bg-brand"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
