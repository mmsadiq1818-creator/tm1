"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Megaphone,
  Trophy,
  Users,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  Plus,
  Ban,
  Shield,
  Activity,
  IndianRupee,
  Crown,
  Lock,
  Download,
  Filter,
  BarChart3,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
} from "recharts";
import { useAppStore } from "@/lib/store";
import { Header } from "./AddMoneyView";
import { formatCurrency, formatCurrencyCompact, relativeTime, bannerTypeMeta, cn } from "@/lib/utils";
import type { BannerType, TargetScreen } from "@/lib/types";
import { ResultsDeclarationModal } from "@/components/tournament/ResultsDeclarationModal";

type AdminTab = "dashboard" | "banners" | "tournaments" | "users" | "withdrawals" | "wallets";

export function AdminDashboardView() {
  const [tab, setTab] = useState<AdminTab>("dashboard");
  const { navigate } = useAppStore();

  return (
    <div className="space-y-5 fade-in">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("home")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-text-1">Admin Dashboard</h1>
          <p className="text-[11px] text-text-3">Manage platform operations</p>
        </div>
        <button
          onClick={() => navigate("admin-webhook")}
          className="flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 px-3 py-1.5 text-xs font-bold text-orange-400 transition-colors hover:bg-orange-500/20"
        >
          <Lock className="h-3.5 w-3.5" />
          Webhook Sim
        </button>
        <button
          onClick={() => navigate("admin-match-pricing")}
          className="flex items-center gap-1.5 rounded-lg border border-green-500/40 bg-green-500/10 px-3 py-1.5 text-xs font-bold text-green-400 transition-colors hover:bg-green-500/20"
        >
          <IndianRupee className="h-3.5 w-3.5" />
          Match Pricing
        </button>
        <button
          onClick={() => navigate("admin-super")}
          className="flex items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-bold text-gold transition-colors hover:bg-gold/20"
        >
          <Crown className="h-3.5 w-3.5" />
          Super Admin
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
        {([
          { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
          { key: "banners", label: "Banners", icon: Megaphone },
          { key: "tournaments", label: "Tournaments", icon: Trophy },
          { key: "users", label: "Users", icon: Users },
          { key: "wallets", label: "Wallets", icon: IndianRupee },
          { key: "withdrawals", label: "Withdrawals", icon: Wallet },
        ] as { key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[]).map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
              tab === t.key
                ? "bg-brand text-white"
                : "border border-token bg-overlay text-text-2 hover:border-brand/40",
            )}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "dashboard" && <DashboardTab />}
      {tab === "banners" && <BannersTab />}
      {tab === "tournaments" && <TournamentsTab />}
      {tab === "users" && <UsersTab />}
      {tab === "wallets" && <WalletsTab />}
      {tab === "withdrawals" && <WithdrawalsTab />}
    </div>
  );
}

