#!/usr/bin/env python3
"""Replace the KillRewardsTab function in AdminDashboardView.tsx with the new match-centric design."""

import re
from pathlib import Path

FILE = Path("/home/z/my-project/src/components/views/AdminDashboardView.tsx")
text = FILE.read_text()

# The new KillRewardsTab implementation
NEW_FUNC = '''function KillRewardsTab() {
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
  // Per-submission UI state: which submission is being overridden, and the override amount input
  const [overrideId, setOverrideId] = useState<string | null>(null);
  const [overrideAmount, setOverrideAmount] = useState("");
  const [overrideKills, setOverrideKills] = useState("");
  // Manual credit UI state: which (matchId, userId) is being manually credited
  const [manualCreditKey, setManualCreditKey] = useState<string | null>(null);
  const [manualKills, setManualKills] = useState("");
  const [manualPerKill, setManualPerKill] = useState("");

  // ---- Build a match-centric view: list of matches with per-user rows ----
  type UserRow = {
    userId: string;
    userName: string;
    userAvatar?: string;
    joinedAt: string;
    submission?: typeof killSubmissions[number];
  };
  type MatchGroup = {
    matchId: string;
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
        // Skip matches with no per-kill reward — those don't belong in Kill Rewards
        if (!match.perKill || match.perKill <= 0) return;

        const joinedUsers = match.joinedUsers || [];
        const subs = subsByMatch.get(match.id) || [];

        // Build rows: one per joined user (so admin sees EVERYONE who joined the match)
        const rows: UserRow[] = joinedUsers.map((ju) => {
          // Find this user's submission (any status) — prefer most recent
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

        // Also include submissions from users NOT in joinedUsers (e.g. they left the match)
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

        // Skip matches that have no joined users AND no submissions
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
          rows: rows.sort(
            (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime(),
          ),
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

    // Sort: ongoing first, then upcoming, then completed; within each, by startTime asc
    const order: Record<string, number> = { ongoing: 0, upcoming: 1, completed: 2 };
    return groups.sort((a, b) => {
      if (a.liveStatus !== b.liveStatus) return order[a.liveStatus] - order[b.liveStatus];
      return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
    });
  }, [killSubmissions, editableMatchCards]);

  // Apply filter (which matches to show)
  const filteredGroups = useMemo(() => {
    return matchGroups
      .filter((g) => {
        // Show matches that have at least one submission in the filter, OR (for "pending") have unsubmitted users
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
      matchesWithSubs: matchGroups.length,
    };
  }, [killSubmissions, matchGroups]);

  // ---- Action handlers ----
  const handleApprove = (sub: typeof killSubmissions[number]) => {
    const r = approveKillSubmission(sub.id);
    if (r.success) {
      pushToast({
        title: "Approved \\u2713",
        description: `${sub.userName} credited \\u20b9${sub.rewardAmount} to winning wallet (bal \\u20b9${r.newBalance})`,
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
        title: "Approved with override \\u2713",
        description: `${sub.userName} credited \\u20b9${amt} (bal \\u20b9${r.newBalance})`,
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
        title: `Bulk Approved \\u2713`,
        description: `${r.approvedCount} submissions for ${g.matchTitle} \\u2014 \\u20b9${r.totalCredited} credited`,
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
        title: "Manual Credit \\u2713",
        description: `${row.userName} credited \\u20b9${reward} (${kills} \\u00d7 \\u20b9${perKill}) \\u2014 bal \\u20b9${r.newBalance}`,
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
        <h3 className="text-sm font-bold text-text-1">Kill Reward Submissions</h3>
        <p className="text-[11px] text-text-3">
          Match-centric view \\u2014 review submissions, override amounts, or manually credit any joined player.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryStat icon={Crosshair} label="Matches" value={stats.matchesWithSubs.toString()} color="#7C3AED" />
        <SummaryStat icon={Hourglass} label="Pending" value={stats.pending.toString()} color="#F59E0B" />
        <SummaryStat icon={CheckCircle2} label="Approved" value={stats.approved.toString()} color="#10B981" />
        <SummaryStat icon={XCircle} label="Rejected" value={stats.rejected.toString()} color="#EF4444" />
      </div>

      {/* Liability callout */}
      {stats.pendingValue > 0 && (
        <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-3 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-text-3">Pending reward liability</p>
            <p className="font-mono text-lg font-bold text-yellow-400">\\u20b9{stats.pendingValue.toLocaleString("en-IN")}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wide text-text-3">Already paid out</p>
            <p className="font-mono text-sm font-bold text-green-400">\\u20b9{stats.approvedValue.toLocaleString("en-IN")}</p>
          </div>
        </div>
      )}

      {/* Filters + search */}
      <div className="flex flex-wrap items-center gap-2">
        {([
          { key: "pending", label: `Pending (${stats.pending})` },
          { key: "approved", label: `Approved (${stats.approved})` },
          { key: "rejected", label: `Rejected (${stats.rejected})` },
          { key: "all", label: `All Matches (${stats.matchesWithSubs})` },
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
              ? "When users submit kill counts + screenshots, they'll appear here grouped by match."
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
            {g.gameName} \\u00b7 {g.mode} \\u00b7 {g.map} \\u00b7 {dateStr} {timeStr}
          </p>
          <p className="mt-0.5 flex items-center gap-2 text-[10px] text-text-3">
            <span className="flex items-center gap-0.5 text-blue-400">
              <Crosshair className="h-2.5 w-2.5" /> \\u20b9{g.perKill}/kill
            </span>
            <span className="flex items-center gap-0.5 text-green-400">
              <CheckCircle2 className="h-2.5 w-2.5" /> \\u20b9{g.totalApprovedValue} paid
            </span>
            {g.totalPendingValue > 0 && (
              <span className="flex items-center gap-0.5 text-yellow-400">
                <Hourglass className="h-2.5 w-2.5" /> \\u20b9{g.totalPendingValue} pending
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
                        {wallet && <span className={cn("ml-1", wallet.isFrozen ? "text-red-400" : "text-text-3")}>\\u00b7 \\u20b9{wallet.winning} winning{wallet.isFrozen ? " FROZEN" : ""}</span>}
                      </p>
                    </div>
                  </div>
                  <div className="col-span-2">
                    {sub ? (
                      <span className="font-mono font-bold text-text-1">{sub.kills}</span>
                    ) : (
                      <span className="text-text-3">\\u2014</span>
                    )}
                  </div>
                  <div className="col-span-2">
                    {sub ? (
                      <span className="font-mono font-bold text-green-400">\\u20b9{sub.rewardAmount}</span>
                    ) : (
                      <span className="text-text-3">\\u2014</span>
                    )}
                  </div>
                  <div className="col-span-3 flex items-center justify-end gap-1">
                    {/* Pending submission: Approve / Override / Reject + View image */}
                    {sub?.status === "pending" && (
                      <>
                        <button
                          onClick={() => onApprove(sub)}
                          disabled={wallet?.isFrozen}
                          className="flex items-center gap-0.5 rounded bg-green-500/15 px-1.5 py-1 text-[9px] font-bold text-green-400 hover:bg-green-500/25 disabled:opacity-40"
                          title="Approve & credit (uses submission kills \\u00d7 per-kill rate)"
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
                        Reward (\\u20b9 total)
                        <input
                          type="number"
                          min="0"
                          value={overrideAmount}
                          onChange={(e) => setOverrideAmount(e.target.value)}
                          className="mt-0.5 block w-28 rounded-md border border-token bg-overlay px-2 py-1 text-[11px] text-text-1 focus:border-brand focus:outline-none"
                        />
                      </label>
                      <div className="flex-1 text-[10px] text-text-3">
                        Default: {sub.kills} kills \\u00d7 \\u20b9{sub.perKillRate} = \\u20b9{sub.rewardAmount}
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
                      <Calculator className="h-3 w-3" /> Manual Credit \\u2014 {row.userName}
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
                        Per-kill (\\u20b9)
                        <input
                          type="number"
                          min="0"
                          value={manualPerKill}
                          onChange={(e) => setManualPerKill(e.target.value)}
                          className="mt-0.5 block w-24 rounded-md border border-token bg-overlay px-2 py-1 text-[11px] text-text-1 focus:border-blue-500 focus:outline-none"
                        />
                      </label>
                      <div className="flex-1 text-[10px] text-text-3">
                        Total: \\u20b9{(parseInt(manualKills || "0") * (parseFloat(manualPerKill || "0") || 0)).toLocaleString("en-IN")}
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
'''

# Find the start and end of the old KillRewardsTab function
# Start: "function KillRewardsTab() {" — must be after "// KILL REWARDS TAB" comment
# End:   the matching closing "}" at column 0, followed by "\n\nfunction StatusBadge"
start_marker = "// KILL REWARDS TAB — Per-kill submission review & approval\n// ============================================================\nfunction KillRewardsTab() {"
end_marker = "\n}\n\nfunction StatusBadge("

start_idx = text.find(start_marker)
if start_idx == -1:
    raise SystemExit("Could not find start marker for KillRewardsTab")

end_idx = text.find(end_marker, start_idx)
if end_idx == -1:
    raise SystemExit("Could not find end marker for KillRewardsTab")

# end_idx points at the "\n}\n\nfunction StatusBadge(" — we want to keep the "}" that closes KillRewardsTab
# Replace [start_idx : end_idx + 2]  (i.e. include the closing "\n}")
new_text = text[:start_idx] + NEW_FUNC + text[end_idx + 2:]

FILE.write_text(new_text)
print(f"Replaced KillRewardsTab. New file length: {len(new_text)} chars, {new_text.count(chr(10))} lines")
