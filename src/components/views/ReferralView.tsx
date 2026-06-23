"use client";

import { useState } from "react";
import { Gift, Copy, Share2, Users, TrendingUp, ChevronLeft, CheckCircle2 } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { formatCurrency } from "@/lib/utils";

export function ReferralView() {
  const { user, navigate, pushToast } = useAppStore();
  const [copied, setCopied] = useState(false);

  if (!user) return null;
  const referralLink = `https://tournamenthub.pro/r/${user.referralCode}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(user.referralCode);
    setCopied(true);
    pushToast({ title: "Code copied!", variant: "success" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: "Join TournamentHub Pro",
        text: `Use my code ${user.referralCode} and get ₹50 bonus on your first deposit! 🎮`,
        url: referralLink,
      });
    } else {
      navigator.clipboard?.writeText(`${referralLink} — Use code ${user.referralCode} for ₹50 bonus!`);
      pushToast({ title: "Link copied to clipboard", variant: "success" });
    }
  };

  return (
    <div className="space-y-5 fade-in">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("profile")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h1 className="text-xl font-bold text-text-1">Refer & Earn</h1>
      </div>

      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-brand/30 gradient-brand p-6 text-center">
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
        <div className="relative">
          <Gift className="mx-auto h-10 w-10 text-white" />
          <h2 className="mt-3 text-2xl font-bold text-white">Earn ₹50 per referral</h2>
          <p className="mt-1 text-sm text-white/80">
            Get ₹50 in Main Wallet when your friend makes their first deposit. They get ₹50 bonus too!
          </p>
        </div>
      </div>

      {/* Code */}
      <div className="rounded-2xl border border-token bg-raised p-5">
        <p className="text-xs uppercase tracking-wide text-text-3">Your Referral Code</p>
        <div className="mt-2 flex items-center gap-3">
          <p className="flex-1 font-mono text-2xl font-bold text-brand">{user.referralCode}</p>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-xs font-semibold text-brand transition-colors hover:bg-brand/20"
          >
            {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <button
          onClick={handleShare}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-token bg-overlay py-2.5 text-sm font-semibold text-text-1 transition-colors hover:border-brand/40"
        >
          <Share2 className="h-4 w-4" />
          Share with friends
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <RefStat icon={Users} label="Friends Referred" value="3" color="#3B82F6" />
        <RefStat icon={CheckCircle2} label="Active" value="2" color="#10B981" />
        <RefStat icon={TrendingUp} label="Total Earned" value={formatCurrency(150)} color="#F59E0B" />
      </div>

      {/* How it works */}
      <div className="rounded-2xl border border-token bg-raised p-5">
        <h3 className="text-sm font-bold text-text-1">How it works</h3>
        <div className="mt-3 space-y-3">
          <Step n={1} text="Share your referral code with friends" />
          <Step n={2} text="They sign up using your code" />
          <Step n={3} text="When they make their first deposit, both of you get ₹50!" />
        </div>
      </div>

      {/* History */}
      <div>
        <h3 className="mb-2 text-sm font-bold text-text-1">Referral History</h3>
        <div className="space-y-2">
          {[
            { name: "Ravi Kumar", date: "3 days ago", status: "credited", amount: 50 },
            { name: "Anita Jain", date: "1 week ago", status: "credited", amount: 50 },
            { name: "Mohit Singh", date: "2 weeks ago", status: "pending", amount: 0 },
          ].map((r, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-token bg-raised p-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/15">
                <Users className="h-4 w-4 text-brand" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-text-1">{r.name}</p>
                <p className="text-[11px] text-text-3">{r.date}</p>
              </div>
              <div className="text-right">
                {r.status === "credited" ? (
                  <>
                    <p className="font-mono text-sm font-bold text-green-400">+ ₹{r.amount}</p>
                    <p className="text-[10px] uppercase tracking-wide text-text-3">Credited</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-orange-400">Pending</p>
                    <p className="text-[10px] uppercase tracking-wide text-text-3">Awaiting deposit</p>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function RefStat({ icon: Icon, label, value, color }: { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; label: string; value: string; color: string }) {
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

function Step({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
        {n}
      </div>
      <p className="text-sm text-text-2">{text}</p>
    </div>
  );
}
