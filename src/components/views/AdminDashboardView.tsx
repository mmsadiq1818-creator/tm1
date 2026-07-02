"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
  ChevronDown,
  ChevronUp,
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
  Crosshair,
  Camera,
  Image as ImageIcon,
  Check,
  X,
  Hourglass,
  Zap,
  Search,
  Pencil,
  Calculator,
  Save,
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
import { useNow } from "@/lib/useNow";
import { getLiveMatchStatus } from "@/lib/gaming-adda-data";
import { JoinedUsersList } from "@/components/game/JoinedUsersList";
import { Header } from "./AddMoneyView";
import { formatCurrency, formatCurrencyCompact, relativeTime, bannerTypeMeta, cn } from "@/lib/utils";
import type { BannerType, TargetScreen, GameMatch } from "@/lib/types";
import { ResultsDeclarationModal } from "@/components/tournament/ResultsDeclarationModal";

type AdminTab = "dashboard" | "banners" | "tournaments" | "users" | "withdrawals" | "wallets" | "kills" | "kyc";

export function AdminDashboardView() {
  const [tab, setTab] = useState<AdminTab>("dashboard");
  const { navigate } = useAppStore();
  const pendingKillCount = useAppStore((s) => s.killSubmissions.filter((sub) => sub.status === "pending").length);
  const pendingKycCount = useAppStore((s) => s.adminUsers.filter((u) => u.kycStatus === "pending").length);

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
          { key: "kills", label: "Kill Rewards", icon: Crosshair },
          { key: "kyc", label: "KYC Review", icon: Shield },
          { key: "withdrawals", label: "Withdrawals", icon: Wallet },
        ] as { key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[]).map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "relative flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
              tab === t.key
                ? "bg-brand text-white"
                : "border border-token bg-overlay text-text-2 hover:border-brand/40",
            )}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
            {t.key === "kills" && pendingKillCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                {pendingKillCount}
              </span>
            )}
            {t.key === "kyc" && pendingKycCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-yellow-500 px-1 text-[9px] font-bold text-black">
                {pendingKycCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "dashboard" && <DashboardTab />}
      {tab === "banners" && <BannersTab />}
      {tab === "tournaments" && <TournamentsTab />}
      {tab === "users" && <UsersTab />}
      {tab === "wallets" && <WalletsTab />}
      {tab === "kills" && <KillRewardsTab />}
      {tab === "kyc" && <KycReviewTab />}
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
  const { tournaments, navigate, cancelTournament, pushToast, createTournament, games, editableMatchCards, user } = useAppStore();
  useNow(15000); // re-render every 15s for real-time slot updates
  const [showCreate, setShowCreate] = useState(false);
  const [declareTournamentId, setDeclareTournamentId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "registration_open" | "live" | "completed" | "cancelled">("all");
  const [gameFilter, setGameFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Stats
  const stats = useMemo(() => {
    const open = tournaments.filter((t) => t.status === "registration_open").length;
    const live = tournaments.filter((t) => t.status === "live").length;
    const completed = tournaments.filter((t) => t.status === "completed").length;
    const totalPrize = tournaments.reduce((s, t) => s + t.prizePool, 0);
    return { open, live, completed, total: tournaments.length, totalPrize };
  }, [tournaments]);

  // Filtered tournaments
  const filtered = useMemo(() => {
    return tournaments
      .filter((t) => filter === "all" ? true : t.status === filter)
      .filter((t) => gameFilter === "all" ? true : t.gameSlug === gameFilter)
      .filter((t) => {
        if (!search) return true;
        const q = search.toLowerCase();
        return t.name.toLowerCase().includes(q) || t.game.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        // Sort: live first, then registration_open, then completed, then cancelled
        const order: Record<string, number> = { live: 0, registration_open: 1, registration_closed: 2, completed: 3, cancelled: 4, draft: 5 };
        return (order[a.status] ?? 9) - (order[b.status] ?? 9);
      });
  }, [tournaments, filter, gameFilter, search]);

  // Game options for filter
  const gameOptions = useMemo(() => {
    const slugs = new Set(tournaments.map((t) => t.gameSlug));
    return Array.from(slugs).map((slug) => {
      const game = games.find((g) => g.slug === slug);
      return { slug, name: game?.name || slug, icon: game?.iconUrl || "🎮" };
    });
  }, [tournaments, games]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-text-1">Tournaments</h3>
          <p className="text-[11px] text-text-3">Create and manage tournaments · auto-syncs to game categories</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 rounded-lg gradient-brand px-3 py-1.5 text-xs font-bold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          New Tournament
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryStat icon={CheckCircle2} label="Open" value={stats.open.toString()} color="#10B981" />
        <SummaryStat icon={Activity} label="Live" value={stats.live.toString()} color="#EF4444" />
        <SummaryStat icon={Trophy} label="Completed" value={stats.completed.toString()} color="#94A3B8" />
        <SummaryStat icon={IndianRupee} label="Total Prize" value={`₹${stats.totalPrize.toLocaleString("en-IN")}`} color="#F59E0B" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {([
          { key: "all" as const, label: `All (${stats.total})` },
          { key: "registration_open" as const, label: `Open (${stats.open})` },
          { key: "live" as const, label: `Live (${stats.live})` },
          { key: "completed" as const, label: `Done (${stats.completed})` },
        ]).map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors",
              filter === f.key
                ? "border-brand bg-brand/15 text-brand"
                : "border-token bg-overlay text-text-2 hover:text-text-1",
            )}
          >
            {f.label}
          </button>
        ))}
        <select
          value={gameFilter}
          onChange={(e) => setGameFilter(e.target.value)}
          className="rounded-md border border-token bg-overlay px-2 py-1 text-[11px] font-semibold text-text-2 focus:border-brand focus:outline-none"
        >
          <option value="all">All Games</option>
          {gameOptions.map((g) => (
            <option key={g.slug} value={g.slug}>{g.icon} {g.name}</option>
          ))}
        </select>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search..."
          className="ml-auto w-full sm:w-40 rounded-md border border-token bg-overlay px-2 py-1 text-[11px] text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
        />
      </div>

      {/* Tournament list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-token bg-overlay/30 p-8 text-center">
          <Trophy className="mx-auto h-8 w-8 text-text-3" />
          <p className="mt-2 text-sm font-semibold text-text-2">No tournaments found</p>
          <p className="text-[11px] text-text-3">Try a different filter or create a new tournament</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((t) => {
            const fillPercent = (t.currentParticipants / t.maxParticipants) * 100;
            const schedule = new Date(t.startTime);
            const dateStr = schedule.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
            const timeStr = schedule.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
            return (
              <div
                key={t.id}
                className={cn(
                  "overflow-hidden rounded-xl border bg-raised",
                  t.status === "live" ? "border-red-500/30" :
                  t.status === "registration_open" ? "border-green-500/20" :
                  t.status === "completed" ? "border-slate-500/20" :
                  "border-token",
                )}
                style={{ borderLeftWidth: "3px", borderLeftColor: t.gamePrimaryColor }}
              >
                {/* Row 1: Icon + Name + Status */}
                <div className="flex items-center gap-3 p-3">
                  <div className="text-2xl shrink-0">{t.gameIcon}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-bold text-text-1">{t.name}</p>
                      {t.status === "live" && (
                        <span className="flex items-center gap-0.5 rounded bg-red-500/15 px-1 py-0.5 text-[8px] font-bold uppercase text-red-400">
                          <span className="relative flex h-1.5 w-1.5">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
                          </span>
                          LIVE
                        </span>
                      )}
                      {t.status === "registration_open" && (
                        <span className="rounded bg-green-500/15 px-1 py-0.5 text-[8px] font-bold uppercase text-green-400">OPEN</span>
                      )}
                      {t.status === "completed" && (
                        <span className="rounded bg-slate-500/15 px-1 py-0.5 text-[8px] font-bold uppercase text-slate-400">DONE</span>
                      )}
                      {t.status === "cancelled" && (
                        <span className="rounded bg-red-500/15 px-1 py-0.5 text-[8px] font-bold uppercase text-red-400">CANCELLED</span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-text-3">
                      {t.game} · ₹{t.entryFee} entry · ₹{t.prizePool.toLocaleString("en-IN")} pool · {dateStr} {timeStr}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-bold text-text-1">{t.currentParticipants}/{t.maxParticipants}</p>
                    <p className="text-[9px] text-text-3">players</p>
                  </div>
                </div>

                {/* Row 2: Slots progress bar */}
                <div className="px-3 pb-1">
                  <div className="h-1 overflow-hidden rounded-full bg-overlay">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${fillPercent}%`,
                        backgroundColor: fillPercent >= 80 ? "#EF4444" : fillPercent >= 50 ? "#F59E0B" : t.gamePrimaryColor,
                      }}
                    />
                  </div>
                </div>

                {/* Row 3: Action buttons */}
                <div className="flex items-center gap-1.5 border-t border-token bg-overlay/30 px-3 py-2">
                  <button
                    onClick={() => navigate("tournament-detail", { tournamentId: t.id })}
                    className="rounded-md border border-token bg-overlay px-2.5 py-1 text-[10px] font-semibold text-text-2 hover:text-text-1"
                  >
                    View Details
                  </button>
                  {(t.status === "live" || t.status === "registration_closed") && (
                    <button
                      onClick={() => setDeclareTournamentId(t.id)}
                      className="flex items-center gap-1 rounded-md bg-gold/15 px-2.5 py-1 text-[10px] font-semibold text-gold hover:bg-gold/25"
                    >
                      <Trophy className="h-2.5 w-2.5" />
                      Declare Results
                    </button>
                  )}
                  {t.status === "registration_open" && (
                    <button
                      onClick={() => {
                        cancelTournament(t.id, "Cancelled by admin");
                        pushToast({ title: "Tournament cancelled + refunds processed", variant: "info" });
                      }}
                      className="flex items-center gap-1 rounded-md bg-red-500/15 px-2.5 py-1 text-[10px] font-semibold text-red-400 hover:bg-red-500/25"
                    >
                      <XCircle className="h-2.5 w-2.5" />
                      Cancel
                    </button>
                  )}
                  <span className="ml-auto text-[10px] text-text-3">
                    Single Round · {t.winnerCount} winners
                  </span>
                </div>

                {/* Joined users list — find the corresponding match */}
                {(() => {
                  let matchMatch: GameMatch | null = null;
                  for (const card of editableMatchCards) {
                    const found = card.matches.find((m) => m.title === t.name || m.id === `tour-${t.id}`);
                    if (found) { matchMatch = found; break; }
                  }
                  if (!matchMatch || !matchMatch.joinedUsers || matchMatch.joinedUsers.length === 0) return null;
                  return (
                    <div className="border-t border-token px-3 py-2">
                      <JoinedUsersList
                        users={matchMatch.joinedUsers}
                        maxSlots={matchMatch.slotsTotal}
                        currentUserId={user?.id}
                        variant="compact"
                      />
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <AnimatePresence>
        {showCreate && (
          <CreateTournamentModal
            games={games}
            onClose={() => setShowCreate(false)}
            onCreate={(data) => {
              createTournament(data as any);
              pushToast({
                title: "Tournament created! ✓",
                description: `${data.name} — ${data.mode} · Entry ₹${data.entryFee} · Prize ₹${(data.prizePool && data.prizePool > 0 ? data.prizePool : Math.round((data.entryFee || 0) * (data.maxParticipants || 0) * (1 - (data.commissionRate || 10) / 100))).toLocaleString("en-IN")}`,
                variant: "success",
              });
              setShowCreate(false);
            }}
          />
        )}
      </AnimatePresence>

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
// CREATE TOURNAMENT MODAL — bottom-sheet, same style as Add Match
// ============================================================
const TOURNAMENT_MODES = ["Solo", "Duo", "Squad", "CS 1V1", "CS 2V2", "Lone Wolf", "1V1", "4P"];

function CreateTournamentModal({
  games,
  onClose,
  onCreate,
}: {
  games: any[];
  onClose: () => void;
  onCreate: (data: any) => void;
}) {
  const [name, setName] = useState("");
  const [gameSlug, setGameSlug] = useState("free-fire-max");
  const [mode, setMode] = useState("Solo");
  const [map, setMap] = useState("");
  const [entryFee, setEntryFee] = useState("50");
  const [perKill, setPerKill] = useState("2");
  const [maxParticipants, setMaxParticipants] = useState("50");
  const [commissionRate, setCommissionRate] = useState("10");
  const [prizePool, setPrizePool] = useState("");
  const [startDateTime, setStartDateTime] = useState("");
  const [startInMinutes, setStartInMinutes] = useState("60");
  const [roomId, setRoomId] = useState("");
  const [roomPassword, setRoomPassword] = useState("");
  const [description, setDescription] = useState("");
  const [rules, setRules] = useState("");
  const [status, setStatus] = useState("registration_open");
  // Tournament type is always "single_elimination" — single-round format only.
  const type = "single_elimination";

  const selectedGame = games.find((g) => g.slug === gameSlug) || games[0];
  const autoPrize = Math.round(
    (parseFloat(entryFee) || 0) * (parseInt(maxParticipants) || 0) * (1 - (parseInt(commissionRate) || 10) / 100),
  );
  const finalPrize = prizePool && parseInt(prizePool) > 0 ? parseInt(prizePool) : autoPrize;

  const handleSubmit = () => {
    if (!name.trim()) return;
    const startTime = startDateTime
      ? new Date(startDateTime).toISOString()
      : new Date(Date.now() + parseInt(startInMinutes) * 60000).toISOString();
    onCreate({
      name: name.trim(),
      gameSlug,
      mode,
      map: map.trim(),
      entryFee: parseFloat(entryFee) || 0,
      perKill: parseFloat(perKill) || 0,
      maxParticipants: parseInt(maxParticipants) || 0,
      commissionRate: parseInt(commissionRate) || 10,
      prizePool: finalPrize,
      startTime,
      roomId: roomId.trim() || undefined,
      roomPassword: roomPassword.trim() || undefined,
      description: description.trim() || undefined,
      rules: rules.trim() || undefined,
      status,
      type,
    });
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm"
      />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        className="fixed bottom-0 left-0 right-0 z-50 max-h-[90vh] overflow-y-auto rounded-t-3xl border-t border-token bg-raised p-6 pb-8"
      >
        <div className="mx-auto max-w-md">
          {/* Header */}
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
                style={{
                  backgroundColor: `${selectedGame?.primaryColor || "#7C3AED"}22`,
                  border: `1px solid ${selectedGame?.primaryColor || "#7C3AED"}55`,
                }}
              >
                {selectedGame?.iconUrl || "🎮"}
              </div>
              <div>
                <h3 className="text-lg font-bold text-text-1">New Tournament</h3>
                <p className="text-[11px] text-text-3">Create with full pricing & credentials</p>
              </div>
            </div>
            <button onClick={onClose} className="rounded-lg p-1 text-text-3 hover:text-text-1">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* ① Game + Mode */}
          <div className="mb-3">
            <label className="text-[10px] font-bold uppercase tracking-wider text-brand">① Game & Mode</label>
            <div className="mt-1.5 grid grid-cols-1 gap-2">
              <select
                value={gameSlug}
                onChange={(e) => setGameSlug(e.target.value)}
                className="w-full rounded-xl border border-token bg-overlay py-2.5 px-3 text-sm text-text-1 focus:border-brand focus:outline-none"
              >
                {games.map((g) => (
                  <option key={g.slug} value={g.slug}>{g.iconUrl} {g.name}</option>
                ))}
              </select>
              <div className="flex flex-wrap gap-1.5">
                {TOURNAMENT_MODES.map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={cn(
                      "rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                      mode === m
                        ? "border-brand bg-brand/10 text-brand"
                        : "border-token bg-overlay text-text-2",
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ② Name & Map */}
          <div className="mb-3">
            <label className="text-[10px] font-bold uppercase tracking-wider text-brand">② Name & Map</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tournament Name *"
                className="w-full rounded-xl border border-token bg-overlay py-2.5 px-3 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
              />
              <input
                value={map}
                onChange={(e) => setMap(e.target.value)}
                placeholder="Map (e.g. Bermuda)"
                className="w-full rounded-xl border border-token bg-overlay py-2.5 px-3 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
              />
            </div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (optional)"
              rows={2}
              className="mt-2 w-full resize-none rounded-xl border border-token bg-overlay py-2.5 px-3 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
            />
          </div>

          {/* ③ Pricing */}
          <div className="mb-3">
            <label className="text-[10px] font-bold uppercase tracking-wider text-brand">③ Pricing</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <label className="text-[9px] uppercase text-text-3 flex items-center gap-0.5">
                  <IndianRupee className="h-2.5 w-2.5" /> Entry ₹
                </label>
                <input
                  type="number"
                  value={entryFee}
                  onChange={(e) => setEntryFee(e.target.value)}
                  step="1"
                  min="0"
                  className="mt-1 w-full rounded-lg border border-token bg-overlay py-2 px-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3 flex items-center gap-0.5">
                  <Crosshair className="h-2.5 w-2.5" /> Per Kill ₹
                </label>
                <input
                  type="number"
                  value={perKill}
                  onChange={(e) => setPerKill(e.target.value)}
                  step="0.25"
                  min="0"
                  className="mt-1 w-full rounded-lg border border-token bg-overlay py-2 px-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3 flex items-center gap-0.5">
                  <Users className="h-2.5 w-2.5" /> Players
                </label>
                <input
                  type="number"
                  value={maxParticipants}
                  onChange={(e) => setMaxParticipants(e.target.value)}
                  min="2"
                  className="mt-1 w-full rounded-lg border border-token bg-overlay py-2 px-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3">Commission %</label>
                <input
                  type="number"
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  min="0"
                  max="50"
                  className="mt-1 w-full rounded-lg border border-token bg-overlay py-2 px-2 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
            </div>

            {/* Prize Pool */}
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="text-[9px] uppercase text-text-3 flex items-center gap-0.5">
                  <Trophy className="h-2.5 w-2.5 text-gold" /> Prize Pool ₹ (manual)
                </label>
                <div className="mt-1 flex gap-1">
                  <input
                    type="number"
                    value={prizePool}
                    onChange={(e) => setPrizePool(e.target.value)}
                    placeholder={autoPrize.toString()}
                    min="0"
                    className="w-full rounded-lg border border-gold/30 bg-gold/5 py-2 px-2 text-sm font-mono font-bold text-gold placeholder:text-gold/40 focus:border-gold focus:outline-none"
                  />
                  <button
                    onClick={() => setPrizePool(autoPrize.toString())}
                    className="shrink-0 rounded-lg border border-token bg-overlay px-2 text-[10px] font-semibold text-text-2 hover:text-brand"
                  >
                    Auto
                  </button>
                </div>
              </div>
              <div className="flex items-end">
                <div className="w-full rounded-lg border border-gold/30 bg-gold/5 p-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1 text-text-2">
                      <Trophy className="h-3 w-3 text-gold" />
                      {prizePool && parseInt(prizePool) > 0 ? "Manual" : "Auto"}
                    </span>
                    <span className="font-mono font-bold text-gold">₹{finalPrize.toLocaleString("en-IN")}</span>
                  </div>
                  <p className="mt-0.5 text-[9px] text-text-3">
                    ₹{entryFee} × {maxParticipants} × {100 - (parseInt(commissionRate) || 10)}% = ₹{autoPrize}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ④ Schedule */}
          <div className="mb-3">
            <label className="text-[10px] font-bold uppercase tracking-wider text-brand">④ Schedule</label>
            <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="text-[9px] uppercase text-text-3">Start Date & Time (exact)</label>
                <input
                  type="datetime-local"
                  value={startDateTime}
                  onChange={(e) => setStartDateTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-token bg-overlay py-2.5 px-3 text-sm text-text-1 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3">Or starts in (minutes)</label>
                <input
                  type="number"
                  value={startInMinutes}
                  onChange={(e) => setStartInMinutes(e.target.value)}
                  min="1"
                  disabled={!!startDateTime}
                  className="mt-1 w-full rounded-xl border border-token bg-overlay py-2.5 px-3 text-sm font-mono font-bold text-text-1 focus:border-brand focus:outline-none disabled:opacity-40"
                />
              </div>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <div>
                <label className="text-[9px] uppercase text-text-3">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-token bg-overlay py-2 px-2 text-xs text-text-1 focus:border-brand focus:outline-none"
                >
                  <option value="registration_open">Registration Open</option>
                  <option value="draft">Draft (hidden)</option>
                  <option value="registration_closed">Registration Closed</option>
                </select>
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3">Format</label>
                <div className="mt-1 w-full rounded-lg border border-token bg-overlay/60 py-2 px-2 text-xs font-semibold text-text-2">
                  Single Round Tournament
                </div>
              </div>
            </div>
          </div>

          {/* ⑤ Room Credentials */}
          <div className="mb-4">
            <label className="text-[10px] font-bold uppercase tracking-wider text-brand">⑤ Room Credentials (optional)</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <div>
                <label className="text-[9px] uppercase text-text-3">Room ID</label>
                <input
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  placeholder="e.g. 538149"
                  className="mt-1 w-full rounded-lg border border-orange-500/20 bg-orange-500/5 py-2 px-2 text-sm font-mono text-text-1 placeholder:text-text-3 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[9px] uppercase text-text-3">Password</label>
                <input
                  value={roomPassword}
                  onChange={(e) => setRoomPassword(e.target.value)}
                  placeholder="e.g. P9FQZ2"
                  className="mt-1 w-full rounded-lg border border-orange-500/20 bg-orange-500/5 py-2 px-2 text-sm font-mono text-text-1 placeholder:text-text-3 focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>
            <p className="mt-1 text-[10px] text-text-3">Visible to joined players 5 min before start. Can also set later.</p>
          </div>

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={!name.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-xl gradient-brand py-3.5 text-sm font-bold text-white transition-transform active:scale-95 disabled:opacity-50"
          >
            <Trophy className="h-4 w-4" />
            Create Tournament
          </button>
        </div>
      </motion.div>
    </>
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
  const { adminWithdrawals, approveWithdrawal, rejectWithdrawal, pushToast, adminUsers } = useAppStore();
  const [filter, setFilter] = useState<"pending" | "completed" | "rejected" | "all">("pending");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  // Stats
  const stats = useMemo(() => {
    const pending = adminWithdrawals.filter((w) => w.status === "pending");
    const completed = adminWithdrawals.filter((w) => w.status === "completed");
    const rejected = adminWithdrawals.filter((w) => w.status === "rejected");
    return {
      pending: pending.length,
      completed: completed.length,
      rejected: rejected.length,
      pendingAmount: pending.reduce((s, w) => s + w.amount, 0),
      completedAmount: completed.reduce((s, w) => s + w.amount, 0),
      rejectedAmount: rejected.reduce((s, w) => s + w.amount, 0),
    };
  }, [adminWithdrawals]);

  const filtered = useMemo(() => {
    return adminWithdrawals
      .filter((w) => (filter === "all" ? true : w.status === filter))
      .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  }, [adminWithdrawals, filter]);

  const getUserName = (userId: string) => {
    const u = adminUsers.find((x) => x.id === userId);
    return u?.name || "Unknown User";
  };

  const getUserWallet = (userId: string) => {
    const u = adminUsers.find((x) => x.id === userId);
    if (!u) return null;
    return { winning: u.winningBalance, main: u.mainBalance, isFrozen: u.isFrozen };
  };

  const handleApprove = (id: string, amount: number, userName: string) => {
    approveWithdrawal(id);
    pushToast({
      title: "Withdrawal Approved ✓",
      description: `₹${amount.toLocaleString("en-IN")} for ${userName} — will be credited within 6 hours`,
      variant: "success",
    });
  };

  const handleReject = (id: string, amount: number, userName: string) => {
    rejectWithdrawal(id, rejectNote.trim() || undefined);
    pushToast({
      title: "Withdrawal Rejected",
      description: `₹${amount.toLocaleString("en-IN")} for ${userName} refunded to wallet${rejectNote ? ` — ${rejectNote}` : ""}`,
      variant: "warning",
    });
    setRejectingId(null);
    setRejectNote("");
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-bold text-text-1">Withdrawal Requests</h3>
        <p className="text-[11px] text-text-3">Review user withdrawal requests — approve to release funds, reject to refund</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryStat icon={Hourglass} label="Pending" value={stats.pending.toString()} color="#F59E0B" />
        <SummaryStat icon={CheckCircle2} label="Completed" value={stats.completed.toString()} color="#10B981" />
        <SummaryStat icon={XCircle} label="Rejected" value={stats.rejected.toString()} color="#EF4444" />
        <SummaryStat icon={IndianRupee} label="Pending ₹" value={`₹${stats.pendingAmount.toLocaleString("en-IN")}`} color="#7C3AED" />
      </div>

      {/* Pending liability callout */}
      {stats.pendingAmount > 0 && (
        <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-3 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-text-3">Pending withdrawal liability</p>
            <p className="font-mono text-lg font-bold text-yellow-400">₹{stats.pendingAmount.toLocaleString("en-IN")}</p>
          </div>
          <p className="text-[10px] text-text-3">{stats.pending} request{stats.pending !== 1 ? "s" : ""} awaiting review</p>
        </div>
      )}

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {([
          { key: "pending", label: `Pending (${stats.pending})` },
          { key: "completed", label: `Completed (${stats.completed})` },
          { key: "rejected", label: `Rejected (${stats.rejected})` },
          { key: "all", label: `All (${adminWithdrawals.length})` },
        ] as const).map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors",
              filter === f.key
                ? "border-brand bg-brand/15 text-brand"
                : "border-token bg-overlay text-text-2 hover:text-text-1",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Withdrawal list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-token bg-overlay/30 p-8 text-center">
          <Wallet className="mx-auto h-8 w-8 text-text-3" />
          <p className="mt-2 text-sm font-semibold text-text-2">No {filter !== "all" ? filter : ""} withdrawals</p>
          <p className="text-[11px] text-text-3">
            {filter === "pending"
              ? "When users request withdrawals, they'll appear here for review"
              : "Try a different filter"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((w) => {
            const wallet = getUserWallet(w.userId);
            const isRejecting = rejectingId === w.id;
            return (
              <div
                key={w.id}
                className={cn(
                  "rounded-xl border bg-raised overflow-hidden",
                  w.status === "pending" ? "border-yellow-500/30" :
                  w.status === "completed" ? "border-green-500/20" :
                  w.status === "rejected" ? "border-red-500/20" : "border-token",
                )}
              >
                {/* Top row */}
                <div className="flex items-center gap-3 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-overlay">
                    <ArrowUpRight className="h-4 w-4 text-orange-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-text-1">{formatCurrency(w.amount)}</p>
                      <span className="rounded-md bg-overlay px-1.5 py-0.5 text-[10px] font-semibold uppercase text-text-2">
                        {w.walletType}
                      </span>
                      <span className="text-[11px] text-text-3">·</span>
                      <span className="text-[11px] text-text-2">{getUserName(w.userId)}</span>
                    </div>
                    <p className="text-[11px] text-text-3 truncate">{w.accountName} · {w.upiId}</p>
                    <p className="mt-0.5 text-[10px] text-text-3">
                      {relativeTime(w.requestedAt)}
                      {w.reviewedAt && ` · reviewed ${relativeTime(w.reviewedAt)}`}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase",
                      w.status === "pending" ? "bg-yellow-500/15 text-yellow-400" :
                      w.status === "completed" ? "bg-green-500/15 text-green-400" :
                      w.status === "rejected" ? "bg-red-500/15 text-red-400" :
                      "bg-slate-500/15 text-slate-400",
                    )}
                  >
                    {w.status}
                  </span>
                </div>

                {/* User wallet balance row (for pending) */}
                {w.status === "pending" && wallet && (
                  <div className="flex items-center gap-3 border-t border-token bg-overlay/30 px-3 py-1.5 text-[10px]">
                    <span className="text-text-3">User wallet:</span>
                    <span className="font-mono text-text-2">Winning ₹{wallet.winning.toLocaleString("en-IN")}</span>
                    <span className="text-text-3">·</span>
                    <span className="font-mono text-text-2">Main ₹{wallet.main.toLocaleString("en-IN")}</span>
                    {wallet.isFrozen && (
                      <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-red-400">⚠ Frozen</span>
                    )}
                  </div>
                )}

                {/* Admin note (for reviewed) */}
                {w.status !== "pending" && w.adminNote && (
                  <div className="border-t border-token bg-overlay/30 px-3 py-1.5">
                    <p className="text-[9px] uppercase tracking-wide text-text-3">Admin note</p>
                    <p className="text-[11px] text-text-2">{w.adminNote}</p>
                  </div>
                )}

                {/* Action row for pending */}
                {w.status === "pending" && (
                  <div className="flex items-center gap-2 border-t border-token bg-overlay/30 px-3 py-2">
                    <button
                      onClick={() => handleApprove(w.id, w.amount, getUserName(w.userId))}
                      disabled={wallet?.isFrozen}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-green-500/15 py-1.5 text-xs font-bold text-green-400 hover:bg-green-500/25 disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve &amp; Release
                    </button>
                    <button
                      onClick={() => { setRejectingId(w.id); setRejectNote(""); }}
                      className="flex items-center justify-center gap-1 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-400 hover:bg-red-500/25"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject &amp; Refund
                    </button>
                  </div>
                )}

                {/* Reject reason form */}
                {isRejecting && w.status === "pending" && (
                  <div className="border-t border-token p-3 space-y-2 bg-red-500/5">
                    <label className="text-[10px] uppercase tracking-wide text-red-400">Rejection reason (optional — shown to user)</label>
                    <input
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      placeholder="e.g. Invalid UPI ID, suspicious activity"
                      className="w-full rounded-md border border-token bg-overlay px-2 py-1.5 text-[11px] text-text-1 placeholder:text-text-3 focus:border-red-500 focus:outline-none"
                    />
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleReject(w.id, w.amount, getUserName(w.userId))}
                        className="flex-1 rounded-md bg-red-500/80 py-1.5 text-[11px] font-bold text-white hover:bg-red-500"
                      >
                        Confirm Reject &amp; Refund ₹{w.amount.toLocaleString("en-IN")}
                      </button>
                      <button
                        onClick={() => { setRejectingId(null); setRejectNote(""); }}
                        className="rounded-md border border-token px-3 py-1.5 text-[11px] font-semibold text-text-2 hover:text-text-1"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================
// KILL REWARDS TAB — Per-kill submission review & approval
// ============================================================
function KillRewardsTab() {
  const {
    killSubmissions,
    approveKillSubmission,
    approveKillSubmissionWithOverride,
    rejectKillSubmission,
    bulkApproveByMatch,
    adminManualCreditKill,
    pushToast,
    adminUsers,
    editableMatchCards,
  } = useAppStore();
  useNow(15000); // re-render every 15s so live status stays fresh
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [search, setSearch] = useState("");
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  // Per-submission UI state
  const [overrideId, setOverrideId] = useState<string | null>(null);
  const [overrideAmount, setOverrideAmount] = useState("");
  const [overrideKills, setOverrideKills] = useState("");
  // Manual credit UI state — keyed by `${matchId}:${userId}`
  const [manualCreditKey, setManualCreditKey] = useState<string | null>(null);
  const [manualKills, setManualKills] = useState("");
  const [manualPerKill, setManualPerKill] = useState("");

  // ---- Build a match-centric view: one entry per match with per-user rows ----
  type UserRow = {
    userId: string;
    userName: string;
    userAvatar?: string;
    joinedAt: string;
    submission?: typeof killSubmissions[number];
  };
  type MatchGroup = {
    matchId: string;
    matchNumber: number;
    matchTitle: string;
    gameName: string;
    gameSlug: string;
    gameIcon: string;
    gameColor: string;
    mode: string;
    map: string;
    perKill: number;
    startTime: string;
    slotsTotal: number;
    rows: UserRow[];
    pendingCount: number;
    approvedCount: number;
    rejectedCount: number;
    noSubmissionCount: number;
    totalPendingValue: number;
    totalApprovedValue: number;
    liveStatus: "upcoming" | "ongoing" | "completed";
  };

  const matchGroups = useMemo<MatchGroup[]>(() => {
    // Index submissions by (matchId, userId) — most recent first
    const subsByMatch = new Map<string, typeof killSubmissions[number][]>();
    killSubmissions.forEach((s) => {
      const arr = subsByMatch.get(s.matchId) || [];
      arr.push(s);
      subsByMatch.set(s.matchId, arr);
    });

    const groups: MatchGroup[] = [];
    editableMatchCards.forEach((card) => {
      card.matches.forEach((match) => {
        // Skip matches with no per-kill reward
        if (!match.perKill || match.perKill <= 0) return;
        const joinedUsers = match.joinedUsers || [];
        const subs = subsByMatch.get(match.id) || [];

        // Build rows: one per joined user
        const rows: UserRow[] = joinedUsers.map((ju) => {
          const userSubs = subs
            .filter((s) => s.userId === ju.id)
            .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
          return {
            userId: ju.id,
            userName: ju.name,
            userAvatar: ju.avatar,
            joinedAt: ju.joinedAt,
            submission: userSubs[0],
          };
        });

        // Also include submissions from users NOT in joinedUsers (e.g. they left)
        subs.forEach((s) => {
          if (!rows.some((r) => r.userId === s.userId)) {
            rows.push({
              userId: s.userId,
              userName: s.userName,
              userAvatar: s.userAvatar,
              joinedAt: s.submittedAt,
              submission: s,
            });
          }
        });

        // Skip matches with no joined users AND no submissions
        if (rows.length === 0) return;

        const pendingCount = rows.filter((r) => r.submission?.status === "pending").length;
        const approvedCount = rows.filter((r) => r.submission?.status === "approved").length;
        const rejectedCount = rows.filter((r) => r.submission?.status === "rejected").length;
        const noSubmissionCount = rows.filter((r) => !r.submission).length;
        const totalPendingValue = rows
          .filter((r) => r.submission?.status === "pending")
          .reduce((s, r) => s + (r.submission?.rewardAmount || 0), 0);
        const totalApprovedValue = rows
          .filter((r) => r.submission?.status === "approved")
          .reduce((s, r) => s + (r.submission?.rewardAmount || 0), 0);

        groups.push({
          matchId: match.id,
          matchNumber: match.matchNumber,
          matchTitle: match.title,
          gameName: card.gameName,
          gameSlug: card.gameSlug,
          gameIcon: card.icon,
          gameColor: card.primaryColor,
          mode: match.mode,
          map: match.map,
          perKill: match.perKill,
          startTime: match.startTime,
          slotsTotal: match.slotsTotal,
          rows: rows.sort((a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()),
          pendingCount,
          approvedCount,
          rejectedCount,
          noSubmissionCount,
          totalPendingValue,
          totalApprovedValue,
          liveStatus: getLiveMatchStatus(match),
        });
      });
    });

    const order: Record<string, number> = { ongoing: 0, upcoming: 1, completed: 2 };
    return groups.sort((a, b) => {
      if (a.liveStatus !== b.liveStatus) return order[a.liveStatus] - order[b.liveStatus];
      return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
    });
  }, [killSubmissions, editableMatchCards]);

  // Apply filter: which matches to show
  const filteredGroups = useMemo(() => {
    return matchGroups
      .filter((g) => {
        if (filter === "all") return true;
        if (filter === "pending") return g.pendingCount > 0;
        if (filter === "approved") return g.approvedCount > 0;
        if (filter === "rejected") return g.rejectedCount > 0;
        return true;
      })
      .filter((g) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          g.matchTitle.toLowerCase().includes(q) ||
          g.gameName.toLowerCase().includes(q) ||
          g.mode.toLowerCase().includes(q) ||
          g.rows.some((r) => r.userName.toLowerCase().includes(q))
        );
      });
  }, [matchGroups, filter, search]);

  // Overall stats
  const stats = useMemo(() => {
    const allSubs = killSubmissions;
    return {
      pending: allSubs.filter((s) => s.status === "pending").length,
      approved: allSubs.filter((s) => s.status === "approved").length,
      rejected: allSubs.filter((s) => s.status === "rejected").length,
      totalKills: allSubs.filter((s) => s.status === "approved").reduce((s, x) => s + x.kills, 0),
      pendingValue: allSubs.filter((s) => s.status === "pending").reduce((s, x) => s + x.rewardAmount, 0),
      approvedValue: allSubs.filter((s) => s.status === "approved").reduce((s, x) => s + x.rewardAmount, 0),
      matchesWithPlayers: matchGroups.length,
    };
  }, [killSubmissions, matchGroups]);

  // ---- Action handlers ----
  const handleApprove = (sub: typeof killSubmissions[number]) => {
    const r = approveKillSubmission(sub.id);
    if (r.success) {
      pushToast({
        title: "Approved \u2713",
        description: `${sub.userName} credited \u20b9${sub.rewardAmount} to winning wallet (bal \u20b9${r.newBalance})`,
        variant: "success",
      });
    } else {
      pushToast({ title: "Approve failed", description: r.error, variant: "destructive" });
    }
  };

  const handleApproveOverride = (sub: typeof killSubmissions[number]) => {
    const amt = parseFloat(overrideAmount);
    if (isNaN(amt) || amt < 0) {
      pushToast({ title: "Invalid amount", description: "Enter a valid reward amount", variant: "destructive" });
      return;
    }
    const kills = overrideKills.trim() ? parseInt(overrideKills) : undefined;
    if (kills !== undefined && (isNaN(kills) || kills < 0)) {
      pushToast({ title: "Invalid kills", description: "Kills must be a non-negative number", variant: "destructive" });
      return;
    }
    const r = approveKillSubmissionWithOverride(sub.id, amt, kills);
    if (r.success) {
      pushToast({
        title: "Approved with override \u2713",
        description: `${sub.userName} credited \u20b9${amt} (bal \u20b9${r.newBalance})`,
        variant: "success",
      });
      setOverrideId(null);
      setOverrideAmount("");
      setOverrideKills("");
    } else {
      pushToast({ title: "Approve failed", description: r.error, variant: "destructive" });
    }
  };

  const handleReject = (sub: typeof killSubmissions[number]) => {
    const r = rejectKillSubmission(sub.id, "Rejected by admin");
    if (r.success) {
      pushToast({
        title: "Rejected",
        description: `${sub.userName}'s submission rejected`,
        variant: "warning",
      });
    } else {
      pushToast({ title: "Reject failed", description: r.error, variant: "destructive" });
    }
  };

  const handleBulkApprove = (g: MatchGroup) => {
    const r = bulkApproveByMatch(g.matchId);
    if (r.success) {
      pushToast({
        title: `Bulk Approved \u2713`,
        description: `${r.approvedCount} submissions for ${g.matchTitle} \u2014 \u20b9${r.totalCredited} credited`,
        variant: "success",
      });
    } else {
      pushToast({ title: "Bulk approve failed", description: r.error, variant: "destructive" });
    }
  };

  const handleManualCredit = (g: MatchGroup, row: UserRow) => {
    const kills = parseInt(manualKills);
    if (isNaN(kills) || kills < 0) {
      pushToast({ title: "Invalid kills", description: "Enter a non-negative kill count", variant: "destructive" });
      return;
    }
    const perKill = manualPerKill.trim() ? parseFloat(manualPerKill) : g.perKill;
    if (isNaN(perKill) || perKill < 0) {
      pushToast({ title: "Invalid rate", description: "Enter a valid per-kill rate", variant: "destructive" });
      return;
    }
    const r = adminManualCreditKill({
      matchId: g.matchId,
      userId: row.userId,
      userName: row.userName,
      userAvatar: row.userAvatar,
      kills,
      perKillRate: perKill,
      adminNote: `Manual credit by admin for ${g.matchTitle}`,
    });
    if (r.success) {
      const reward = kills * perKill;
      pushToast({
        title: "Manual Credit \u2713",
        description: `${row.userName} credited \u20b9${reward} (${kills} \u00d7 \u20b9${perKill}) \u2014 bal \u20b9${r.newBalance}`,
        variant: "success",
      });
      setManualCreditKey(null);
      setManualKills("");
      setManualPerKill("");
    } else {
      pushToast({ title: "Manual credit failed", description: r.error, variant: "destructive" });
    }
  };

  const getWalletBal = (userId: string) => {
    const u = adminUsers.find((x) => x.id === userId);
    return u ? { winning: u.winningBalance, isFrozen: u.isFrozen } : null;
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-bold text-text-1">Kill Reward Distribution</h3>
        <p className="text-[11px] text-text-3">
          Match-centric view \u2014 every joined player is listed per match. Review submissions, override amounts,
          or manually credit. Protects against fraud by showing who joined but didn\u2019t submit.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryStat icon={Crosshair} label="Matches" value={stats.matchesWithPlayers.toString()} color="#7C3AED" />
        <SummaryStat icon={Hourglass} label="Pending" value={stats.pending.toString()} color="#F59E0B" />
        <SummaryStat icon={CheckCircle2} label="Approved" value={stats.approved.toString()} color="#10B981" />
        <SummaryStat icon={XCircle} label="Rejected" value={stats.rejected.toString()} color="#EF4444" />
      </div>

      {/* Liability callout */}
      {(stats.pendingValue > 0 || stats.approvedValue > 0) && (
        <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-3 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-text-3">Pending liability</p>
            <p className="font-mono text-lg font-bold text-yellow-400">\u20b9{stats.pendingValue.toLocaleString("en-IN")}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wide text-text-3">Already paid out</p>
            <p className="font-mono text-sm font-bold text-green-400">\u20b9{stats.approvedValue.toLocaleString("en-IN")}</p>
          </div>
        </div>
      )}

      {/* Filters + search */}
      <div className="flex flex-wrap items-center gap-2">
        {([
          { key: "pending", label: `Pending (${stats.pending})` },
          { key: "approved", label: `Approved (${stats.approved})` },
          { key: "rejected", label: `Rejected (${stats.rejected})` },
          { key: "all", label: `All Matches (${stats.matchesWithPlayers})` },
        ] as const).map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors",
              filter === f.key
                ? "border-brand bg-brand/15 text-brand"
                : "border-token bg-overlay text-text-2 hover:text-text-1",
            )}
          >
            {f.label}
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-56">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search match or player..."
            className="w-full rounded-md border border-token bg-overlay py-1 pl-7 pr-2 text-[11px] text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      {/* Empty state */}
      {filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-token bg-overlay/30 p-8 text-center">
          <Camera className="mx-auto h-8 w-8 text-text-3" />
          <p className="mt-2 text-sm font-semibold text-text-2">No {filter !== "all" ? filter : ""} matches</p>
          <p className="text-[11px] text-text-3">
            {filter === "pending"
              ? "When users submit kill counts + screenshots, matches will appear here grouped with all joined players."
              : "Try a different filter, or wait for users to join matches with per-kill rewards."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGroups.map((g) => (
            <MatchKillCard
              key={g.matchId}
              group={g}
              expanded={expandedMatchId === g.matchId}
              onToggle={() => setExpandedMatchId(expandedMatchId === g.matchId ? null : g.matchId)}
              walletLookup={getWalletBal}
              onApprove={handleApprove}
              onReject={handleReject}
              onBulkApprove={() => handleBulkApprove(g)}
              overrideId={overrideId}
              setOverrideId={setOverrideId}
              overrideAmount={overrideAmount}
              setOverrideAmount={setOverrideAmount}
              overrideKills={overrideKills}
              setOverrideKills={setOverrideKills}
              onApproveOverride={handleApproveOverride}
              manualCreditKey={manualCreditKey}
              setManualCreditKey={setManualCreditKey}
              manualKills={manualKills}
              setManualKills={setManualKills}
              manualPerKill={manualPerKill}
              setManualPerKill={setManualPerKill}
              onManualCredit={(row) => handleManualCredit(g, row)}
              onLightbox={setLightboxImage}
            />
          ))}
        </div>
      )}

      {/* Image lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
        >
          <button
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Kill proof full size"
            className="max-w-full max-h-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

// ============================================================
// MATCH KILL CARD — one card per match, lists ALL joined users
// ============================================================
type MatchGroup = {
  matchId: string;
  matchNumber: number;
  matchTitle: string;
  gameName: string;
  gameSlug: string;
  gameIcon: string;
  gameColor: string;
  mode: string;
  map: string;
  perKill: number;
  startTime: string;
  slotsTotal: number;
  rows: {
    userId: string;
    userName: string;
    userAvatar?: string;
    joinedAt: string;
    submission?: any;
  }[];
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  noSubmissionCount: number;
  totalPendingValue: number;
  totalApprovedValue: number;
  liveStatus: "upcoming" | "ongoing" | "completed";
};

function MatchKillCard({
  group: g,
  expanded,
  onToggle,
  walletLookup,
  onApprove,
  onReject,
  onBulkApprove,
  overrideId,
  setOverrideId,
  overrideAmount,
  setOverrideAmount,
  overrideKills,
  setOverrideKills,
  onApproveOverride,
  manualCreditKey,
  setManualCreditKey,
  manualKills,
  setManualKills,
  manualPerKill,
  setManualPerKill,
  onManualCredit,
  onLightbox,
}: {
  group: MatchGroup;
  expanded: boolean;
  onToggle: () => void;
  walletLookup: (userId: string) => { winning: number; isFrozen: boolean } | null;
  onApprove: (sub: any) => void;
  onReject: (sub: any) => void;
  onBulkApprove: () => void;
  overrideId: string | null;
  setOverrideId: (id: string | null) => void;
  overrideAmount: string;
  setOverrideAmount: (v: string) => void;
  overrideKills: string;
  setOverrideKills: (v: string) => void;
  onApproveOverride: (sub: any) => void;
  manualCreditKey: string | null;
  setManualCreditKey: (k: string | null) => void;
  manualKills: string;
  setManualKills: (v: string) => void;
  manualPerKill: string;
  setManualPerKill: (v: string) => void;
  onManualCredit: (row: { userId: string; userName: string; userAvatar?: string; joinedAt: string; submission?: any }) => void;
  onLightbox: (img: string) => void;
}) {
  const schedule = new Date(g.startTime);
  const dateStr = schedule.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  const timeStr = schedule.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  const fillPercent = g.slotsTotal > 0 ? (g.rows.length / g.slotsTotal) * 100 : 0;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border bg-raised",
        g.liveStatus === "ongoing" ? "border-red-500/30" : "border-token",
      )}
      style={{ borderLeftWidth: "3px", borderLeftColor: g.gameColor }}
    >
      {/* Header — clickable */}
      <button
        onClick={onToggle}
        className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-overlay/30"
      >
        <div className="text-2xl shrink-0">{g.gameIcon}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="rounded-md bg-brand/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand shrink-0">
              #{g.matchNumber}
            </span>
            <p className="truncate text-sm font-bold text-text-1">{g.matchTitle}</p>
            <LiveStatusBadge status={g.liveStatus} />
            {g.pendingCount > 0 && (
              <span className="rounded bg-yellow-500/15 px-1 py-0.5 text-[9px] font-bold uppercase text-yellow-400">
                {g.pendingCount} pending
              </span>
            )}
            {g.noSubmissionCount > 0 && (
              <span className="rounded bg-slate-500/15 px-1 py-0.5 text-[9px] font-bold uppercase text-slate-400">
                {g.noSubmissionCount} no submit
              </span>
            )}
          </div>
          <p className="truncate text-[11px] text-text-3">
            {g.gameName} \u00b7 {g.mode} \u00b7 {g.map} \u00b7 {dateStr} {timeStr}
          </p>
          <p className="mt-0.5 flex items-center gap-2 text-[10px] text-text-3">
            <span className="flex items-center gap-0.5 text-blue-400">
              <Crosshair className="h-2.5 w-2.5" /> \u20b9{g.perKill}/kill
            </span>
            <span className="flex items-center gap-0.5 text-green-400">
              <CheckCircle2 className="h-2.5 w-2.5" /> \u20b9{g.totalApprovedValue} paid
            </span>
            {g.totalPendingValue > 0 && (
              <span className="flex items-center gap-0.5 text-yellow-400">
                <Hourglass className="h-2.5 w-2.5" /> \u20b9{g.totalPendingValue} pending
              </span>
            )}
          </p>
        </div>
        {/* Slots summary */}
        <div className="text-right shrink-0">
          <p className="font-mono text-sm font-bold text-text-1">
            {g.rows.length}
            <span className="text-text-3">/{g.slotsTotal}</span>
          </p>
          <p className="text-[9px] uppercase tracking-wide text-text-3">players</p>
        </div>
        <div className="shrink-0 text-text-3">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {/* Slots bar */}
      <div className="px-3">
        <div className="h-1 overflow-hidden rounded-full bg-overlay">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${fillPercent}%`,
              backgroundColor: fillPercent >= 90 ? "#EF4444" : fillPercent >= 50 ? "#F59E0B" : g.gameColor,
            }}
          />
        </div>
      </div>

      {/* Bulk action bar */}
      {g.pendingCount > 0 && (
        <div className="mt-1 flex items-center justify-between gap-2 border-t border-token bg-overlay/30 px-3 py-1.5">
          <p className="text-[10px] text-text-3">
            <span className="font-bold text-yellow-400">{g.pendingCount}</span> pending submissions awaiting review
          </p>
          <button
            onClick={onBulkApprove}
            className="flex items-center gap-1 rounded-md bg-brand px-2.5 py-1 text-[10px] font-bold text-white hover:bg-brand/90"
          >
            <Zap className="h-3 w-3" /> Approve All Pending
          </button>
        </div>
      )}

      {/* Expanded: full per-user table */}
      {expanded && (
        <div className="border-t border-token">
          {/* Table header */}
          <div className="grid grid-cols-12 gap-2 border-b border-token bg-overlay/50 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wide text-text-3">
            <div className="col-span-1">#</div>
            <div className="col-span-4">Player</div>
            <div className="col-span-2">Kills</div>
            <div className="col-span-2">Reward</div>
            <div className="col-span-3 text-right">Action</div>
          </div>
          {/* Rows */}
          {g.rows.map((row, idx) => {
            const sub = row.submission;
            const wallet = walletLookup(row.userId);
            const isOverride = overrideId === sub?.id;
            const isManual = manualCreditKey === `${g.matchId}:${row.userId}`;
            return (
              <div key={`${g.matchId}-${row.userId}`} className="border-b border-token/50 last:border-b-0">
                <div
                  className={cn(
                    "grid grid-cols-12 gap-2 px-3 py-2 items-center text-[11px]",
                    sub?.status === "approved" && "bg-green-500/5",
                    sub?.status === "rejected" && "bg-red-500/5",
                    sub?.status === "pending" && "bg-yellow-500/5",
                    !sub && "bg-slate-500/5",
                  )}
                >
                  <div className="col-span-1 font-mono text-text-3">{idx + 1}</div>
                  <div className="col-span-4 flex items-center gap-1.5 min-w-0">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white" style={{ backgroundColor: idx === 0 ? "#F59E0B" : g.gameColor }}>
                      {idx === 0 ? <Crown className="h-3 w-3" /> : row.userAvatar || row.userName.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-text-1">{row.userName}</p>
                      <p className="text-[9px] text-text-3">
                        Joined {new Date(row.joinedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        {wallet && <span className={cn("ml-1", wallet.isFrozen ? "text-red-400" : "text-text-3")}>\u00b7 \u20b9{wallet.winning} winning{wallet.isFrozen ? " FROZEN" : ""}</span>}
                      </p>
                    </div>
                  </div>
                  <div className="col-span-2">
                    {sub ? (
                      <span className="font-mono font-bold text-text-1">{sub.kills}</span>
                    ) : (
                      <span className="text-text-3">\u2014</span>
                    )}
                  </div>
                  <div className="col-span-2">
                    {sub ? (
                      <span className="font-mono font-bold text-green-400">\u20b9{sub.rewardAmount}</span>
                    ) : (
                      <span className="text-text-3">\u2014</span>
                    )}
                  </div>
                  <div className="col-span-3 flex items-center justify-end gap-1 flex-wrap">
                    {/* Pending submission: Approve / Override / Reject + View image */}
                    {sub?.status === "pending" && (
                      <>
                        <button
                          onClick={() => onApprove(sub)}
                          disabled={wallet?.isFrozen}
                          className="flex items-center gap-0.5 rounded bg-green-500/15 px-1.5 py-1 text-[9px] font-bold text-green-400 hover:bg-green-500/25 disabled:opacity-40"
                          title="Approve & credit (uses submission kills \u00d7 per-kill rate)"
                        >
                          <Check className="h-2.5 w-2.5" /> Approve
                        </button>
                        <button
                          onClick={() => {
                            setOverrideId(isOverride ? null : sub.id);
                            setOverrideAmount(String(sub.rewardAmount));
                            setOverrideKills(String(sub.kills));
                            setManualCreditKey(null);
                          }}
                          className={cn(
                            "flex items-center gap-0.5 rounded px-1.5 py-1 text-[9px] font-bold",
                            isOverride ? "bg-brand text-white" : "bg-overlay text-text-2 hover:text-text-1",
                          )}
                          title="Override reward amount (admin discretion)"
                        >
                          <Pencil className="h-2.5 w-2.5" /> Override
                        </button>
                        <button
                          onClick={() => onReject(sub)}
                          className="flex items-center gap-0.5 rounded bg-red-500/15 px-1.5 py-1 text-[9px] font-bold text-red-400 hover:bg-red-500/25"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                        {sub.imagePreview && (
                          <button
                            onClick={() => onLightbox(sub.imagePreview)}
                            className="flex items-center gap-0.5 rounded border border-token px-1.5 py-1 text-[9px] font-semibold text-text-2 hover:text-text-1"
                            title="View screenshot"
                          >
                            <ImageIcon className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </>
                    )}
                    {/* Approved: show paid badge + view image */}
                    {sub?.status === "approved" && (
                      <>
                        <span className="rounded bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-green-400">Paid</span>
                        {sub.imagePreview && (
                          <button
                            onClick={() => onLightbox(sub.imagePreview)}
                            className="flex items-center gap-0.5 rounded border border-token px-1.5 py-1 text-[9px] font-semibold text-text-2 hover:text-text-1"
                          >
                            <ImageIcon className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </>
                    )}
                    {/* Rejected: show rejected badge + view image */}
                    {sub?.status === "rejected" && (
                      <>
                        <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-red-400">Rejected</span>
                        {sub.imagePreview && (
                          <button
                            onClick={() => onLightbox(sub.imagePreview)}
                            className="flex items-center gap-0.5 rounded border border-token px-1.5 py-1 text-[9px] font-semibold text-text-2 hover:text-text-1"
                          >
                            <ImageIcon className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </>
                    )}
                    {/* No submission: manual credit button */}
                    {!sub && (
                      <button
                        onClick={() => {
                          setManualCreditKey(isManual ? null : `${g.matchId}:${row.userId}`);
                          setManualKills("0");
                          setManualPerKill(String(g.perKill));
                          setOverrideId(null);
                        }}
                        className={cn(
                          "flex items-center gap-0.5 rounded px-1.5 py-1 text-[9px] font-bold",
                          isManual ? "bg-brand text-white" : "bg-blue-500/15 text-blue-400 hover:bg-blue-500/25",
                        )}
                        title="Manually credit kill reward (no screenshot submitted)"
                      >
                        <Calculator className="h-2.5 w-2.5" /> Manual Credit
                      </button>
                    )}
                  </div>
                </div>

                {/* Override panel */}
                {isOverride && sub?.status === "pending" && (
                  <div className="border-t border-brand/20 bg-brand/5 px-3 py-2">
                    <p className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-brand">
                      <Pencil className="h-3 w-3" /> Override Reward
                    </p>
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="text-[10px] text-text-3">
                        Kills
                        <input
                          type="number"
                          min="0"
                          value={overrideKills}
                          onChange={(e) => setOverrideKills(e.target.value)}
                          className="mt-0.5 block w-20 rounded-md border border-token bg-overlay px-2 py-1 text-[11px] text-text-1 focus:border-brand focus:outline-none"
                        />
                      </label>
                      <label className="text-[10px] text-text-3">
                        Reward (\u20b9 total)
                        <input
                          type="number"
                          min="0"
                          value={overrideAmount}
                          onChange={(e) => setOverrideAmount(e.target.value)}
                          className="mt-0.5 block w-28 rounded-md border border-token bg-overlay px-2 py-1 text-[11px] text-text-1 focus:border-brand focus:outline-none"
                        />
                      </label>
                      <div className="flex-1 text-[10px] text-text-3">
                        Default: {sub.kills} kills \u00d7 \u20b9{sub.perKillRate} = \u20b9{sub.rewardAmount}
                      </div>
                      <button
                        onClick={() => onApproveOverride(sub)}
                        className="flex items-center gap-1 rounded-md bg-green-500 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-green-500/90"
                      >
                        <Save className="h-3 w-3" /> Approve Override
                      </button>
                      <button
                        onClick={() => { setOverrideId(null); setOverrideAmount(""); setOverrideKills(""); }}
                        className="rounded-md border border-token px-2.5 py-1.5 text-[10px] font-semibold text-text-2 hover:text-text-1"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Manual credit panel */}
                {isManual && !sub && (
                  <div className="border-t border-blue-500/20 bg-blue-500/5 px-3 py-2">
                    <p className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-blue-400">
                      <Calculator className="h-3 w-3" /> Manual Credit \u2014 {row.userName}
                    </p>
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="text-[10px] text-text-3">
                        Kills
                        <input
                          type="number"
                          min="0"
                          value={manualKills}
                          onChange={(e) => setManualKills(e.target.value)}
                          className="mt-0.5 block w-20 rounded-md border border-token bg-overlay px-2 py-1 text-[11px] text-text-1 focus:border-blue-500 focus:outline-none"
                        />
                      </label>
                      <label className="text-[10px] text-text-3">
                        Per-kill (\u20b9)
                        <input
                          type="number"
                          min="0"
                          value={manualPerKill}
                          onChange={(e) => setManualPerKill(e.target.value)}
                          className="mt-0.5 block w-24 rounded-md border border-token bg-overlay px-2 py-1 text-[11px] text-text-1 focus:border-blue-500 focus:outline-none"
                        />
                      </label>
                      <div className="flex-1 text-[10px] text-text-3">
                        Total: \u20b9{(parseInt(manualKills || "0") * (parseFloat(manualPerKill || "0") || 0)).toLocaleString("en-IN")}
                      </div>
                      <button
                        onClick={() => onManualCredit(row)}
                        disabled={wallet?.isFrozen}
                        className="flex items-center gap-1 rounded-md bg-blue-500 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-blue-500/90 disabled:opacity-40"
                      >
                        <Save className="h-3 w-3" /> Credit Now
                      </button>
                      <button
                        onClick={() => { setManualCreditKey(null); setManualKills(""); setManualPerKill(""); }}
                        className="rounded-md border border-token px-2.5 py-1.5 text-[10px] font-semibold text-text-2 hover:text-text-1"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LiveStatusBadge({ status }: { status: "upcoming" | "ongoing" | "completed" }) {
  if (status === "ongoing") {
    return (
      <span className="flex items-center gap-0.5 rounded bg-red-500/15 px-1 py-0.5 text-[8px] font-bold uppercase text-red-400">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
        </span>
        LIVE
      </span>
    );
  }
  if (status === "upcoming") {
    return (
      <span className="rounded bg-green-500/15 px-1 py-0.5 text-[8px] font-bold uppercase text-green-400">
        UPCOMING
      </span>
    );
  }
  return (
    <span className="rounded bg-slate-500/15 px-1 py-0.5 text-[8px] font-bold uppercase text-slate-400">
      COMPLETED
    </span>
  );
}

function StatusBadge({ status }: { status: "pending" | "approved" | "rejected" }) {
  if (status === "pending") {
    return (
      <span className="flex items-center gap-0.5 rounded bg-yellow-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-yellow-400">
        <Hourglass className="h-2.5 w-2.5" /> Pending
      </span>
    );
  }
  if (status === "approved") {
    return (
      <span className="flex items-center gap-0.5 rounded bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-green-400">
        <Check className="h-2.5 w-2.5" /> Approved
      </span>
    );
  }
  return (
    <span className="flex items-center gap-0.5 rounded bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-red-400">
      <X className="h-2.5 w-2.5" /> Rejected
    </span>
  );
}

function DetailRow({ label, value, mono, highlight }: { label: string; value: string; mono?: boolean; highlight?: "green" | "red" }) {
  return (
    <div className="flex items-center justify-between rounded bg-overlay/40 px-1.5 py-1">
      <span className="text-text-3">{label}</span>
      <span
        className={cn(
          "truncate font-semibold text-text-1 ml-2",
          mono && "font-mono",
          highlight === "green" && "text-green-400",
          highlight === "red" && "text-red-400",
        )}
      >
        {value}
      </span>
    </div>
  );
}

// ============================================================
// KYC REVIEW TAB — Admin reviews submitted KYC documents
// ============================================================
function KycReviewTab() {
  const { adminUsers, approveKyc, rejectKyc, pushToast } = useAppStore();
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const stats = useMemo(() => {
    const pending = adminUsers.filter((u) => u.kycStatus === "pending");
    const approved = adminUsers.filter((u) => u.kycStatus === "approved");
    const rejected = adminUsers.filter((u) => u.kycStatus === "rejected");
    return {
      pending: pending.length,
      approved: approved.length,
      rejected: rejected.length,
      total: adminUsers.length,
    };
  }, [adminUsers]);

  const filtered = useMemo(() => {
    return adminUsers
      .filter((u) => (filter === "all" ? true : u.kycStatus === filter))
      .filter((u) => u.kycDetails) // only show users who actually submitted KYC
      .sort((a, b) => {
        // Pending first, then by submission date descending
        if (a.kycStatus === "pending" && b.kycStatus !== "pending") return -1;
        if (b.kycStatus === "pending" && a.kycStatus !== "pending") return 1;
        const aTime = new Date(a.kycDetails?.submittedAt || 0).getTime();
        const bTime = new Date(b.kycDetails?.submittedAt || 0).getTime();
        return bTime - aTime;
      });
  }, [adminUsers, filter]);

  const handleApprove = (userId: string, userName: string) => {
    approveKyc(userId);
    pushToast({
      title: "KYC Approved ✓",
      description: `${userName} can now withdraw from winning wallet`,
      variant: "success",
    });
  };

  const handleReject = (userId: string, userName: string) => {
    if (!rejectReason.trim()) {
      pushToast({ title: "Reason required", description: "Please provide a rejection reason for the user", variant: "destructive" });
      return;
    }
    rejectKyc(userId, rejectReason.trim());
    pushToast({
      title: "KYC Rejected",
      description: `${userName} notified. Reason: ${rejectReason}`,
      variant: "warning",
    });
    setRejectingId(null);
    setRejectReason("");
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-bold text-text-1">KYC Verification Requests</h3>
        <p className="text-[11px] text-text-3">Review user-submitted PAN, Aadhaar, bank details — approve to unlock winning wallet withdrawals</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryStat icon={Hourglass} label="Pending" value={stats.pending.toString()} color="#F59E0B" />
        <SummaryStat icon={CheckCircle2} label="Approved" value={stats.approved.toString()} color="#10B981" />
        <SummaryStat icon={XCircle} label="Rejected" value={stats.rejected.toString()} color="#EF4444" />
        <SummaryStat icon={Shield} label="Total Users" value={stats.total.toString()} color="#7C3AED" />
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {([
          { key: "pending", label: `Pending (${stats.pending})` },
          { key: "approved", label: `Approved (${stats.approved})` },
          { key: "rejected", label: `Rejected (${stats.rejected})` },
          { key: "all", label: `All (${stats.total})` },
        ] as const).map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors",
              filter === f.key
                ? "border-brand bg-brand/15 text-brand"
                : "border-token bg-overlay text-text-2 hover:text-text-1",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* KYC list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-token bg-overlay/30 p-8 text-center">
          <Shield className="mx-auto h-8 w-8 text-text-3" />
          <p className="mt-2 text-sm font-semibold text-text-2">No {filter !== "all" ? filter : ""} KYC submissions</p>
          <p className="text-[11px] text-text-3">
            {filter === "pending"
              ? "When users submit KYC details, they'll appear here for review"
              : "Try a different filter"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((u) => {
            const kyc = u.kycDetails!;
            const isExpanded = expandedId === u.id;
            const isRejecting = rejectingId === u.id;
            return (
              <div
                key={u.id}
                className={cn(
                  "rounded-xl border bg-raised overflow-hidden",
                  u.kycStatus === "pending" ? "border-yellow-500/30" :
                  u.kycStatus === "approved" ? "border-green-500/20" :
                  "border-red-500/20",
                )}
              >
                {/* Top row */}
                <div className="flex items-center gap-3 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-sm font-bold text-brand">
                    {u.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-text-1">{u.name}</p>
                      <StatusBadge status={u.kycStatus as "pending" | "approved" | "rejected"} />
                    </div>
                    <p className="truncate text-[11px] text-text-3">
                      {u.email} · PAN: {kyc.panNumber} · UPI: {kyc.upiId}
                    </p>
                    <p className="mt-0.5 text-[10px] text-text-3">
                      Submitted {relativeTime(kyc.submittedAt || u.joinedAt)}
                      {kyc.approvedAt && ` · Approved ${relativeTime(kyc.approvedAt)}`}
                    </p>
                  </div>
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : u.id)}
                    className="shrink-0 rounded-md border border-token px-2 py-1.5 text-[11px] font-semibold text-text-2 hover:text-text-1"
                  >
                    {isExpanded ? "Hide" : "View"}
                  </button>
                </div>

                {/* Action row for pending */}
                {u.kycStatus === "pending" && (
                  <div className="flex items-center gap-2 border-t border-token bg-overlay/30 px-3 py-2">
                    <button
                      onClick={() => handleApprove(u.id, u.name)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-green-500/15 py-1.5 text-xs font-bold text-green-400 hover:bg-green-500/25"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve KYC
                    </button>
                    <button
                      onClick={() => { setRejectingId(u.id); setExpandedId(u.id); setRejectReason(""); }}
                      className="flex items-center justify-center gap-1 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-400 hover:bg-red-500/25"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}

                {/* Expanded details */}
                {isExpanded && (
                  <div className="border-t border-token p-3 space-y-2 bg-overlay/20">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-text-3">Submitted Details</p>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <DetailRow label="Full Name" value={kyc.fullName} />
                      <DetailRow label="Date of Birth" value={kyc.dateOfBirth} />
                      <DetailRow label="PAN Number" value={kyc.panNumber} mono />
                      <DetailRow label="Aadhaar" value={`XXXX-XXXX-${kyc.aadhaarNumber.slice(-4)}`} mono />
                      <DetailRow label="Bank A/C" value={`XXXX${kyc.bankAccountNumber.slice(-4)}`} mono />
                      <DetailRow label="IFSC" value={kyc.ifscCode} mono />
                      <DetailRow label="Bank Name" value={kyc.bankName} />
                      <DetailRow label="UPI ID" value={kyc.upiId} mono />
                      <DetailRow label="Phone" value={`+91 ${u.phone}`} mono />
                      <DetailRow label="Email" value={u.email} />
                    </div>

                    {/* Verification tips */}
                    <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-blue-400">Verification Checklist</p>
                      <ul className="mt-1 space-y-0.5 text-[10px] text-text-2">
                        <li>✓ PAN format valid: {/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(kyc.panNumber) ? "Yes" : "✗ Invalid"}</li>
                        <li>✓ Aadhaar 12 digits: {kyc.aadhaarNumber.replace(/[^0-9]/g, "").length === 12 ? "Yes" : "✗ Invalid"}</li>
                        <li>✓ IFSC format valid: {/^[A-Z]{4}0[A-Z0-9]{6}$/.test(kyc.ifscCode) ? "Yes" : "✗ Invalid"}</li>
                        <li>✓ UPI format valid: {/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(kyc.upiId) ? "Yes" : "✗ Invalid"}</li>
                        <li>✓ Name matches PAN holder: Manual check required</li>
                      </ul>
                    </div>

                    {/* Rejection reason form */}
                    {isRejecting && u.kycStatus === "pending" && (
                      <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-2 space-y-1.5">
                        <label className="text-[10px] uppercase tracking-wide text-red-400">Rejection reason (required — shown to user)</label>
                        <input
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="e.g. PAN name doesn't match bank account holder"
                          className="w-full rounded-md border border-token bg-overlay px-2 py-1.5 text-[11px] text-text-1 placeholder:text-text-3 focus:border-red-500 focus:outline-none"
                        />
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => handleReject(u.id, u.name)}
                            className="flex-1 rounded-md bg-red-500/80 py-1.5 text-[11px] font-bold text-white hover:bg-red-500"
                          >
                            Confirm Reject
                          </button>
                          <button
                            onClick={() => { setRejectingId(null); setRejectReason(""); }}
                            className="rounded-md border border-token px-3 py-1.5 text-[11px] font-semibold text-text-2 hover:text-text-1"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Show rejection reason for already-rejected */}
                    {u.kycStatus === "rejected" && kyc.rejectionReason && (
                      <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-2">
                        <p className="text-[9px] uppercase tracking-wide text-text-3">Rejection reason</p>
                        <p className="text-[11px] text-red-400">{kyc.rejectionReason}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
