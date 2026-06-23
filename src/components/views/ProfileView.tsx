"use client";

import {
  User as UserIcon,
  Trophy,
  Wallet,
  Mail,
  Phone,
  Shield,
  Settings,
  ChevronRight,
  Gift,
  Bell,
  LogOut,
  Gamepad2,
  Edit3,
  Award,
  TrendingUp,
  Palette,
  FileText,
  HelpCircle,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { formatCurrency, initials, cn } from "@/lib/utils";

export function ProfileView() {
  const { user, wallet, navigate, logout, pushToast } = useAppStore();

  if (!user) return null;

  return (
    <div className="space-y-5 fade-in">
      {/* Profile header */}
      <div className="rounded-2xl border border-token bg-raised p-5">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl gradient-brand text-xl font-bold text-white sm:h-20 sm:w-20 sm:text-2xl">
              {initials(user.name)}
            </div>
            {user.kycStatus === "approved" && (
              <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-green-500 border-2 border-raised">
                <Shield className="h-3 w-3 text-white" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-lg font-bold text-text-1 sm:text-xl">{user.name}</h1>
              {user.kycStatus === "approved" && (
                <span className="rounded-md bg-green-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-400">
                  KYC
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-text-3">{user.email}</p>
            <p className="mt-0.5 text-xs text-text-3">+91 {user.phone}</p>
          </div>
          <button
            onClick={() => navigate("profile-edit")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2 transition-colors hover:text-text-1"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            onClick={() => navigate("profile-customize")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-brand/40 bg-brand/10 text-brand transition-colors hover:bg-brand/20"
            title="Customize Profile"
          >
            <Palette className="h-4 w-4" />
          </button>
        </div>

        {/* Referral code */}
        <div className="mt-4 rounded-xl border border-dashed border-brand/40 bg-brand/5 p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-text-3">Your Referral Code</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-brand">{user.referralCode}</p>
            </div>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(user.referralCode);
                pushToast({ title: "Referral code copied!", variant: "success" });
              }}
              className="rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-xs font-semibold text-brand transition-colors hover:bg-brand/20"
            >
              Copy Code
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <StatBox icon={Trophy} label="Played" value={user.tournamentsPlayed.toString()} color="#7C3AED" />
        <StatBox icon={Award} label="Won" value={user.tournamentsWon.toString()} color="#F59E0B" />
        <StatBox icon={TrendingUp} label="Earnings" value={formatCurrency(user.totalEarnings)} color="#10B981" />
      </div>

      {/* Wallet summary */}
      <button
        onClick={() => navigate("wallet")}
        className="w-full rounded-2xl border border-token bg-raised p-4 text-left transition-colors hover:border-brand/40"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/15">
              <Wallet className="h-5 w-5 text-green-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text-1">Total Balance</p>
              <p className="text-[11px] text-text-3">Main + Bonus + Winning</p>
            </div>
          </div>
          <p className="font-mono text-lg font-bold text-text-1">
            {formatCurrency(wallet.mainBalance + wallet.bonusBalance + wallet.winningBalance)}
          </p>
        </div>
      </button>

      {/* Menu */}
      <div className="overflow-hidden rounded-2xl border border-token bg-raised">
        <MenuItem icon={Trophy} label="Achievements & Badges" onClick={() => navigate("achievements")} badge="9/20" />
        <MenuItem icon={Award} label="Daily Challenges" onClick={() => navigate("daily-challenges")} badge="Quests" />
        <MenuItem icon={Palette} label="Customize Profile" onClick={() => navigate("profile-customize")} />
        <MenuItem icon={Gamepad2} label="My Matches" onClick={() => navigate("my-matches")} />
        <MenuItem icon={Gift} label="Referrals & Earnings" onClick={() => navigate("referral")} badge="₹50/refer" />
        <MenuItem icon={Bell} label="Notifications" onClick={() => navigate("notifications")} />
        <MenuItem icon={Shield} label="KYC Verification" onClick={() => navigate("kyc")} badge={user.kycStatus} />
        <MenuItem icon={FileText} label="Rules & Fair Play" onClick={() => navigate("rules")} />
        <MenuItem icon={HelpCircle} label="Support & Help" onClick={() => navigate("support")} />
        <MenuItem icon={Settings} label="Settings" onClick={() => navigate("settings")} />
      </div>

      {/* Admin access */}
      <button
        onClick={() => navigate("admin-dashboard")}
        className="w-full rounded-2xl border border-brand/30 bg-brand/5 p-4 text-left transition-colors hover:bg-brand/10"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg gradient-brand">
            <Shield className="h-5 w-5 text-white" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-text-1">Admin Dashboard</p>
            <p className="text-[11px] text-text-3">Manage tournaments, users, banners</p>
          </div>
          <ChevronRight className="h-4 w-4 text-text-3" />
        </div>
      </button>

      <button
        onClick={() => {
          logout();
          pushToast({ title: "Logged out", variant: "info" });
        }}
        className="w-full rounded-2xl border border-red-500/30 bg-red-500/5 p-4 text-left transition-colors hover:bg-red-500/10"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-500/15">
            <LogOut className="h-5 w-5 text-red-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-red-400">Logout</p>
            <p className="text-[11px] text-text-3">Sign out of your account</p>
          </div>
        </div>
      </button>

      <p className="pb-4 text-center text-[11px] text-text-3">
        TournamentHub Pro v1.0 · Made in India 🇮🇳
      </p>
    </div>
  );
}

function StatBox({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-token bg-raised p-3 text-center">
      <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}22` }}>
        <Icon className="h-4 w-4" style={{ color }} />
      </div>
      <p className="mt-2 font-mono text-base font-bold text-text-1">{value}</p>
      <p className="text-[10px] uppercase tracking-wide text-text-3">{label}</p>
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  badge,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  label: string;
  onClick: () => void;
  badge?: string;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 border-b border-token p-4 transition-colors last:border-b-0 hover:bg-overlay/50"
    >
      <Icon className="h-4 w-4 text-text-2" />
      <span className="flex-1 text-left text-sm font-medium text-text-1">{label}</span>
      {badge && (
        <span className="rounded-md bg-overlay px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-text-2">
          {badge}
        </span>
      )}
      <ChevronRight className="h-4 w-4 text-text-3" />
    </button>
  );
}
