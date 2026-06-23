"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  AlertTriangle,
  Crown,
  ScrollText,
  Settings as SettingsIcon,
  Users,
  IndianRupee,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Ban,
  Activity,
  Bot,
  UserX,
  DollarSign,
  Eye,
  Save,
  ChevronLeft,
  Plus,
  X,
  UserPlus,
  Mail,
  Lock,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { useAppStore } from "@/lib/store";
import {
  cn,
  formatCurrency,
  formatCurrencyCompact,
  relativeTime,
} from "@/lib/utils";
import type { FraudAlert } from "@/lib/types";

type SuperTab = "fraud" | "audit" | "settings" | "admins" | "reports";

export function SuperAdminView() {
  const [tab, setTab] = useState<SuperTab>("fraud");
  const { navigate } = useAppStore();

  const tabs: { key: SuperTab; label: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }> }[] = [
    { key: "fraud", label: "Fraud Alerts", icon: AlertTriangle },
    { key: "audit", label: "Audit Logs", icon: ScrollText },
    { key: "settings", label: "Settings", icon: SettingsIcon },
    { key: "admins", label: "Admins", icon: Users },
    { key: "reports", label: "Reports", icon: TrendingUp },
  ];

  return (
    <div className="space-y-5 fade-in">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("admin-dashboard")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-gold" />
            <h1 className="text-xl font-bold text-text-1">Super Admin</h1>
          </div>
          <p className="text-[11px] text-text-3">Platform-wide controls · Commission · Fraud · Audit</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
              tab === t.key
                ? "gradient-brand text-white"
                : "border border-token bg-overlay text-text-2 hover:border-brand/40",
            )}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "fraud" && <FraudTab />}
      {tab === "audit" && <AuditTab />}
      {tab === "settings" && <SettingsTab />}
      {tab === "admins" && <AdminsTab />}
      {tab === "reports" && <ReportsTab />}
    </div>
  );
}

