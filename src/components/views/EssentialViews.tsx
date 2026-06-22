"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Shield,
  FileText,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  CreditCard,
  Building2,
  User,
  Calendar,
  Send,
  Plus,
  MessageSquare,
  HelpCircle,
  Ban,
  RefreshCw,
  Trophy,
  Lock,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, relativeTime } from "@/lib/utils";
import type { KycDetails, SupportTicket, TicketCategory } from "@/lib/types";

// ============================================================
// RULES & FAIR PLAY VIEW
// ============================================================
export function RulesView() {
  const { navigate } = useAppStore();

  const sections = [
    {
      icon: Shield,
      title: "Anti-Cheat Policy",
      color: "#EF4444",
      rules: [
        "Use of any third-party software, hacks, mods, or scripts is strictly prohibited.",
        "Players caught cheating will be permanently banned and all winnings forfeited.",
        "Account sharing or boosting is not allowed — only the registered player can play.",
        "Emulators are not allowed for mobile-only tournaments unless explicitly permitted.",
        "Suspicious gameplay will be reviewed by our fair-play team within 24 hours.",
        "Report cheating via Support → category 'Cheating' with match ID and evidence.",
      ],
    },
    {
      icon: Trophy,
      title: "Match Rules",
      color: "#F59E0B",
      rules: [
        "Be online 10 minutes before the scheduled match start time.",
        "Room ID and Password will be shared 5 minutes before start in My Matches.",
        "If you disconnect mid-match, it counts as elimination — no remakes.",
        "Late joiners (after match starts) will be disqualified with no refund.",
        "Room capacity is first-come-first-serve until slots are full.",
        "Match results are declared within 30 minutes of completion.",
        "Disputes must be raised within 1 hour of result declaration.",
      ],
    },
    {
      icon: RefreshCw,
      title: "Refund Policy",
      color: "#10B981",
      rules: [
        "Entry fee is refunded if tournament is cancelled by the admin.",
        "Entry fee is refunded if you leave BEFORE the match starts.",
        "No refund if you're disqualified for cheating or rule violation.",
        "No refund for disconnections or internet issues during the match.",
        "Refunds are credited to the same wallet within 24 hours.",
        "Deposit refunds: Contact support within 7 days of transaction.",
      ],
    },
    {
      icon: Lock,
      title: "Account & Security",
      color: "#7C3AED",
      rules: [
        "Players must be 18+ years old to participate in real-money matches.",
        "One account per person — multiple accounts will be banned.",
        "KYC verification is mandatory for withdrawals from winning wallet.",
        "Keep your account credentials secure — we're not liable for unauthorized access.",
        "Daily withdrawal limit: ₹50,000 per user.",
        "Withdrawals > ₹5,000 require admin approval (processed within 6 hours).",
      ],
    },
    {
      icon: Ban,
      title: "Prohibited Actions",
      color: "#EF4444",
      rules: [
        "Collusion or match-fixing between players is strictly prohibited.",
        "Using VPN to bypass region restrictions is not allowed.",
        "Creating multiple accounts to abuse referral bonuses is bannable.",
        "Harassment or abusive language in tournament chat will result in mute/ban.",
        "Exploiting bugs or glitches for unfair advantage is prohibited.",
        "Selling or transferring accounts is not permitted.",
      ],
    },
    {
      icon: FileText,
      title: "Prize Distribution",
      color: "#F59E0B",
      rules: [
        "Prize pool = (entry fee × participants) × 0.9 (10% platform commission).",
        "Per-kill rewards are credited based on in-game kill count.",
        "Top rank bonuses: Rank 1 = ₹125, Rank 2 = ₹75, Rank 3 = ₹40.",
        "Prizes are credited to winning wallet within 30 minutes of result declaration.",
        "Winnings can be withdrawn to UPI after KYC verification.",
        "TDS (Tax Deducted at Source) applicable on winnings above ₹10,000 as per Indian tax laws.",
      ],
    },
  ];

  return (
    <div className="space-y-4 fade-in pb-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("profile")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-text-1">Rules & Fair Play</h1>
          <p className="text-[11px] text-text-3">Please read carefully before participating</p>
        </div>
      </div>

      <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3">
        <div className="flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-orange-400 mt-0.5" />
          <p className="text-xs text-orange-200/80">
            By joining any match or tournament, you agree to all rules listed below. Violations may result in account ban, prize forfeiture, and legal action.
          </p>
        </div>
      </div>

      {sections.map((section, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.05 }}
          className="overflow-hidden rounded-2xl border border-token bg-raised"
        >
          <div className="flex items-center gap-3 border-b border-token bg-overlay/50 p-3">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${section.color}22` }}
            >
              <section.icon className="h-4 w-4" style={{ color: section.color }} />
            </div>
            <h3 className="text-sm font-bold text-text-1">{section.title}</h3>
          </div>
          <div className="p-3 space-y-2">
            {section.rules.map((rule, ridx) => (
              <div key={ridx} className="flex items-start gap-2">
                <span
                  className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: section.color }}
                />
                <p className="text-xs leading-relaxed text-text-2">{rule}</p>
              </div>
            ))}
          </div>
        </motion.div>
      ))}
    </div>
  );
}

// ============================================================
// KYC VERIFICATION VIEW
// ============================================================
export function KycView() {
  const { navigate, pushToast } = useAppStore();
  const [kyc, setKyc] = useState<KycDetails>({
    status: "approved",
    panNumber: "ABCDE1234F",
    aadhaarNumber: "XXXX-XXXX-1234",
    fullName: "Arjun Sharma",
    dateOfBirth: "1995-08-15",
    bankAccountNumber: "12345678901",
    ifscCode: "HDFC0001234",
    bankName: "HDFC Bank",
    upiId: "arjun@okhdfcbank",
    submittedAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
    approvedAt: new Date(Date.now() - 89 * 24 * 3600 * 1000).toISOString(),
  });
  const [editing, setEditing] = useState(false);

  const handleSubmit = () => {
    if (!kyc.panNumber || !kyc.aadhaarNumber || !kyc.fullName || !kyc.upiId) {
      pushToast({ title: "All fields required", description: "Fill PAN, Aadhaar, Name, and UPI", variant: "destructive" });
      return;
    }
    setKyc({ ...kyc, status: "pending", submittedAt: new Date().toISOString(), approvedAt: undefined });
    setEditing(false);
    pushToast({ title: "KYC Submitted ✓", description: "Verification takes 24-48 hours. We'll notify you.", variant: "success" });
  };

  const statusMeta: Record<string, { color: string; bg: string; icon: React.ComponentType<{ className?: string }>; label: string }> = {
    approved: { color: "#10B981", bg: "rgba(16,185,129,0.15)", icon: CheckCircle2, label: "Verified" },
    pending: { color: "#F59E0B", bg: "rgba(245,158,11,0.15)", icon: Clock, label: "Under Review" },
    rejected: { color: "#EF4444", bg: "rgba(239,68,68,0.15)", icon: XCircle, label: "Rejected" },
    not_submitted: { color: "#64748B", bg: "rgba(100,116,139,0.15)", icon: AlertTriangle, label: "Not Submitted" },
  };

  const meta = statusMeta[kyc.status] || statusMeta.not_submitted;
  const StatusIcon = meta.icon;

  return (
    <div className="space-y-4 fade-in pb-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("profile")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-text-1">KYC Verification</h1>
          <p className="text-[11px] text-text-3">Required for withdrawals from winning wallet</p>
        </div>
      </div>

      {/* Status banner */}
      <div
        className="overflow-hidden rounded-2xl border-2 p-4"
        style={{ borderColor: `${meta.color}40`, backgroundColor: meta.bg }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${meta.color}22` }}
          >
            <StatusIcon className="h-6 w-6" style={{ color: meta.color }} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold" style={{ color: meta.color }}>{meta.label}</p>
            {kyc.submittedAt && (
              <p className="text-[11px] text-text-3">
                Submitted {relativeTime(kyc.submittedAt)}
                {kyc.approvedAt && ` · Approved ${relativeTime(kyc.approvedAt)}`}
              </p>
            )}
          </div>
          {kyc.status === "approved" && !editing && (
            <button
              onClick={() => setEditing(true)}
              className="rounded-lg border border-token bg-overlay px-3 py-1.5 text-xs font-semibold text-text-2"
            >
              Update
            </button>
          )}
        </div>
        {kyc.status === "rejected" && kyc.rejectionReason && (
          <p className="mt-2 text-xs text-red-400">Reason: {kyc.rejectionReason}</p>
        )}
      </div>

      {/* KYC form */}
      {(kyc.status !== "approved" || editing) && (
        <div className="space-y-4 rounded-2xl border border-token bg-raised p-4">
          <h3 className="text-sm font-bold text-text-1">{editing ? "Update KYC Details" : "Submit KYC Details"}</h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <KycField icon={User} label="Full Name (as per PAN)" value={kyc.fullName} onChange={(v) => setKyc({ ...kyc, fullName: v })} placeholder="Arjun Sharma" />
            <KycField icon={Calendar} label="Date of Birth" type="date" value={kyc.dateOfBirth} onChange={(v) => setKyc({ ...kyc, dateOfBirth: v })} placeholder="" />
            <KycField icon={FileText} label="PAN Number" value={kyc.panNumber} onChange={(v) => setKyc({ ...kyc, panNumber: v.toUpperCase() })} placeholder="ABCDE1234F" />
            <KycField icon={Shield} label="Aadhaar Number" value={kyc.aadhaarNumber} onChange={(v) => setKyc({ ...kyc, aadhaarNumber: v })} placeholder="XXXX-XXXX-1234" />
            <KycField icon={Building2} label="Bank Account Number" value={kyc.bankAccountNumber} onChange={(v) => setKyc({ ...kyc, bankAccountNumber: v })} placeholder="12345678901" />
            <KycField icon={Building2} label="IFSC Code" value={kyc.ifscCode} onChange={(v) => setKyc({ ...kyc, ifscCode: v.toUpperCase() })} placeholder="HDFC0001234" />
            <KycField icon={Building2} label="Bank Name" value={kyc.bankName} onChange={(v) => setKyc({ ...kyc, bankName: v })} placeholder="HDFC Bank" />
            <KycField icon={CreditCard} label="UPI ID" value={kyc.upiId} onChange={(v) => setKyc({ ...kyc, upiId: v })} placeholder="yourname@okbank" />
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-orange-500/30 bg-orange-500/5 p-2">
            <Lock className="h-3 w-3 shrink-0 text-orange-400 mt-0.5" />
            <p className="text-[11px] text-orange-200/80">
              Your data is encrypted and stored securely. We never share your KYC details with third parties. Used only for withdrawal verification as per RBI guidelines.
            </p>
          </div>

          <button
            onClick={handleSubmit}
            className="flex w-full items-center justify-center gap-2 rounded-xl gradient-brand py-3 text-sm font-bold text-white"
          >
            <Send className="h-4 w-4" />
            {editing ? "Update & Resubmit" : "Submit for Verification"}
          </button>
        </div>
      )}

      {/* Info */}
      <div className="rounded-2xl border border-token bg-raised p-4">
        <h3 className="text-xs font-bold uppercase tracking-wide text-text-2 mb-2">Why KYC?</h3>
        <div className="space-y-2 text-xs text-text-3">
          <p>• Mandatory for withdrawing winnings from your winning wallet</p>
          <p>• Required by RBI for real-money transactions in India</p>
          <p>• Prevents fraud and ensures prizes go to the right person</p>
          <p>• Verification takes 24-48 hours after submission</p>
          <p>• TDS (10%) is deducted on winnings above ₹10,000 as per Section 194BA</p>
        </div>
      </div>
    </div>
  );
}