// ============================================================
// DASHBOARD TAB
// ============================================================
function DashboardTab() {
  const { adminMetrics, revenueChart, adminActivity } = useAppStore();

  const metrics = [
    { label: "Total Users", value: adminMetrics.totalUsers.toLocaleString("en-IN"), change: "+312 today", icon: Users, color: "#7C3AED" },
    { label: "Total Revenue", value: formatCurrencyCompact(adminMetrics.totalRevenue), change: `+${formatCurrency(adminMetrics.revenueToday)} today`, icon: IndianRupee, color: "#10B981" },
    { label: "Active Tournaments", value: adminMetrics.activeTournaments.toString(), change: "Live now", icon: Trophy, color: "#F59E0B" },
    { label: "Completed", value: adminMetrics.completedTournaments.toLocaleString("en-IN"), change: "All time", icon: CheckCircle2, color: "#3B82F6" },
    { label: "Pending Withdrawals", value: adminMetrics.pendingWithdrawals.toString(), change: formatCurrency(adminMetrics.pendingWithdrawalsAmount), icon: AlertCircle, color: "#EF4444" },
    { label: "Active Banners", value: adminMetrics.activeBanners.toString(), change: "Live", icon: Megaphone, color: "#7C3AED" },
    { label: "New This Week", value: adminMetrics.newUsersThisWeek.toLocaleString("en-IN"), change: "+18% vs last week", icon: TrendingUp, color: "#10B981" },
    { label: "Users Today", value: adminMetrics.usersToday.toString(), change: "New signups", icon: Activity, color: "#3B82F6" },
  ];

  return (
    <div className="space-y-5">
      {/* Metric cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map((m, i) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="rounded-xl border border-token bg-raised p-4"
          >
            <div className="flex items-center justify-between">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${m.color}22` }}
              >
                <m.icon className="h-4 w-4" style={{ color: m.color }} />
              </div>
            </div>
            <p className="mt-3 font-mono text-xl font-bold text-text-1">{m.value}</p>
            <p className="text-[10px] uppercase tracking-wide text-text-3">{m.label}</p>
            <p className="mt-1 text-[11px] font-medium" style={{ color: m.color }}>{m.change}</p>
          </motion.div>
        ))}
      </div>

      {/* Revenue chart */}
      <div className="rounded-2xl border border-token bg-raised p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-text-1">Revenue & Deposits</h3>
            <p className="text-[11px] text-text-3">Last 30 days</p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-brand"></span>
              <span className="text-text-2">Revenue</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-green-400"></span>
              <span className="text-text-2">Deposits</span>
            </span>
          </div>
        </div>
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={revenueChart}>
              <defs>
                <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7C3AED" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#7C3AED" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="depGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#2E2E58" />
              <XAxis dataKey="day" tick={{ fill: "#64748B", fontSize: 10 }} stroke="#2E2E58" />
              <YAxis tick={{ fill: "#64748B", fontSize: 10 }} stroke="#2E2E58" tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1A1A35",
                  border: "1px solid #2E2E58",
                  borderRadius: 12,
                  fontSize: 12,
                }}
                labelStyle={{ color: "#94A3B8" }}
                formatter={(value: number) => formatCurrency(value)}
              />
              <Area type="monotone" dataKey="deposits" stroke="#10B981" strokeWidth={2} fill="url(#depGradient)" />
              <Area type="monotone" dataKey="revenue" stroke="#7C3AED" strokeWidth={2} fill="url(#revGradient)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Activity feed */}
      <div className="rounded-2xl border border-token bg-raised p-4">
        <h3 className="text-sm font-bold text-text-1">Recent Activity</h3>
        <div className="mt-3 space-y-2">
          {adminActivity.map((a) => (
            <div key={a.id} className="flex items-center gap-3 text-xs">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-overlay">
                <Activity className="h-3.5 w-3.5 text-text-3" />
              </div>
              <p className="flex-1 text-text-2">{a.text}</p>
              <span className="text-text-3">{relativeTime(a.time)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// BANNERS TAB
// ============================================================
function BannersTab() {
  const { banners, createBanner, deactivateBanner, pushQuickAlert, quickAlertPresets, pushToast } = useAppStore();
  const [form, setForm] = useState({
    type: "info" as BannerType,
    title: "",
    subtitle: "",
    ctaText: "",
    targetScreen: "all" as TargetScreen,
    priority: 5,
    isDismissible: true,
  });

  const handleCreate = () => {
    if (!form.title.trim()) {
      pushToast({ title: "Title required", variant: "destructive" });
      return;
    }
    createBanner({
      type: form.type,
      title: form.title,
      subtitle: form.subtitle || undefined,
      ctaText: form.ctaText || undefined,
      ctaAction: form.ctaText ? "navigate:tournaments" : undefined,
      targetScreen: form.targetScreen,
      priority: form.priority,
      isDismissible: form.isDismissible,
    });
    pushToast({ title: "Banner published!", description: "Pushed to all users in real-time.", variant: "success" });
    setForm({ ...form, title: "", subtitle: "", ctaText: "" });
  };

  const bannerTypes: { key: BannerType; label: string }[] = [
    { key: "info", label: "Info" },
    { key: "success", label: "Success" },
    { key: "warning", label: "Warning" },
    { key: "critical", label: "Critical" },
    { key: "promo", label: "Promo" },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Composer */}
      <div className="lg:col-span-1">
        <div className="rounded-2xl border border-token bg-raised p-4">
          <h3 className="text-sm font-bold text-text-1">Compose Banner</h3>

          {/* Type */}
          <div className="mt-3">
            <label className="text-[11px] uppercase tracking-wide text-text-3">Type</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {bannerTypes.map((t) => {
                const meta = bannerTypeMeta(t.key);
                return (
                  <button
                    key={t.key}
                    onClick={() => setForm({ ...form, type: t.key })}
                    className={cn(
                      "rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors",
                      form.type === t.key ? "border-transparent" : "border-token bg-overlay text-text-2",
                    )}
                    style={form.type === t.key ? { backgroundColor: meta.bg, color: meta.text, borderColor: meta.border } : {}}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div className="mt-3">
            <label className="text-[11px] uppercase tracking-wide text-text-3">Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value.slice(0, 100) })}
              placeholder="Banner title (max 100 chars)"
              className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
            />
          </div>

          {/* Subtitle */}
          <div className="mt-3">
            <label className="text-[11px] uppercase tracking-wide text-text-3">Subtitle</label>
            <textarea
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value.slice(0, 200) })}
              placeholder="Subtitle (max 200 chars)"
              rows={2}
              className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
            />
          </div>

          {/* CTA + target */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] uppercase tracking-wide text-text-3">CTA Text</label>
              <input
                value={form.ctaText}
                onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
                placeholder="Browse"
                className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] uppercase tracking-wide text-text-3">Screen</label>
              <select
                value={form.targetScreen}
                onChange={(e) => setForm({ ...form, targetScreen: e.target.value as TargetScreen })}
                className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 focus:border-brand focus:outline-none"
              >
                <option value="all">All screens</option>
                <option value="home">Home</option>
                <option value="wallet">Wallet</option>
                <option value="tournaments">Tournaments</option>
                <option value="profile">Profile</option>
              </select>
            </div>
          </div>

          {/* Priority */}
          <div className="mt-3">
            <label className="text-[11px] uppercase tracking-wide text-text-3">Priority: {form.priority}</label>
            <input
              type="range"
              min="0"
              max="10"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: parseInt(e.target.value) })}
              className="mt-1.5 w-full accent-brand"
            />
          </div>

          <button
            onClick={handleCreate}
            className="mt-4 w-full rounded-xl gradient-brand py-2.5 text-sm font-bold text-white transition-transform active:scale-95"
          >
            Publish Banner
          </button>
        </div>
      </div>

      {/* Quick alerts */}
      <div className="lg:col-span-1">
        <div className="rounded-2xl border border-token bg-raised p-4">
          <h3 className="text-sm font-bold text-text-1">Quick Alerts</h3>
          <p className="text-[11px] text-text-3">One-click preset banners</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {quickAlertPresets.map((preset) => {
              const meta = bannerTypeMeta(preset.type);
              return (
                <button
                  key={preset.id}
                  onClick={() => {
                    pushQuickAlert(preset.id);
                    pushToast({ title: `"${preset.label}" alert pushed`, variant: "success" });
                  }}
                  className="rounded-lg border p-2.5 text-left transition-colors hover:border-brand/40"
                  style={{ backgroundColor: meta.bg, borderColor: meta.border }}
                >
                  <p className="text-[11px] font-bold" style={{ color: meta.text }}>{preset.label}</p>
                  <p className="mt-0.5 line-clamp-2 text-[10px]" style={{ color: meta.text, opacity: 0.7 }}>
                    {preset.title}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live banner list */}
      <div className="lg:col-span-1">
        <div className="rounded-2xl border border-token bg-raised p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-text-1">Active Banners</h3>
            <span className="rounded-md bg-green-500/15 px-2 py-0.5 text-[10px] font-bold text-green-400">
              {banners.filter((b) => b.isActive).length} live
            </span>
          </div>
          <div className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1">
            {banners.map((b) => {
              const meta = bannerTypeMeta(b.type);
              const ctr = b.impressionCount > 0 ? ((b.clickCount / b.impressionCount) * 100).toFixed(1) : "0";
              return (
                <div
                  key={b.id}
                  className={cn(
                    "rounded-lg border p-2.5 transition-opacity",
                    b.isActive ? "border-token bg-overlay/50" : "border-token bg-overlay/20 opacity-60",
                  )}
                >
                  <div className="flex items-start gap-2">
                    <div
                      className="mt-0.5 h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.icon }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-text-1">{b.title}</p>
                      <p className="mt-0.5 line-clamp-1 text-[10px] text-text-3">{b.subtitle}</p>
                      <div className="mt-1.5 flex items-center gap-2 text-[10px] text-text-3">
                        <span>{b.impressionCount.toLocaleString("en-IN")} imp</span>
                        <span>·</span>
                        <span>{b.clickCount.toLocaleString("en-IN")} clicks</span>
                        <span>·</span>
                        <span className="text-gold">{ctr}% CTR</span>
                      </div>
                    </div>
                    {b.isActive && (
                      <button
                        onClick={() => {
                          deactivateBanner(b.id);
                          pushToast({ title: "Banner deactivated", variant: "info" });
                        }}
                        className="shrink-0 rounded-md bg-red-500/15 px-2 py-1 text-[10px] font-bold text-red-400"
                      >
                        End
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// TOURNAMENTS TAB
// ============================================================
function TournamentsTab() {
  const { tournaments, navigate, cancelTournament, pushToast, createTournament } = useAppStore();
  const [showCreate, setShowCreate] = useState(false);
  const [declareTournamentId, setDeclareTournamentId] = useState<string | null>(null);
  const [newT, setNewT] = useState({
    name: "",
    gameSlug: "free-fire-max",
    entryFee: 50,
    perKill: 2,
    maxParticipants: 50,
    prizePool: 0,
    type: "single_elimination" as const,
    map: "",
    startTime: "",
    mode: "Solo",
    description: "",
    rules: "",
    bannerUrl: "",
    roomId: "",
    roomPassword: "",
    commissionRate: 10,
    winnerCount: 3,
    status: "registration_open" as const,
  });

  const autoPrize = Math.round((newT.entryFee || 0) * (newT.maxParticipants || 0) * (1 - newT.commissionRate / 100));

  const handleSubmit = () => {
    if (!newT.name.trim()) {
      pushToast({ title: "Name required", variant: "destructive" });
      return;
    }
    createTournament({
      ...newT,
      startTime: newT.startTime ? new Date(newT.startTime).toISOString() : undefined,
      description: newT.description.trim() || undefined,
    } as any);
    pushToast({ title: "Tournament created! ✓", description: `${newT.name} — ${newT.mode} · Entry ₹${newT.entryFee} · Prize ₹${(newT.prizePool > 0 ? newT.prizePool : autoPrize).toLocaleString("en-IN")}`, variant: "success" });
    setShowCreate(false);
    setNewT({ ...newT, name: "", map: "", startTime: "", description: "", rules: "", bannerUrl: "", roomId: "", roomPassword: "", prizePool: 0 });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-text-1">All Tournaments ({tournaments.length})</h3>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-1.5 rounded-lg gradient-brand px-3 py-1.5 text-xs font-bold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          New
        </button>
      </div>

      {showCreate && (
        <div className="rounded-2xl border border-brand/40 bg-brand/5 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-text-1">Create Tournament</h4>
            <button onClick={() => setShowCreate(false)} className="text-text-3 hover:text-text-1 text-xs">✕ Close</button>
          </div>

          {/* Section 1: Basic Info */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand mb-2">① Basic Info</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-[11px] uppercase tracking-wide text-text-3">Tournament Name *</label>
                <input
                  value={newT.name}
                  onChange={(e) => setNewT({ ...newT, name: e.target.value })}
                  placeholder="e.g. Weekend Warrior — Free Fire MAX Squad"
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3">Game</label>
                <select
                  value={newT.gameSlug}
                  onChange={(e) => setNewT({ ...newT, gameSlug: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 focus:border-brand focus:outline-none"
                >
                  <option value="free-fire-max">🔥 Free Fire MAX</option>
                  <option value="bgmi">🎮 BGMI</option>
                  <option value="ludo-king">🎲 Ludo King</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3">Mode</label>
                <select
                  value={newT.mode}
                  onChange={(e) => setNewT({ ...newT, mode: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 focus:border-brand focus:outline-none"
                >
                  <option value="Solo">Solo</option>
                  <option value="Duo">Duo</option>
                  <option value="Squad">Squad</option>
                  <option value="CS 1V1">CS 1V1</option>
                  <option value="CS 2V2">CS 2V2</option>
                  <option value="Lone Wolf">Lone Wolf</option>
                  <option value="1V1">1V1</option>
                  <option value="4P">4P (Ludo)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3">Map</label>
                <input
                  value={newT.map}
                  onChange={(e) => setNewT({ ...newT, map: e.target.value })}
                  placeholder="Bermuda, Erangel, Classic..."
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3">Format / Type</label>
                <select
                  value={newT.type}
                  onChange={(e) => setNewT({ ...newT, type: e.target.value as typeof newT.type })}
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 focus:border-brand focus:outline-none"
                >
                  <option value="single_elimination">Single Elimination</option>
                  <option value="double_elimination">Double Elimination</option>
                  <option value="league">League</option>
                  <option value="round_robin">Round Robin</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="text-[11px] uppercase tracking-wide text-text-3">Description (optional)</label>
                <textarea
                  value={newT.description}
                  onChange={(e) => setNewT({ ...newT, description: e.target.value })}
                  placeholder="Tournament description shown to players..."
                  rows={2}
                  className="mt-1.5 w-full resize-none rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Pricing & Prize */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand mb-2">② Pricing & Prize Pool</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3">Entry Fee ₹</label>
                <input
                  type="number"
                  value={newT.entryFee}
                  onChange={(e) => setNewT({ ...newT, entryFee: parseInt(e.target.value) || 0 })}
                  step="1"
                  min="0"
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3">Per Kill ₹</label>
                <input
                  type="number"
                  value={newT.perKill}
                  onChange={(e) => setNewT({ ...newT, perKill: parseFloat(e.target.value) || 0 })}
                  step="0.25"
                  min="0"
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3">Max Players</label>
                <input
                  type="number"
                  value={newT.maxParticipants}
                  onChange={(e) => setNewT({ ...newT, maxParticipants: parseInt(e.target.value) || 0 })}
                  min="2"
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3">Commission %</label>
                <input
                  type="number"
                  value={newT.commissionRate}
                  onChange={(e) => setNewT({ ...newT, commissionRate: parseInt(e.target.value) || 0 })}
                  min="0"
                  max="50"
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
            </div>

            {/* Prize Pool — manual override + auto-calc */}
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3 flex items-center gap-1">
                  <Trophy className="h-2.5 w-2.5 text-gold" />
                  Prize Pool ₹ (manual — overrides auto-calc)
                </label>
                <div className="mt-1.5 flex gap-1">
                  <input
                    type="number"
                    value={newT.prizePool || ""}
                    onChange={(e) => setNewT({ ...newT, prizePool: parseInt(e.target.value) || 0 })}
                    placeholder={autoPrize.toString()}
                    min="0"
                    className="w-full rounded-lg border border-gold/30 bg-gold/5 px-3 py-2 text-sm font-mono font-bold text-gold placeholder:text-gold/40 focus:border-gold focus:outline-none"
                  />
                  <button
                    onClick={() => setNewT({ ...newT, prizePool: autoPrize })}
                    title="Use auto-calculated value"
                    className="shrink-0 rounded-lg border border-token bg-overlay px-3 text-[10px] font-semibold text-text-2 hover:text-brand"
                  >
                    Auto
                  </button>
                </div>
              </div>
              <div className="flex items-end">
                <div className="w-full rounded-lg border border-gold/30 bg-gold/5 p-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1 text-text-2">
                      <Trophy className="h-3 w-3 text-gold" />
                      {newT.prizePool > 0 ? "Manual Prize Pool" : "Auto-calculated Prize Pool"}
                    </span>
                    <span className="font-mono font-bold text-gold">
                      ₹{(newT.prizePool > 0 ? newT.prizePool : autoPrize).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-text-3">
                    Entry ₹{newT.entryFee} × {newT.maxParticipants} players × {100 - newT.commissionRate}% = ₹{autoPrize.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </div>

            {/* Winner count */}
            <div className="mt-2">
              <label className="text-[11px] uppercase tracking-wide text-text-3">Number of Winners (prize tiers)</label>
              <div className="mt-1.5 flex gap-1.5">
                {[1, 2, 3, 4, 5, 8].map((n) => (
                  <button
                    key={n}
                    onClick={() => setNewT({ ...newT, winnerCount: n })}
                    className={cn(
                      "flex-1 rounded-lg border py-2 text-xs font-bold transition-colors",
                      newT.winnerCount === n
                        ? "border-brand bg-brand/10 text-brand"
                        : "border-token bg-overlay text-text-2",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section 3: Schedule */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand mb-2">③ Schedule</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3">Start Date & Time *</label>
                <input
                  type="datetime-local"
                  value={newT.startTime}
                  onChange={(e) => setNewT({ ...newT, startTime: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3">Initial Status</label>
                <select
                  value={newT.status}
                  onChange={(e) => setNewT({ ...newT, status: e.target.value as typeof newT.status })}
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 focus:border-brand focus:outline-none"
                >
                  <option value="registration_open">Registration Open</option>
                  <option value="draft">Draft (hidden)</option>
                  <option value="registration_closed">Registration Closed</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 4: Room Credentials */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand mb-2">④ Room Credentials (optional — set later if needed)</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3 flex items-center gap-1">
                  <Lock className="h-2.5 w-2.5" /> Room ID
                </label>
                <input
                  value={newT.roomId}
                  onChange={(e) => setNewT({ ...newT, roomId: e.target.value })}
                  placeholder="e.g. 538149"
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm font-mono text-text-1 placeholder:text-text-3 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wide text-text-3 flex items-center gap-1">
                  <Lock className="h-2.5 w-2.5" /> Room Password
                </label>
                <input
                  value={newT.roomPassword}
                  onChange={(e) => setNewT({ ...newT, roomPassword: e.target.value })}
                  placeholder="e.g. P9FQZ2"
                  className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm font-mono text-text-1 placeholder:text-text-3 focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>
            <p className="mt-1.5 text-[10px] text-text-3">Room credentials are visible to joined players 5 min before start. You can also set them later via Match Pricing.</p>
          </div>

          {/* Section 5: Rules */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand mb-2">⑤ Custom Rules (optional)</p>
            <textarea
              value={newT.rules}
              onChange={(e) => setNewT({ ...newT, rules: e.target.value })}
              placeholder="Custom rules for this tournament. Leave empty to use default rules."
              rows={3}
              className="w-full resize-none rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
            />
          </div>

          {/* Submit */}
          <div className="flex gap-2 pt-2">
            <button
              onClick={handleSubmit}
              className="flex-1 flex items-center justify-center gap-2 rounded-lg gradient-brand py-2.5 text-sm font-bold text-white"
            >
              <Trophy className="h-4 w-4" />
              Create Tournament
            </button>
            <button
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-token bg-overlay px-4 py-2.5 text-sm font-semibold text-text-2"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {tournaments.map((t) => (
          <div
            key={t.id}
            className="rounded-xl border border-token bg-raised p-3"
            style={{ borderLeftWidth: "3px", borderLeftColor: t.gamePrimaryColor }}
          >
            <div className="flex items-center gap-3">
              <div className="text-2xl">{t.gameIcon}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-text-1">{t.name}</p>
                <p className="text-[11px] text-text-3">{t.game} · ₹{t.entryFee} entry · ₹{t.prizePool.toLocaleString("en-IN")} pool</p>
              </div>
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase",
                  t.status === "live" ? "bg-red-500/15 text-red-400" :
                  t.status === "registration_open" ? "bg-green-500/15 text-green-400" :
                  t.status === "completed" ? "bg-slate-500/15 text-slate-400" :
                  "bg-slate-500/15 text-slate-400",
                )}
              >
                {t.status.replace("_", " ")}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              <button
                onClick={() => navigate("tournament-detail", { tournamentId: t.id })}
                className="rounded-md border border-token bg-overlay px-3 py-1 text-[11px] font-semibold text-text-2 hover:text-text-1"
              >
                View
              </button>
              <button
                onClick={() => navigate("admin-match-pricing")}
                className="flex items-center gap-1 rounded-md border border-orange-500/40 bg-orange-500/10 px-3 py-1 text-[11px] font-semibold text-orange-400 hover:bg-orange-500/20"
              >
                <Lock className="h-3 w-3" />
                Room ID & Password
              </button>
              {(t.status === "live" || t.status === "registration_closed") && (
                <button
                  onClick={() => setDeclareTournamentId(t.id)}
                  className="flex items-center gap-1 rounded-md bg-gold/15 px-3 py-1 text-[11px] font-semibold text-gold hover:bg-gold/25"
                >
                  <Trophy className="h-3 w-3" />
                  Declare Results
                </button>
              )}
              {t.status === "registration_open" && (
                <button
                  onClick={() => {
                    cancelTournament(t.id, "Cancelled by admin");
                    pushToast({ title: "Tournament cancelled + refunds processed", variant: "info" });
                  }}
                  className="rounded-md bg-red-500/15 px-3 py-1 text-[11px] font-semibold text-red-400"
                >
                  Cancel
                </button>
              )}
              <span className="ml-auto text-[11px] text-text-3">
                {t.currentParticipants}/{t.maxParticipants} players
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Results declaration modal */}
      {declareTournamentId && (
        <ResultsDeclarationModal
          tournamentId={declareTournamentId}
          onClose={() => setDeclareTournamentId(null)}
        />
      )}
    </div>
  );
}

// ============================================================
// USERS TAB
// ============================================================
function UsersTab() {
  const { adminUsers, banUser, unbanUser, pushToast } = useAppStore();

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-bold text-text-1">Users ({adminUsers.length})</h3>
      <div className="overflow-hidden rounded-2xl border border-token bg-raised">
        <div className="grid grid-cols-12 gap-2 border-b border-token bg-overlay/50 px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-text-3">
          <div className="col-span-4">User</div>
          <div className="col-span-3 hidden sm:block">Contact</div>
          <div className="col-span-2">KYC</div>
          <div className="col-span-2">Balance</div>
          <div className="col-span-1 text-right">Action</div>
        </div>
        {adminUsers.map((u) => (
          <div key={u.id} className="grid grid-cols-12 gap-2 border-b border-token px-3 py-2.5 last:border-b-0">
            <div className="col-span-4">
              <p className="truncate text-xs font-semibold text-text-1">{u.name}</p>
              <p className="text-[10px] text-text-3">{u.tournaments} tournaments</p>
            </div>
            <div className="col-span-3 hidden sm:block">
              <p className="truncate text-[11px] text-text-2">{u.email}</p>
              <p className="text-[10px] text-text-3">+91 {u.phone}</p>
            </div>
            <div className="col-span-2">
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase",
                  u.kycStatus === "approved" ? "bg-green-500/15 text-green-400" :
                  u.kycStatus === "pending" ? "bg-yellow-500/15 text-yellow-400" :
                  "bg-red-500/15 text-red-400",
                )}
              >
                {u.kycStatus}
              </span>
            </div>
            <div className="col-span-2 font-mono text-[11px] text-text-1">
              ₹{(u.mainBalance + u.winningBalance).toLocaleString("en-IN")}
            </div>
            <div className="col-span-1 flex justify-end">
              {u.isBanned ? (
                <button
                  onClick={() => { unbanUser(u.id); pushToast({ title: `${u.name} unbanned`, variant: "success" }); }}
                  className="rounded-md bg-green-500/15 px-2 py-1 text-[10px] font-bold text-green-400"
                >
                  Unban
                </button>
              ) : (
                <button
                  onClick={() => { banUser(u.id); pushToast({ title: `${u.name} banned`, variant: "destructive" }); }}
                  className="rounded-md bg-red-500/15 px-2 py-1 text-[10px] font-bold text-red-400"
                >
                  <Ban className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// WALLETS TAB — Credit/Debit user wallets
// ============================================================
function WalletsTab() {
  const { adminUsers, pushToast, freezeUserWallet, unfreezeUserWallet, transactions, adminAdjustWallet, platformSettings } = useAppStore();
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [walletType, setWalletType] = useState<"main" | "bonus" | "winning">("winning");
  const [action, setAction] = useState<"credit" | "debit">("credit");
  const [note, setNote] = useState("");

  // Filters for per-user transaction panel
  const [filterWallet, setFilterWallet] = useState<"all" | "main" | "bonus" | "winning">("all");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  const selectedUser = adminUsers.find((u) => u.id === selectedUserId);

  // ============ DEPOSIT LIMIT ENFORCEMENT ============
  // When crediting the "main" wallet (admin-triggered deposit equivalent),
  // enforce platformSettings.minDeposit / maxDeposit bounds.
  const isMainCredit = action === "credit" && walletType === "main";
  const amtNum = parseFloat(amount) || 0;
  const depositViolation = isMainCredit
    ? amtNum < platformSettings.minDeposit
      ? `Below min deposit (₹${platformSettings.minDeposit})`
      : amtNum > platformSettings.maxDeposit
      ? `Above max deposit (₹${platformSettings.maxDeposit.toLocaleString("en-IN")})`
      : null
    : null;

  const handleAction = () => {
    const amt = parseFloat(amount) || 0;
    if (amt <= 0) {
      pushToast({ title: "Enter valid amount", variant: "destructive" });
      return;
    }
    if (!selectedUserId) {
      pushToast({ title: "Select a user first", variant: "destructive" });
      return;
    }
    if (!selectedUser) {
      pushToast({ title: "User not found", variant: "destructive" });
      return;
    }
    if (selectedUser.isFrozen && action === "credit") {
      pushToast({ title: "Cannot credit frozen wallet", description: "Unfreeze the wallet first", variant: "destructive" });
      return;
    }
    if (depositViolation) {
      pushToast({
        title: "Deposit limit violation",
        description: `${depositViolation}. Adjust in Super Admin → Platform Settings.`,
        variant: "destructive",
      });
      return;
    }

    const result = adminAdjustWallet({
      userId: selectedUserId,
      walletType,
      action,
      amount: amt,
      note: note.trim() || undefined,
    });

    if (!result.success) {
      pushToast({ title: `${action === "credit" ? "Credit" : "Debit"} failed`, description: result.error, variant: "destructive" });
      return;
    }

    pushToast({
      title: `Wallet ${action === "credit" ? "Credited" : "Debited"} ✓`,
      description: `${action === "credit" ? "+" : "-"}₹${amt} ${action === "credit" ? "→" : "←"} ${selectedUser.name}'s ${walletType} · New balance: ₹${result.newBalance}${note ? ` — ${note}` : ""}`,
      variant: action === "credit" ? "success" : "warning",
    });
    setAmount("");
    setNote("");
  };

  const totalMain = adminUsers.reduce((s, u) => s + u.mainBalance, 0);
  const totalWinning = adminUsers.reduce((s, u) => s + u.winningBalance, 0);
  const totalBonus = adminUsers.reduce((s, u) => s + (u.bonusBalance || 0), 0);
  const frozenCount = adminUsers.filter((u) => u.isFrozen).length;

  // ============ FILTERED TRANSACTIONS FOR SELECTED USER ============
  const userTransactions = useMemo(() => {
    if (!selectedUserId) return [];
    return transactions
      .filter((t) => t.userId === selectedUserId)
      .filter((t) => (filterWallet === "all" ? true : t.walletType === filterWallet))
      .filter((t) => {
        if (!filterFrom && !filterTo) return true;
        const ts = new Date(t.createdAt).getTime();
        if (filterFrom && ts < new Date(filterFrom).getTime()) return false;
        // filterTo inclusive of the day (end of day)
        if (filterTo && ts > new Date(filterTo).getTime() + 24 * 3600 * 1000 - 1) return false;
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [transactions, selectedUserId, filterWallet, filterFrom, filterTo]);

  // ============ CHART DATA — running balance over time ============
  const chartData = useMemo(() => {
    if (!selectedUserId || userTransactions.length === 0) return [];
    // Build running balance from oldest to newest, then reverse for chart
    const sorted = [...userTransactions].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    return sorted.map((t, i) => {
      const prev = i === 0 ? 0 : sorted.slice(0, i).reduce((s, x) => s + x.amount, 0);
      return {
        time: new Date(t.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
        timestamp: t.createdAt,
        balance: prev + t.amount,
        amount: t.amount,
        walletType: t.walletType,
        type: t.type,
      };
    });
  }, [userTransactions, selectedUserId]);

  // Aggregate by wallet type for bar chart
  const walletBreakdown = useMemo(() => {
    if (!selectedUserId) return [];
    const map: Record<string, { credit: number; debit: number }> = {
      main: { credit: 0, debit: 0 },
      bonus: { credit: 0, debit: 0 },
      winning: { credit: 0, debit: 0 },
    };
    userTransactions.forEach((t) => {
      if (!map[t.walletType]) return;
      if (t.amount > 0) map[t.walletType].credit += t.amount;
      else map[t.walletType].debit += Math.abs(t.amount);
    });
    return (["main", "bonus", "winning"] as const).map((w) => ({
      wallet: w.charAt(0).toUpperCase() + w.slice(1),
      Credit: map[w].credit,
      Debit: map[w].debit,
    }));
  }, [userTransactions, selectedUserId]);

  // ============ CSV EXPORT ============
  const exportCSV = (scope: "user" | "all") => {
    let rows: typeof transactions;
    let filename: string;
    if (scope === "user") {
      if (!selectedUserId) {
        pushToast({ title: "Select a user first", variant: "destructive" });
        return;
      }
      rows = userTransactions;
      filename = `transactions-${selectedUser?.name?.replace(/\s+/g, "_") || selectedUserId}-${new Date().toISOString().split("T")[0]}.csv`;
    } else {
      rows = transactions;
      filename = `all-transactions-${new Date().toISOString().split("T")[0]}.csv`;
    }
    if (rows.length === 0) {
      pushToast({ title: "No transactions to export", variant: "destructive" });
      return;
    }
    const header = ["ID", "User ID", "Wallet Type", "Type", "Amount", "Balance Before", "Balance After", "Status", "Reference", "Note", "Tournament", "Created At"];
    const escape = (s: string | undefined) => {
      const v = (s ?? "").toString().replace(/"/g, '""');
      return `"${v}"`;
    };
    const csvLines = [header.join(",")];
    rows.forEach((t) => {
      csvLines.push([
        t.id,
        t.userId,
        t.walletType,
        t.type,
        t.amount.toString(),
        t.balanceBefore.toString(),
        t.balanceAfter.toString(),
        t.status,
        t.reference,
        t.note || "",
        t.tournamentName || "",
        t.createdAt,
      ].map(escape).join(","));
    });
    const csv = csvLines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushToast({
      title: "CSV Exported ✓",
      description: `${rows.length} transactions → ${filename}`,
      variant: "success",
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-bold text-text-1">Wallet Management</h3>
        <p className="text-[11px] text-text-3">Credit winning rewards, bonuses, freeze wallets, or debit</p>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryStat icon={IndianRupee} label="Total Main" value={`₹${totalMain.toLocaleString("en-IN")}`} color="#7C3AED" />
        <SummaryStat icon={Trophy} label="Total Winning" value={`₹${totalWinning.toLocaleString("en-IN")}`} color="#10B981" />
        <SummaryStat icon={Shield} label="Total Bonus" value={`₹${totalBonus.toLocaleString("en-IN")}`} color="#3B82F6" />
        <SummaryStat icon={Lock} label="Frozen Wallets" value={frozenCount.toString()} color="#EF4444" />
      </div>

      {/* Credit/Debit Form */}
      <div className="rounded-2xl border border-brand/40 bg-brand/5 p-4 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wide text-brand">Credit / Debit Wallet</h4>

        {/* User selector */}
        <div>
          <label className="text-[11px] uppercase tracking-wide text-text-3">Select User</label>
          <select
            value={selectedUserId || ""}
            onChange={(e) => setSelectedUserId(e.target.value || null)}
            className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 focus:border-brand focus:outline-none"
          >
            <option value="">— Select a user —</option>
            {adminUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email}) — Main ₹{u.mainBalance} · Winning ₹{u.winningBalance}{u.isFrozen ? " · FROZEN" : ""}
              </option>
            ))}
          </select>
        </div>

        {/* Selected user info */}
        {selectedUser && (
          <div className="rounded-lg border border-token bg-overlay/50 p-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-text-1">{selectedUser.name}</p>
              {selectedUser.isFrozen ? (
                <span className="rounded-md bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-red-400">Frozen</span>
              ) : (
                <span className="rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-green-400">Active</span>
              )}
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-[10px]">
              <div className="rounded bg-base/50 px-1.5 py-1 text-center">
                <p className="text-text-3">Main</p>
                <p className="font-mono font-bold text-text-1">₹{selectedUser.mainBalance}</p>
              </div>
              <div className="rounded bg-base/50 px-1.5 py-1 text-center">
                <p className="text-text-3">Bonus</p>
                <p className="font-mono font-bold text-blue-400">₹{selectedUser.bonusBalance || 0}</p>
              </div>
              <div className="rounded bg-base/50 px-1.5 py-1 text-center">
                <p className="text-text-3">Winning</p>
                <p className="font-mono font-bold text-green-400">₹{selectedUser.winningBalance}</p>
              </div>
            </div>
            {/* Freeze/Unfreeze button */}
            <button
              onClick={() => {
                if (selectedUser.isFrozen) {
                  unfreezeUserWallet(selectedUser.id);
                  pushToast({ title: "Wallet Unfrozen ✓", description: `${selectedUser.name}'s wallet is now active`, variant: "success" });
                } else {
                  freezeUserWallet(selectedUser.id);
                  pushToast({ title: "Wallet Frozen", description: `${selectedUser.name}'s wallet is now frozen — no credits or debits allowed`, variant: "warning" });
                }
              }}
              className={cn(
                "mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-bold transition-colors",
                selectedUser.isFrozen
                  ? "border-green-500/30 bg-green-500/5 text-green-400 hover:bg-green-500/10"
                  : "border-red-500/30 bg-red-500/5 text-red-400 hover:bg-red-500/10",
              )}
            >
              <Lock className="h-3 w-3" />
              {selectedUser.isFrozen ? "Unfreeze Wallet" : "Freeze Wallet"}
            </button>
          </div>
        )}

        {/* Action toggle */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setAction("credit")}
            className={cn(
              "rounded-lg border py-2.5 text-xs font-bold transition-colors",
              action === "credit"
                ? "border-green-500/40 bg-green-500/10 text-green-400"
                : "border-token bg-overlay text-text-2",
            )}
          >
            ↑ Credit (Add Money)
          </button>
          <button
            onClick={() => setAction("debit")}
            className={cn(
              "rounded-lg border py-2.5 text-xs font-bold transition-colors",
              action === "debit"
                ? "border-red-500/40 bg-red-500/10 text-red-400"
                : "border-token bg-overlay text-text-2",
            )}
          >
            ↓ Debit (Remove Money)
          </button>
        </div>

        {/* Wallet type selector */}
        <div>
          <label className="text-[11px] uppercase tracking-wide text-text-3">Wallet Type</label>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {([
              { key: "main", label: "Main", color: "#7C3AED" },
              { key: "bonus", label: "Bonus", color: "#3B82F6" },
              { key: "winning", label: "Winning", color: "#10B981" },
            ] as const).map((w) => (
              <button
                key={w.key}
                onClick={() => setWalletType(w.key)}
                className={cn(
                  "rounded-lg border py-2 text-xs font-semibold transition-colors",
                  walletType === w.key ? "border-transparent" : "border-token bg-overlay text-text-2",
                )}
                style={walletType === w.key ? { backgroundColor: `${w.color}22`, color: w.color, borderColor: `${w.color}55` } : undefined}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        {/* Amount */}
        <div>
          <label className="text-[11px] uppercase tracking-wide text-text-3">Amount ₹</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g. 500"
            step="0.25"
            min="0"
            className={cn(
              "mt-1.5 w-full rounded-lg border bg-overlay px-3 py-2 text-sm font-mono font-bold text-text-1 placeholder:text-text-3 focus:outline-none",
              depositViolation ? "border-red-500/60 focus:border-red-500" : "border-token focus:border-brand",
            )}
          />
          {isMainCredit && (
            <p className="mt-1 text-[10px] text-text-3">
              Deposit limits apply — min ₹{platformSettings.minDeposit} · max ₹{platformSettings.maxDeposit.toLocaleString("en-IN")}
            </p>
          )}
          {depositViolation && (
            <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-red-400">
              <AlertCircle className="h-3 w-3" /> {depositViolation}
            </p>
          )}
        </div>

        {/* Note */}
        <div>
          <label className="text-[11px] uppercase tracking-wide text-text-3">Note (reason)</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Winning reward for Match #5028"
            className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
          />
        </div>

        {/* Submit */}
        <button
          onClick={handleAction}
          disabled={!selectedUserId || !amount || (selectedUser?.isFrozen && action === "credit") || !!depositViolation}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white transition-transform active:scale-95 disabled:opacity-50",
            action === "credit" ? "gradient-green" : "gradient-red",
          )}
        >
          <IndianRupee className="h-4 w-4" />
          {action === "credit" ? "Credit" : "Debit"} ₹{amount || "0"} to {walletType} wallet
        </button>
        {selectedUser?.isFrozen && action === "credit" && (
          <p className="text-center text-[10px] text-red-400">⚠ Cannot credit to a frozen wallet — unfreeze first</p>
        )}
      </div>

      {/* Quick credit presets */}
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-text-2">Quick Credit Presets</p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Winning ₹125", amount: "125", type: "winning" as const, note: "Rank 1 winner reward" },
            { label: "Winning ₹75", amount: "75", type: "winning" as const, note: "Rank 2 winner reward" },
            { label: "Winning ₹40", amount: "40", type: "winning" as const, note: "Rank 3 winner reward" },
            { label: "Bonus ₹50", amount: "50", type: "bonus" as const, note: "Referral bonus" },
            { label: "Bonus ₹25", amount: "25", type: "bonus" as const, note: "Daily challenge reward" },
            { label: "Main ₹100", amount: "100", type: "main" as const, note: "Refund for cancelled match" },
          ].map((preset) => (
            <button
              key={preset.label}
              onClick={() => {
                setAmount(preset.amount);
                setWalletType(preset.type);
                setAction("credit");
                setNote(preset.note);
              }}
              className="rounded-lg border border-token bg-overlay p-2.5 text-left text-[11px] font-semibold text-text-2 transition-colors hover:border-brand/40 hover:text-text-1"
            >
              <p className="text-gold">{preset.label}</p>
              <p className="mt-0.5 text-[9px] text-text-3">{preset.note}</p>
            </button>
          ))}
        </div>
      </div>

      {/* ============ PER-USER: Chart + Filters + Transactions + CSV Export ============ */}
      {selectedUserId && (
        <div className="space-y-3 rounded-2xl border border-token bg-raised/50 p-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-text-2">
              <BarChart3 className="h-3.5 w-3.5" />
              Wallet Activity — {selectedUser?.name}
            </h3>
            <div className="flex gap-1">
              <button
                onClick={() => exportCSV("user")}
                disabled={userTransactions.length === 0}
                className="flex items-center gap-1 rounded-md bg-brand/15 px-2 py-1 text-[10px] font-bold text-brand hover:bg-brand/25 disabled:opacity-40"
              >
                <Download className="h-3 w-3" /> Export User CSV
              </button>
            </div>
          </div>

          {/* Summary row */}
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-lg border border-token bg-overlay/50 px-2 py-1.5 text-center">
              <p className="text-[9px] uppercase text-text-3">Total Txns</p>
              <p className="font-mono text-xs font-bold text-text-1">{userTransactions.length}</p>
            </div>
            <div className="rounded-lg border border-green-500/20 bg-green-500/5 px-2 py-1.5 text-center">
              <p className="text-[9px] uppercase text-text-3">Credited</p>
              <p className="font-mono text-xs font-bold text-green-400">
                ₹{userTransactions.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0).toLocaleString("en-IN")}
              </p>
            </div>
            <div className="rounded-lg border border-red-500/20 bg-red-500/5 px-2 py-1.5 text-center">
              <p className="text-[9px] uppercase text-text-3">Debited</p>
              <p className="font-mono text-xs font-bold text-red-400">
                ₹{userTransactions.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0).toLocaleString("en-IN")}
              </p>
            </div>
            <div className="rounded-lg border border-brand/20 bg-brand/5 px-2 py-1.5 text-center">
              <p className="text-[9px] uppercase text-text-3">Net</p>
              <p className="font-mono text-xs font-bold text-brand">
                {(() => {
                  const net = userTransactions.reduce((s, t) => s + t.amount, 0);
                  return `${net >= 0 ? "+" : ""}₹${net.toLocaleString("en-IN")}`;
                })()}
              </p>
            </div>
          </div>

          {/* Running balance chart (only when 2+ txns) */}
          {chartData.length >= 2 ? (
            <div className="rounded-lg border border-token bg-overlay/30 p-2">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-text-3">Running Balance Over Time</p>
              <div style={{ width: "100%", height: 140 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 5, right: 8, bottom: 0, left: -10 }}>
                    <defs>
                      <linearGradient id="balanceGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.6} />
                        <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="time" tick={{ fill: "#94A3B8", fontSize: 9 }} stroke="rgba(255,255,255,0.1)" />
                    <YAxis tick={{ fill: "#94A3B8", fontSize: 9 }} stroke="rgba(255,255,255,0.1)" width={45} />
                    <Tooltip
                      contentStyle={{ background: "#1F2937", border: "1px solid #374151", borderRadius: 8, fontSize: 11, color: "#F1F5F9" }}
                      formatter={(v: number) => [`₹${v.toLocaleString("en-IN")}`, "Balance"]}
                    />
                    <Area type="monotone" dataKey="balance" stroke="#7C3AED" strokeWidth={2} fill="url(#balanceGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-token bg-overlay/30 p-3 text-center text-[10px] text-text-3">
              Need 2+ transactions to render balance trend chart
            </div>
          )}

          {/* Credit/Debit breakdown bar chart */}
          {walletBreakdown.length > 0 && userTransactions.length > 0 && (
            <div className="rounded-lg border border-token bg-overlay/30 p-2">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-text-3">Credit / Debit by Wallet Type</p>
              <div style={{ width: "100%", height: 130 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={walletBreakdown} margin={{ top: 5, right: 8, bottom: 0, left: -10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="wallet" tick={{ fill: "#94A3B8", fontSize: 10 }} stroke="rgba(255,255,255,0.1)" />
                    <YAxis tick={{ fill: "#94A3B8", fontSize: 9 }} stroke="rgba(255,255,255,0.1)" width={45} />
                    <Tooltip
                      contentStyle={{ background: "#1F2937", border: "1px solid #374151", borderRadius: 8, fontSize: 11, color: "#F1F5F9" }}
                      formatter={(v: number, name: string) => [`₹${v.toLocaleString("en-IN")}`, name]}
                    />
                    <Bar dataKey="Credit" fill="#10B981" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Debit" fill="#EF4444" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="rounded-lg border border-token bg-overlay/30 p-2">
            <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-text-3">
              <Filter className="h-3 w-3" /> Filter Transactions
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <label className="text-[9px] uppercase text-text-3">Wallet</label>
                <select
                  value={filterWallet}
                  onChange={(e) => setFilterWallet(e.target.value as typeof filterWallet)}
                  className="mt-0.5 w-full rounded-md border border-token bg-overlay px-1.5 py-1 text-[11px] text-text-1 focus:border-brand focus:outline-none"
                >
                  <option value="all">All</option>
                  <option value="main">Main</option>
                  <option value="bonus">Bonus</option>
                  <option value="winning">Winning</option>
                </select>
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3">From</label>
                <input
                  type="date"
                  value={filterFrom}
                  onChange={(e) => setFilterFrom(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-token bg-overlay px-1.5 py-1 text-[11px] text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3">To</label>
                <input
                  type="date"
                  value={filterTo}
                  onChange={(e) => setFilterTo(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-token bg-overlay px-1.5 py-1 text-[11px] text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={() => { setFilterWallet("all"); setFilterFrom(""); setFilterTo(""); }}
                  disabled={filterWallet === "all" && !filterFrom && !filterTo}
                  className="w-full rounded-md border border-token bg-overlay px-1.5 py-1 text-[10px] font-semibold text-text-2 hover:text-text-1 disabled:opacity-40"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>

          {/* Transaction list */}
          {userTransactions.length > 0 ? (
            <div className="space-y-1.5">
              {userTransactions.slice(0, 50).map((tx) => (
                <div key={tx.id} className="flex items-center gap-2 rounded-lg border border-token bg-raised p-2">
                  <div
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[10px] font-bold",
                      tx.amount > 0 ? "bg-green-500/15 text-green-400" : "bg-red-500/15 text-red-400",
                    )}
                  >
                    {tx.amount > 0 ? "↓" : "↑"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-xs font-medium text-text-1">
                      {tx.tournamentName || tx.note || tx.type}
                    </p>
                    <p className="text-[10px] text-text-3">
                      {tx.walletType} · {tx.type} · {new Date(tx.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn("font-mono text-xs font-bold", tx.amount > 0 ? "text-green-400" : "text-text-1")}>
                      {tx.amount > 0 ? "+" : ""}₹{Math.abs(tx.amount)}
                    </p>
                    <p className="font-mono text-[9px] text-text-3">bal ₹{tx.balanceAfter}</p>
                  </div>
                </div>
              ))}
              {userTransactions.length > 50 && (
                <p className="pt-1 text-center text-[10px] text-text-3">
                  Showing 50 of {userTransactions.length} — use Export CSV for full list
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-token bg-overlay/30 p-4 text-center text-[11px] text-text-3">
              No transactions match the current filters
            </div>
          )}
        </div>
      )}

      {/* Users list with wallet balances */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-bold text-text-1">User Wallets ({adminUsers.length})</h3>
          <button
            onClick={() => exportCSV("all")}
            disabled={transactions.length === 0}
            className="flex items-center gap-1 rounded-md border border-brand/30 bg-brand/10 px-2 py-1 text-[10px] font-bold text-brand hover:bg-brand/20 disabled:opacity-40"
          >
            <Download className="h-3 w-3" /> Export All Transactions ({transactions.length})
          </button>
        </div>
        <div className="overflow-hidden rounded-2xl border border-token bg-raised">
          <div className="grid grid-cols-12 gap-2 border-b border-token bg-overlay/50 px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-text-3">
            <div className="col-span-3">User</div>
            <div className="col-span-2 hidden sm:block">Contact</div>
            <div className="col-span-2">Main ₹</div>
            <div className="col-span-1">Bonus ₹</div>
            <div className="col-span-2">Winning ₹</div>
            <div className="col-span-2 text-right">Action</div>
          </div>
          {adminUsers.map((u) => (
            <div key={u.id} className={cn("grid grid-cols-12 gap-2 border-b border-token px-3 py-2.5 last:border-b-0", u.isFrozen && "opacity-60")}>
              <div className="col-span-3">
                <div className="flex items-center gap-1">
                  <p className="truncate text-xs font-semibold text-text-1">{u.name}</p>
                  {u.isFrozen && <Lock className="h-2.5 w-2.5 text-red-400 shrink-0" />}
                </div>
                <p className="text-[10px] text-text-3">{u.tournaments} tournaments</p>
              </div>
              <div className="col-span-2 hidden sm:block">
                <p className="truncate text-[11px] text-text-2">{u.email}</p>
              </div>
              <div className="col-span-2 font-mono text-xs text-text-1">₹{u.mainBalance}</div>
              <div className="col-span-1 font-mono text-xs text-blue-400">₹{u.bonusBalance || 0}</div>
              <div className="col-span-2 font-mono text-xs text-green-400">₹{u.winningBalance}</div>
              <div className="col-span-2 flex justify-end gap-1">
                <button
                  onClick={() => {
                    setSelectedUserId(u.id);
                    setAction("credit");
                    setWalletType("winning");
                    setNote("");
                    setAmount("");
                  }}
                  className="rounded-md bg-brand/15 px-2 py-1 text-[10px] font-bold text-brand hover:bg-brand/25"
                >
                  Manage
                </button>
                <button
                  onClick={() => {
                    if (u.isFrozen) {
                      unfreezeUserWallet(u.id);
                      pushToast({ title: "Wallet Unfrozen ✓", description: `${u.name}'s wallet is now active`, variant: "success" });
                    } else {
                      freezeUserWallet(u.id);
                      pushToast({ title: "Wallet Frozen", description: `${u.name}'s wallet is now frozen`, variant: "warning" });
                    }
                  }}
                  className={cn(
                    "rounded-md px-2 py-1 text-[10px] font-bold",
                    u.isFrozen ? "bg-green-500/15 text-green-400" : "bg-red-500/15 text-red-400",
                  )}
                >
                  {u.isFrozen ? "Unfreeze" : "Freeze"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SummaryStat({ icon: Icon, label, value, color }: { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; label: string; value: string; color: string }) {
  return (
    <div className="rounded-xl border border-token bg-raised p-2.5 text-center">
      <Icon className="mx-auto h-3.5 w-3.5" style={{ color }} />
      <p className="mt-1 font-mono text-sm font-bold text-text-1">{value}</p>
      <p className="text-[9px] uppercase tracking-wide text-text-3">{label}</p>
    </div>
  );
}

// ============================================================
// WITHDRAWALS TAB
// ============================================================
function WithdrawalsTab() {
  const { adminWithdrawals, approveWithdrawal, rejectWithdrawal, pushToast } = useAppStore();

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-bold text-text-1">Withdrawal Requests ({adminWithdrawals.length})</h3>
      <div className="space-y-2">
        {adminWithdrawals.map((w) => (
          <div key={w.id} className="rounded-xl border border-token bg-raised p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-overlay">
                <ArrowUpRight className="h-4 w-4 text-orange-400" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-text-1">{formatCurrency(w.amount)}</p>
                  <span className="rounded-md bg-overlay px-1.5 py-0.5 text-[10px] font-semibold uppercase text-text-2">
                    {w.walletType}
                  </span>
                </div>
                <p className="text-[11px] text-text-3">{w.accountName} · {w.upiId}</p>
                <p className="mt-0.5 text-[10px] text-text-3">{relativeTime(w.requestedAt)}</p>
              </div>
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase",
                  w.status === "pending" ? "bg-yellow-500/15 text-yellow-400" :
                  w.status === "completed" ? "bg-green-500/15 text-green-400" :
                  w.status === "rejected" ? "bg-red-500/15 text-red-400" :
                  "bg-slate-500/15 text-slate-400",
                )}
              >
                {w.status}
              </span>
            </div>
            {w.status === "pending" && (
              <div className="mt-2 flex gap-2">
                <button
                  onClick={() => { approveWithdrawal(w.id); pushToast({ title: "Withdrawal approved", variant: "success" }); }}
                  className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-green-500/15 py-1.5 text-xs font-bold text-green-400 hover:bg-green-500/25"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </button>
                <button
                  onClick={() => { rejectWithdrawal(w.id); pushToast({ title: "Withdrawal rejected", variant: "destructive" }); }}
                  className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-red-500/15 py-1.5 text-xs font-bold text-red-400 hover:bg-red-500/25"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