// ============================================================
// FRAUD ALERTS TAB
// ============================================================
function FraudTab() {
  const { fraudAlerts, resolveFraudAlert, pushToast } = useAppStore();
  const [filter, setFilter] = useState<"all" | "open" | "investigating" | "resolved">("all");

  const filtered = filter === "all" ? fraudAlerts : fraudAlerts.filter((f) => f.status === filter);

  const stats = {
    total: fraudAlerts.length,
    open: fraudAlerts.filter((f) => f.status === "open").length,
    critical: fraudAlerts.filter((f) => f.severity === "critical" && f.status === "open").length,
    resolved: fraudAlerts.filter((f) => f.status === "resolved").length,
  };

  return (
    <div className="space-y-4">
      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-2">
        <MiniStat label="Total" value={stats.total} color="#94A3B8" />
        <MiniStat label="Open" value={stats.open} color="#F59E0B" />
        <MiniStat label="Critical" value={stats.critical} color="#EF4444" />
        <MiniStat label="Resolved" value={stats.resolved} color="#10B981" />
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {(["all", "open", "investigating", "resolved"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors",
              filter === f
                ? "border-brand bg-brand/15 text-brand"
                : "border-token bg-overlay text-text-2",
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Alert list */}
      <div className="space-y-3">
        {filtered.map((alert) => (
          <FraudAlertCard
            key={alert.id}
            alert={alert}
            onResolve={(status) => {
              resolveFraudAlert(alert.id, status);
              pushToast({
                title: `Alert ${status}`,
                description: "Logged to audit trail.",
                variant: status === "resolved" ? "success" : "info",
              });
            }}
          />
        ))}
      </div>
    </div>
  );
}

const FRAUD_TYPE_META: Record<string, { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; label: string; color: string }> = {
  multiple_accounts: { icon: Users, label: "Multiple Accounts", color: "#F59E0B" },
  unusual_deposit: { icon: IndianRupee, label: "Unusual Deposit", color: "#3B82F6" },
  withdrawal_pattern: { icon: DollarSign, label: "Withdrawal Pattern", color: "#EF4444" },
  match_fixing: { icon: Activity, label: "Match Fixing", color: "#7C3AED" },
  bot_activity: { icon: Bot, label: "Bot Activity", color: "#10B981" },
};

const SEVERITY_META: Record<string, { color: string; bg: string }> = {
  critical: { color: "#EF4444", bg: "rgba(239,68,68,0.15)" },
  high: { color: "#F97316", bg: "rgba(249,115,22,0.15)" },
  medium: { color: "#F59E0B", bg: "rgba(245,158,11,0.15)" },
  low: { color: "#3B82F6", bg: "rgba(59,130,246,0.15)" },
};

function FraudAlertCard({
  alert,
  onResolve,
}: {
  alert: FraudAlert;
  onResolve: (status: "resolved" | "dismissed") => void;
}) {
  const typeMeta = FRAUD_TYPE_META[alert.type] || FRAUD_TYPE_META.bot_activity;
  const sevMeta = SEVERITY_META[alert.severity] || SEVERITY_META.medium;
  const Icon = typeMeta.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="overflow-hidden rounded-xl border border-token bg-raised"
      style={{ borderLeftWidth: "3px", borderLeftColor: sevMeta.color }}
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: typeMeta.color + "22" }}
          >
            <Icon className="h-5 w-5" style={{ color: typeMeta.color }} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-text-1">{typeMeta.label}</p>
                <p className="text-[11px] text-text-3">
                  {alert.userName} · {relativeTime(alert.detectedAt)}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                  style={{ color: sevMeta.color, backgroundColor: sevMeta.bg }}
                >
                  {alert.severity}
                </span>
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                    alert.status === "open" && "bg-red-500/15 text-red-400",
                    alert.status === "investigating" && "bg-yellow-500/15 text-yellow-400",
                    alert.status === "resolved" && "bg-green-500/15 text-green-400",
                    alert.status === "dismissed" && "bg-slate-500/15 text-slate-400",
                  )}
                >
                  {alert.status}
                </span>
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-text-2">{alert.description}</p>
            {alert.amount && (
              <p className="mt-2 font-mono text-xs text-gold">
                Amount involved: {formatCurrency(alert.amount)}
              </p>
            )}
          </div>
        </div>

        {(alert.status === "open" || alert.status === "investigating") && (
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => onResolve("resolved")}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-green-500/15 py-1.5 text-xs font-bold text-green-400 transition-colors hover:bg-green-500/25"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Resolved
            </button>
            <button
              onClick={() => onResolve("dismissed")}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-slate-500/15 py-1.5 text-xs font-bold text-slate-400 transition-colors hover:bg-slate-500/25"
            >
              <XCircle className="h-3.5 w-3.5" />
              Dismiss
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ============================================================
// AUDIT LOG TAB
// ============================================================
function AuditTab() {
  const { auditLogs } = useAppStore();

  const actionColor: Record<string, string> = {
    CREATE_TOURNAMENT: "#10B981",
    CANCEL_TOURNAMENT: "#EF4444",
    BAN_USER: "#EF4444",
    UNBAN_USER: "#10B981",
    APPROVE_WITHDRAWAL: "#10B981",
    REJECT_WITHDRAWAL: "#EF4444",
    CREATE_BANNER: "#7C3AED",
    WALLET_CREDIT: "#10B981",
    WALLET_DEBIT: "#EF4444",
    UPDATE_SETTINGS: "#3B82F6",
    RESOLVE_FRAUD: "#F59E0B",
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-token bg-raised p-3">
        <div className="flex items-center gap-2">
          <ScrollText className="h-4 w-4 text-brand" />
          <h3 className="text-sm font-bold text-text-1">Audit Trail</h3>
          <span className="ml-auto text-[11px] text-text-3">{auditLogs.length} entries</span>
        </div>
        <p className="mt-1 text-[11px] text-text-3">
          Immutable record of all admin actions · retained for 1 year · IP-logged
        </p>
      </div>

      <div className="relative space-y-3 pl-4">
        {/* Vertical timeline line */}
        <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border-token" />

        {auditLogs.map((log) => (
          <motion.div
            key={log.id}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            className="relative"
          >
            {/* Timeline dot */}
            <div
              className="absolute -left-4 top-3 h-3 w-3 rounded-full border-2 border-base"
              style={{ backgroundColor: actionColor[log.action] || "#94A3B8" }}
            />
            <div className="rounded-xl border border-token bg-raised p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                      style={{
                        color: actionColor[log.action] || "#94A3B8",
                        backgroundColor: (actionColor[log.action] || "#94A3B8") + "22",
                      }}
                    >
                      {log.action.replace(/_/g, " ")}
                    </span>
                    <span className="text-[11px] text-text-3">{log.entity}</span>
                  </div>
                  <p className="mt-1.5 text-xs text-text-2">{log.summary}</p>
                  <div className="mt-2 flex items-center gap-3 text-[10px] text-text-3">
                    <span>by {log.adminName}</span>
                    <span>·</span>
                    <span>IP {log.ip}</span>
                    <span>·</span>
                    <span>{relativeTime(log.createdAt)}</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// SETTINGS TAB
// ============================================================
function SettingsTab() {
  const { platformSettings, updatePlatformSettings, pushToast } = useAppStore();
  const [draft, setDraft] = useState(platformSettings);

  const handleSave = () => {
    updatePlatformSettings(draft);
    pushToast({
      title: "Settings updated ✓",
      description: "Changes applied platform-wide. Audit log entry created.",
      variant: "success",
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-token bg-raised p-3">
        <div className="flex items-center gap-2">
          <SettingsIcon className="h-4 w-4 text-brand" />
          <h3 className="text-sm font-bold text-text-1">Platform Settings</h3>
        </div>
        <p className="mt-1 text-[11px] text-text-3">
          Controls commission rates, deposit/withdrawal limits, and referral bonuses.
        </p>
      </div>

      {/* Commission */}
      <div className="rounded-2xl border border-token bg-raised p-4">
        <h4 className="text-xs font-bold uppercase tracking-wide text-text-2">Commission</h4>
        <div className="mt-3">
          <label className="text-[11px] text-text-3">
            Default Commission Rate: <span className="font-mono font-bold text-gold">{(draft.defaultCommissionRate * 100).toFixed(1)}%</span>
          </label>
          <input
            type="range"
            min="0"
            max="30"
            step="0.5"
            value={draft.defaultCommissionRate * 100}
            onChange={(e) => setDraft({ ...draft, defaultCommissionRate: parseFloat(e.target.value) / 100 })}
            className="mt-2 w-full accent-brand"
          />
          <div className="mt-1 flex justify-between text-[10px] text-text-3">
            <span>0%</span>
            <span>15%</span>
            <span>30%</span>
          </div>
        </div>
      </div>

      {/* Deposit limits */}
      <div className="rounded-2xl border border-token bg-raised p-4">
        <h4 className="text-xs font-bold uppercase tracking-wide text-text-2">Deposit Limits</h4>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField
            label="Min Deposit (₹)"
            value={draft.minDeposit}
            onChange={(v) => setDraft({ ...draft, minDeposit: v })}
          />
          <NumberField
            label="Max Deposit (₹)"
            value={draft.maxDeposit}
            onChange={(v) => setDraft({ ...draft, maxDeposit: v })}
          />
        </div>
      </div>

      {/* Withdrawal limits */}
      <div className="rounded-2xl border border-token bg-raised p-4">
        <h4 className="text-xs font-bold uppercase tracking-wide text-text-2">Withdrawal Limits</h4>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField
            label="Min Withdrawal (₹)"
            value={draft.minWithdrawal}
            onChange={(v) => setDraft({ ...draft, minWithdrawal: v })}
          />
          <NumberField
            label="Daily Max (₹)"
            value={draft.maxWithdrawalDaily}
            onChange={(v) => setDraft({ ...draft, maxWithdrawalDaily: v })}
          />
          <NumberField
            label="Auto-Approve Limit (₹)"
            value={draft.autoApproveWithdrawalLimit}
            onChange={(v) => setDraft({ ...draft, autoApproveWithdrawalLimit: v })}
          />
          <NumberField
            label="Referral Bonus (₹)"
            value={draft.referralBonusAmount}
            onChange={(v) => setDraft({ ...draft, referralBonusAmount: v })}
          />
        </div>
      </div>

      {/* Payout mode */}
      <div className="rounded-2xl border border-token bg-raised p-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wide text-text-2">Payout Mode</h4>
            <p className="mt-1 text-[11px] text-text-3">
              When enabled, withdrawals auto-process without calling SpacePay API (dev mode).
            </p>
          </div>
          <button
            onClick={() => setDraft({ ...draft, payoutMock: !draft.payoutMock })}
            className={cn(
              "relative h-6 w-11 rounded-full transition-colors",
              draft.payoutMock ? "bg-brand" : "bg-overlay",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform",
                draft.payoutMock ? "translate-x-5" : "translate-x-0.5",
              )}
            />
          </button>
        </div>
      </div>

      <button
        onClick={handleSave}
        className="flex w-full items-center justify-center gap-2 rounded-xl gradient-brand py-3 text-sm font-bold text-white transition-transform active:scale-95"
      >
        <Save className="h-4 w-4" />
        Save Platform Settings
      </button>
    </div>
  );
}

// ============================================================
// ADMINS TAB
// ============================================================
const PERMISSION_OPTIONS = [
  { key: "users", label: "Users", desc: "View, ban, unban users" },
  { key: "tournaments", label: "Tournaments", desc: "Create, edit, cancel tournaments" },
  { key: "banners", label: "Banners", desc: "Publish and manage banners" },
  { key: "withdrawals", label: "Withdrawals", desc: "Approve / reject withdrawals" },
  { key: "transactions", label: "Transactions", desc: "View all wallet transactions" },
  { key: "wallets", label: "Wallets", desc: "Credit / debit user wallets" },
];

function AdminsTab() {
  const { adminsList, toggleAdminStatus, createAdmin, pushToast } = useAppStore();
  const [showCreateForm, setShowCreateForm] = useState(false);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-token bg-raised p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-brand" />
            <h3 className="text-sm font-bold text-text-1">Admin Users</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-text-3">{adminsList.filter((a) => a.isActive).length} active</span>
            <button
              onClick={() => setShowCreateForm(true)}
              className="flex items-center gap-1 rounded-lg gradient-brand px-2.5 py-1 text-[11px] font-bold text-white"
            >
              <Plus className="h-3 w-3" />
              Add Admin
            </button>
          </div>
        </div>
        <p className="mt-1 text-[11px] text-text-3">
          Manage admin accounts · role-based permissions · last login tracked
        </p>
      </div>

      <div className="space-y-2">
        {adminsList.map((admin) => (
          <div key={admin.id} className="rounded-xl border border-token bg-raised p-3">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-lg text-sm font-bold",
                  admin.role === "superadmin"
                    ? "gradient-gold text-white"
                    : "gradient-brand text-white",
                )}
              >
                {admin.role === "superadmin" ? <Crown className="h-5 w-5" /> : admin.name.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-bold text-text-1">{admin.name}</p>
                  {admin.role === "superadmin" && (
                    <span className="rounded-md bg-gold/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-gold">
                      Super Admin
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-text-3">{admin.email}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  {admin.permissions.map((p) => (
                    <span key={p} className="rounded bg-overlay px-1.5 py-0.5 text-[9px] font-medium uppercase text-text-2">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wide text-text-3">Last login</p>
                <p className="text-[11px] text-text-2">{relativeTime(admin.lastLoginAt)}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-token pt-2">
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase",
                  admin.isActive ? "bg-green-500/15 text-green-400" : "bg-slate-500/15 text-slate-400",
                )}
              >
                {admin.isActive ? "Active" : "Deactivated"}
              </span>
              {admin.role !== "superadmin" && (
                <button
                  onClick={() => {
                    toggleAdminStatus(admin.id);
                    pushToast({
                      title: admin.isActive ? "Admin deactivated" : "Admin activated",
                      variant: admin.isActive ? "destructive" : "success",
                    });
                  }}
                  className="flex items-center gap-1 rounded-md bg-red-500/15 px-2 py-1 text-[10px] font-bold text-red-400"
                >
                  <Ban className="h-3 w-3" />
                  {admin.isActive ? "Deactivate" : "Activate"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Create Admin modal */}
      <CreateAdminModal
        open={showCreateForm}
        onClose={() => setShowCreateForm(false)}
        onCreate={(data) => {
          const result = createAdmin(data);
          if (result.success) {
            pushToast({
              title: "Admin created ✓",
              description: `${data.name} (${data.role}) added. Audit log entry created.`,
              variant: "success",
            });
            setShowCreateForm(false);
          } else {
            pushToast({
              title: "Could not create admin",
              description: result.error,
              variant: "destructive",
            });
          }
        }}
      />
    </div>
  );
}

function CreateAdminModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (data: { name: string; email: string; role: "admin" | "superadmin"; permissions: string[] }) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "superadmin">("admin");
  const [permissions, setPermissions] = useState<string[]>(["users"]);

  const togglePermission = (key: string) => {
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key],
    );
  };

  const handleReset = () => {
    setName("");
    setEmail("");
    setRole("admin");
    setPermissions(["users"]);
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  const isValid = name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && (role === "superadmin" || permissions.length > 0);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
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
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl gradient-brand">
                    <UserPlus className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-text-1">Create Admin Account</h3>
                    <p className="text-[11px] text-text-3">New admin will receive a setup email</p>
                  </div>
                </div>
                <button onClick={handleClose} className="rounded-lg p-1 text-text-3 hover:text-text-1">
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Name */}
              <div className="mb-3">
                <label className="text-[11px] uppercase tracking-wide text-text-3">Full Name</label>
                <div className="relative mt-1.5">
                  <UserPlus className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-3" />
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Priya Operations"
                    className="w-full rounded-xl border border-token bg-overlay py-2.5 pl-10 pr-4 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
                  />
                </div>
              </div>

              {/* Email */}
              <div className="mb-3">
                <label className="text-[11px] uppercase tracking-wide text-text-3">Email Address</label>
                <div className="relative mt-1.5">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-3" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@tournamenthub.com"
                    className="w-full rounded-xl border border-token bg-overlay py-2.5 pl-10 pr-4 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
                  />
                </div>
                {email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && (
                  <p className="mt-1 text-[11px] text-red-400">Invalid email format</p>
                )}
              </div>

              {/* Role selector */}
              <div className="mb-3">
                <label className="text-[11px] uppercase tracking-wide text-text-3">Role</label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setRole("admin")}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors",
                      role === "admin"
                        ? "border-brand bg-brand/10"
                        : "border-token bg-overlay hover:border-brand/40",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-brand" />
                      <span className="text-sm font-bold text-text-1">Admin</span>
                    </div>
                    <p className="mt-1 text-[10px] text-text-3">Scoped permissions</p>
                  </button>
                  <button
                    onClick={() => setRole("superadmin")}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors",
                      role === "superadmin"
                        ? "border-gold bg-gold/10"
                        : "border-token bg-overlay hover:border-gold/40",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <Crown className="h-4 w-4 text-gold" />
                      <span className="text-sm font-bold text-text-1">Super Admin</span>
                    </div>
                    <p className="mt-1 text-[10px] text-text-3">Full platform access</p>
                  </button>
                </div>
              </div>

              {/* Permissions */}
              {role === "admin" && (
                <div className="mb-4">
                  <label className="text-[11px] uppercase tracking-wide text-text-3">
                    Permissions <span className="text-text-3">({permissions.length} selected)</span>
                  </label>
                  <div className="mt-1.5 space-y-1.5">
                    {PERMISSION_OPTIONS.map((perm) => {
                      const selected = permissions.includes(perm.key);
                      return (
                        <button
                          key={perm.key}
                          onClick={() => togglePermission(perm.key)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors",
                            selected
                              ? "border-brand/50 bg-brand/5"
                              : "border-token bg-overlay hover:border-brand/30",
                          )}
                        >
                          <div
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                              selected
                                ? "border-brand bg-brand text-white"
                                : "border-text-3",
                            )}
                          >
                            {selected && <CheckCircle2 className="h-3.5 w-3.5" />}
                          </div>
                          <div className="flex-1">
                            <p className="text-xs font-semibold text-text-1">{perm.label}</p>
                            <p className="text-[10px] text-text-3">{perm.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Super admin notice */}
              {role === "superadmin" && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-gold/30 bg-gold/10 p-3">
                  <Crown className="h-4 w-4 shrink-0 text-gold mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-gold">Super Admin Access</p>
                    <p className="mt-0.5 text-[11px] text-gold/80">
                      This account will have unrestricted access to all platform features including commission settings, fraud alerts, audit logs, and admin management.
                    </p>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="mt-5 flex gap-2">
                <button
                  onClick={() => {
                    if (!isValid) return;
                    onCreate({ name, email, role, permissions: role === "superadmin" ? ["*"] : permissions });
                    handleReset();
                  }}
                  disabled={!isValid}
                  className="flex-1 rounded-xl gradient-brand py-3 text-sm font-bold text-white transition-transform active:scale-95 disabled:opacity-50"
                >
                  <Lock className="inline h-4 w-4 mr-1.5" />
                  Create Admin Account
                </button>
                <button
                  onClick={handleClose}
                  className="rounded-xl border border-token bg-overlay px-4 py-3 text-sm font-semibold text-text-2"
                >
                  Cancel
                </button>
              </div>
              <p className="mt-3 text-center text-[10px] text-text-3">
                A temporary password will be emailed · First login requires MFA setup
              </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ============================================================
// REPORTS TAB
// ============================================================
function ReportsTab() {
  const { revenueByGame } = useAppStore();
  const totalRevenue = revenueByGame.reduce((s, g) => s + g.revenue, 0);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-token bg-raised p-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-brand" />
          <h3 className="text-sm font-bold text-text-1">Revenue Reports</h3>
        </div>
        <p className="mt-1 text-[11px] text-text-3">
          Revenue distribution by game · {formatCurrency(totalRevenue)} total · last 30 days
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Pie chart */}
        <div className="rounded-2xl border border-token bg-raised p-4">
          <h4 className="text-xs font-bold uppercase tracking-wide text-text-2">Revenue Share by Game</h4>
          <div className="mt-2 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={revenueByGame}
                  dataKey="revenue"
                  nameKey="game"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  innerRadius={40}
                  paddingAngle={2}
                >
                  {revenueByGame.map((g, i) => (
                    <Cell key={i} fill={g.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1A1A35",
                    border: "1px solid #2E2E58",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(value: number) => formatCurrency(value)}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bar chart */}
        <div className="rounded-2xl border border-token bg-raised p-4">
          <h4 className="text-xs font-bold uppercase tracking-wide text-text-2">Top Games by Revenue</h4>
          <div className="mt-2 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueByGame.slice(0, 6)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#2E2E58" />
                <XAxis
                  type="number"
                  tick={{ fill: "#64748B", fontSize: 10 }}
                  stroke="#2E2E58"
                  tickFormatter={(v) => `₹${(v / 100000).toFixed(1)}L`}
                />
                <YAxis
                  type="category"
                  dataKey="game"
                  tick={{ fill: "#94A3B8", fontSize: 10 }}
                  stroke="#2E2E58"
                  width={90}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1A1A35",
                    border: "1px solid #2E2E58",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(value: number) => formatCurrency(value)}
                />
                <Bar dataKey="revenue" radius={[0, 4, 4, 0]}>
                  {revenueByGame.slice(0, 6).map((g, i) => (
                    <Cell key={i} fill={g.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Per-game breakdown */}
      <div className="overflow-hidden rounded-2xl border border-token bg-raised">
        <div className="border-b border-token bg-overlay/50 px-4 py-2">
          <h4 className="text-sm font-bold text-text-1">Game-by-Game Breakdown</h4>
        </div>
        <div className="divide-y divide-[#2E2E58]">
          {revenueByGame.map((g, i) => (
            <div key={g.slug} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-5 text-center font-mono text-xs text-text-3">#{i + 1}</span>
              <div className="h-3 w-3 rounded-full" style={{ backgroundColor: g.color }} />
              <div className="flex-1">
                <p className="text-sm font-semibold text-text-1">{g.game}</p>
                <p className="text-[10px] text-text-3">{g.tournaments} tournaments</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-bold text-text-1">
                  {formatCurrencyCompact(g.revenue)}
                </p>
                <p className="text-[10px] text-text-3">{g.share}% share</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Shared
// ============================================================
function MiniStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-xl border border-token bg-raised p-3 text-center">
      <p className="font-mono text-xl font-bold text-text-1" style={{ color }}>
        {value}
      </p>
      <p className="text-[10px] uppercase tracking-wide text-text-3">{label}</p>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label className="text-[11px] text-text-3">{label}</label>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value) || 0)}
        className="mt-1 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 focus:border-brand focus:outline-none"
      />
    </div>
  );
}