function KycField({
  icon: Icon,
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  type?: string;
}) {
  return (
    <div>
      <label className="text-[11px] uppercase tracking-wide text-text-3 flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
      />
    </div>
  );
}

// ============================================================
// SUPPORT / HELP CENTER VIEW
// ============================================================
const FAQS = [
  { q: "How do I join a match?", a: "Go to Home → expand a game card → select a mode → tap JOIN. Entry fee is deducted from your wallet (bonus first, then main)." },
  { q: "When do I get room ID & password?", a: "Room credentials appear in My Matches 5 minutes before the match starts. You'll also get a notification." },
  { q: "How long do withdrawals take?", a: "Withdrawals ≤ ₹5,000 are auto-processed within 6 hours. Amounts > ₹5,000 require admin approval (up to 24 hours)." },
  { q: "What if I disconnect during a match?", a: "Unfortunately, disconnections count as elimination with no refund. Ensure stable internet before joining." },
  { q: "How are prizes calculated?", a: "Prize pool = entry fee × slots × 0.9 (10% commission). Per-kill rewards are ₹2 × your kills. Rank bonuses for top 3." },
  { q: "How do I report cheating?", a: "Go to Support → raise a ticket with category 'Cheating'. Include match ID, player name, and evidence (screenshot/video)." },
  { q: "Can I get a refund?", a: "Entry fee is refunded if the tournament is cancelled by admin or if you leave before the match starts. No refund for disconnections or rule violations." },
  { q: "Is my money safe?", a: "Yes. All wallet transactions are ACID-compliant. SpacePay webhooks use HMAC-SHA256 signature verification. Your funds are protected." },
];

const TICKET_CATEGORIES: { key: TicketCategory; label: string; icon: React.ComponentType<{ className?: string }>; color: string }[] = [
  { key: "payment", label: "Payment Issue", icon: CreditCard, color: "#10B981" },
  { key: "match", label: "Match Issue", icon: Trophy, color: "#F59E0B" },
  { key: "cheating", label: "Report Cheating", icon: Shield, color: "#EF4444" },
  { key: "withdrawal", label: "Withdrawal Issue", icon: RefreshCw, color: "#3B82F6" },
  { key: "account", label: "Account Issue", icon: User, color: "#7C3AED" },
  { key: "other", label: "Other", icon: HelpCircle, color: "#94A3B8" },
];

export function SupportView() {
  const { navigate, pushToast, user } = useAppStore();
  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState<TicketCategory>("payment");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [tickets, setTickets] = useState<SupportTicket[]>([
    {
      id: "tk-1",
      userId: "u1",
      userName: user?.name || "Arjun Sharma",
      category: "payment",
      subject: "Deposit not credited",
      description: "I deposited ₹100 via UPI but it's not showing in my wallet. UTR: 7823419",
      status: "resolved",
      priority: "high",
      createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
      resolvedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
      adminResponse: "Your deposit of ₹100 has been manually credited to your main wallet. Sorry for the inconvenience.",
    },
  ]);

  const handleSubmit = () => {
    if (!subject.trim() || !description.trim()) {
      pushToast({ title: "Fill all fields", variant: "destructive" });
      return;
    }
    const newTicket: SupportTicket = {
      id: `tk-${Date.now().toString(36)}`,
      userId: user?.id || "u1",
      userName: user?.name || "Arjun Sharma",
      category,
      subject: subject.trim(),
      description: description.trim(),
      status: "open",
      priority: category === "cheating" ? "urgent" : "medium",
      createdAt: new Date().toISOString(),
    };
    setTickets([newTicket, ...tickets]);
    setShowForm(false);
    setSubject("");
    setDescription("");
    pushToast({ title: "Ticket Raised ✓", description: "Our team will respond within 24 hours.", variant: "success" });
  };

  const ticketStatusMeta: Record<string, { color: string; label: string }> = {
    open: { color: "#F59E0B", label: "Open" },
    in_progress: { color: "#3B82F6", label: "In Progress" },
    resolved: { color: "#10B981", label: "Resolved" },
    closed: { color: "#64748B", label: "Closed" },
  };

  return (
    <div className="space-y-4 fade-in pb-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("profile")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-text-1">Support & Help</h1>
          <p className="text-[11px] text-text-3">{tickets.length} tickets · avg response 24h</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1.5 rounded-lg gradient-brand px-3 py-1.5 text-xs font-bold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          New Ticket
        </button>
      </div>

      {/* Contact options */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-token bg-raised p-3 text-center">
          <MessageSquare className="mx-auto h-5 w-5 text-brand" />
          <p className="mt-1.5 text-xs font-semibold text-text-1">Live Chat</p>
          <p className="text-[10px] text-text-3">support@tournamenthub.com</p>
        </div>
        <div className="rounded-xl border border-token bg-raised p-3 text-center">
          <HelpCircle className="mx-auto h-5 w-5 text-green-400" />
          <p className="mt-1.5 text-xs font-semibold text-text-1">Help Line</p>
          <p className="text-[10px] text-text-3">1800-123-4567 (10am-8pm)</p>
        </div>
      </div>

      {/* New ticket form */}
      {showForm && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="rounded-2xl border border-brand/40 bg-brand/5 p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-text-1">Raise a Ticket</h3>

          {/* Category selector */}
          <div>
            <label className="text-[11px] uppercase tracking-wide text-text-3">Category</label>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {TICKET_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  onClick={() => setCategory(cat.key)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-lg border py-2 text-[10px] font-semibold transition-colors",
                    category === cat.key ? "border-transparent" : "border-token bg-overlay text-text-2",
                  )}
                  style={category === cat.key ? { backgroundColor: `${cat.color}22`, color: cat.color, borderColor: `${cat.color}55` } : undefined}
                >
                  <cat.icon className="h-3.5 w-3.5" />
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wide text-text-3">Subject</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief description of the issue"
              className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wide text-text-3">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide details: match ID, transaction ID, player name, etc."
              rows={4}
              className="mt-1.5 w-full resize-none rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleSubmit}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg gradient-brand py-2.5 text-sm font-bold text-white"
            >
              <Send className="h-3.5 w-3.5" />
              Submit Ticket
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-token bg-overlay px-4 py-2.5 text-sm font-semibold text-text-2"
            >
              Cancel
            </button>
          </div>
        </motion.div>
      )}

      {/* My tickets */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-text-2">My Tickets</h3>
        {tickets.length === 0 ? (
          <div className="rounded-xl border border-token bg-raised py-8 text-center">
            <MessageSquare className="mx-auto h-8 w-8 text-text-3" />
            <p className="mt-2 text-xs text-text-3">No tickets raised yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {tickets.map((ticket) => {
              const catMeta = TICKET_CATEGORIES.find((c) => c.key === ticket.category);
              const statusMeta = ticketStatusMeta[ticket.status];
              return (
                <div key={ticket.id} className="rounded-xl border border-token bg-raised p-3">
                  <div className="flex items-center gap-2 mb-1.5">
                    {catMeta && (
                      <span
                        className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase"
                        style={{ backgroundColor: `${catMeta.color}22`, color: catMeta.color }}
                      >
                        <catMeta.icon className="h-2.5 w-2.5" />
                        {catMeta.label}
                      </span>
                    )}
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase"
                      style={{ backgroundColor: `${statusMeta.color}22`, color: statusMeta.color }}
                    >
                      {statusMeta.label}
                    </span>
                    <span className="ml-auto text-[10px] text-text-3">{relativeTime(ticket.createdAt)}</span>
                  </div>
                  <p className="text-sm font-semibold text-text-1">{ticket.subject}</p>
                  <p className="mt-0.5 text-xs text-text-3">{ticket.description}</p>
                  {ticket.adminResponse && (
                    <div className="mt-2 rounded-lg bg-overlay/60 p-2">
                      <p className="text-[10px] font-bold uppercase text-green-400">Admin Response</p>
                      <p className="mt-0.5 text-xs text-text-2">{ticket.adminResponse}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* FAQ */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-text-2">FAQ</h3>
        <div className="space-y-2">
          {FAQS.map((faq, idx) => (
            <details key={idx} className="group rounded-xl border border-token bg-raised p-3">
              <summary className="cursor-pointer text-sm font-semibold text-text-1 list-none flex items-center justify-between">
                {faq.q}
                <ChevronLeft className="h-4 w-4 text-text-3 transition-transform group-open:-rotate-90" />
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-text-2">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
