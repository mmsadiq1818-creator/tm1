#!/usr/bin/env python3
"""Replace the WithdrawalsTab function in AdminDashboardView.tsx with the new smoother UX."""

from pathlib import Path

FILE = Path("/home/z/my-project/src/components/views/AdminDashboardView.tsx")
text = FILE.read_text()

# Find the start marker (comment + function declaration)
start_marker = "// ============================================================\n// WITHDRAWALS TAB\n// ============================================================\nfunction WithdrawalsTab() {"
end_marker = "\n}\n\n// ============================================================\nfunction KillRewardsTab()"

start_idx = text.find(start_marker)
if start_idx == -1:
    raise SystemExit("Could not find start marker for WithdrawalsTab")

end_idx = text.find(end_marker, start_idx)
if end_idx == -1:
    raise SystemExit("Could not find end marker for WithdrawalsTab")

NEW_FUNC = '''// ============================================================
// WITHDRAWALS TAB
// ============================================================
function WithdrawalsTab() {
  const {
    adminWithdrawals,
    approveWithdrawal,
    rejectWithdrawal,
    markWithdrawalProcessing,
    bulkApproveWithdrawals,
    pushToast,
    adminUsers,
  } = useAppStore();
  const [filter, setFilter] = useState<"pending" | "processing" | "completed" | "rejected" | "all">("pending");
  const [search, setSearch] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approveNote, setApproveNote] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Stats
  const stats = useMemo(() => {
    const pending = adminWithdrawals.filter((w) => w.status === "pending");
    const processing = adminWithdrawals.filter((w) => w.status === "processing");
    const completed = adminWithdrawals.filter((w) => w.status === "completed");
    const rejected = adminWithdrawals.filter((w) => w.status === "rejected");
    return {
      pending: pending.length,
      processing: processing.length,
      completed: completed.length,
      rejected: rejected.length,
      pendingAmount: pending.reduce((s, w) => s + w.amount, 0),
      processingAmount: processing.reduce((s, w) => s + w.amount, 0),
      completedAmount: completed.reduce((s, w) => s + w.amount, 0),
      rejectedAmount: rejected.reduce((s, w) => s + w.amount, 0),
    };
  }, [adminWithdrawals]);

  const filtered = useMemo(() => {
    return adminWithdrawals
      .filter((w) => (filter === "all" ? true : w.status === filter))
      .filter((w) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        const userName = getUserName(w.userId).toLowerCase();
        return (
          userName.includes(q) ||
          w.upiId.toLowerCase().includes(q) ||
          w.accountName.toLowerCase().includes(q) ||
          w.walletType.toLowerCase().includes(q) ||
          String(w.amount).includes(q)
        );
      })
      .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  }, [adminWithdrawals, filter, search, adminUsers]);

  function getUserName(userId: string) {
    const u = adminUsers.find((x) => x.id === userId);
    return u?.name || "Unknown User";
  }

  function getUserWallet(userId: string) {
    const u = adminUsers.find((x) => x.id === userId);
    if (!u) return null;
    return { winning: u.winningBalance, main: u.mainBalance, isFrozen: u.isFrozen, kyc: u.kycStatus };
  }

  function getLinkedTransaction(transactionId?: string) {
    if (!transactionId) return null;
    return useAppStore.getState().transactions.find((t) => t.id === transactionId) || null;
  }

  const handleApprove = (id: string, amount: number, userName: string) => {
    approveWithdrawal(id, approveNote.trim() || undefined);
    pushToast({
      title: "Withdrawal Approved & Released \\u2713",
      description: `\\u20b9${amount.toLocaleString("en-IN")} for ${userName} \\u2014 funds released to UPI, will arrive within 6 hours`,
      variant: "success",
    });
    setApprovingId(null);
    setApproveNote("");
  };

  const handleMarkProcessing = (id: string, amount: number, userName: string) => {
    markWithdrawalProcessing(id);
    pushToast({
      title: "Marked as Processing",
      description: `\\u20b9${amount.toLocaleString("en-IN")} for ${userName} moved to processing queue`,
      variant: "info",
    });
  };

  const handleReject = (id: string, amount: number, userName: string) => {
    rejectWithdrawal(id, rejectNote.trim() || undefined);
    pushToast({
      title: "Withdrawal Rejected \\u2014 Refunded",
      description: `\\u20b9${amount.toLocaleString("en-IN")} for ${userName} refunded to ${userName}'s wallet${rejectNote ? ` \\u2014 ${rejectNote}` : ""}`,
      variant: "warning",
    });
    setRejectingId(null);
    setRejectNote("");
  };

  const handleBulkApprove = () => {
    const r = bulkApproveWithdrawals();
    if (r.success) {
      pushToast({
        title: `Bulk Approved \\u2713`,
        description: `${r.approvedCount} withdrawals approved \\u2014 \\u20b9${r.totalAmount?.toLocaleString("en-IN")} released total`,
        variant: "success",
      });
    } else {
      pushToast({ title: "Nothing to bulk approve", description: "No pending withdrawals", variant: "info" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-text-1">Withdrawal Requests</h3>
          <p className="text-[11px] text-text-3">
            Review user withdrawals \\u2014 <span className="text-green-400">Approve</span> to release funds to UPI,
            <span className="text-red-400"> Reject</span> to refund held money back to user wallet.
          </p>
        </div>
        {stats.pending > 0 && (
          <button
            onClick={handleBulkApprove}
            className="flex items-center gap-1.5 rounded-lg gradient-brand px-3 py-1.5 text-xs font-bold text-white"
          >
            <Zap className="h-3.5 w-3.5" />
            Approve All ({stats.pending})
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryStat icon={Hourglass} label="Pending" value={stats.pending.toString()} color="#F59E0B" />
        <SummaryStat icon={Activity} label="Processing" value={stats.processing.toString()} color="#3B82F6" />
        <SummaryStat icon={CheckCircle2} label="Completed" value={stats.completed.toString()} color="#10B981" />
        <SummaryStat icon={XCircle} label="Rejected" value={stats.rejected.toString()} color="#EF4444" />
      </div>

      {/* Pending liability callout */}
      {(stats.pendingAmount > 0 || stats.processingAmount > 0) && (
        <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-3 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-text-3">Held liability (pending + processing)</p>
            <p className="font-mono text-lg font-bold text-yellow-400">
              \\u20b9{(stats.pendingAmount + stats.processingAmount).toLocaleString("en-IN")}
            </p>
          </div>
          <div className="text-right text-[10px] text-text-3 space-y-0.5">
            <p><span className="font-bold text-yellow-400">{stats.pending}</span> pending \\u00b7 <span className="font-mono">\\u20b9{stats.pendingAmount.toLocaleString("en-IN")}</span></p>
            <p><span className="font-bold text-blue-400">{stats.processing}</span> processing \\u00b7 <span className="font-mono">\\u20b9{stats.processingAmount.toLocaleString("en-IN")}</span></p>
          </div>
        </div>
      )}

      {/* Completed + rejected totals */}
      {(stats.completedAmount > 0 || stats.rejectedAmount > 0) && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-green-500/20 bg-green-500/5 p-2.5 text-center">
            <p className="text-[9px] uppercase tracking-wide text-text-3">Total Released</p>
            <p className="font-mono text-sm font-bold text-green-400">\\u20b9{stats.completedAmount.toLocaleString("en-IN")}</p>
            <p className="text-[9px] text-text-3">{stats.completed} approved</p>
          </div>
          <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-2.5 text-center">
            <p className="text-[9px] uppercase tracking-wide text-text-3">Total Refunded</p>
            <p className="font-mono text-sm font-bold text-red-400">\\u20b9{stats.rejectedAmount.toLocaleString("en-IN")}</p>
            <p className="text-[9px] text-text-3">{stats.rejected} rejected</p>
          </div>
        </div>
      )}

      {/* Filter pills + search */}
      <div className="flex flex-wrap items-center gap-2">
        {([
          { key: "pending", label: `Pending (${stats.pending})` },
          { key: "processing", label: `Processing (${stats.processing})` },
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
        <div className="relative ml-auto w-full sm:w-56">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user, UPI, amount..."
            className="w-full rounded-md border border-token bg-overlay py-1 pl-7 pr-2 text-[11px] text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      {/* Withdrawal list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-token bg-overlay/30 p-8 text-center">
          <Wallet className="mx-auto h-8 w-8 text-text-3" />
          <p className="mt-2 text-sm font-semibold text-text-2">No {filter !== "all" ? filter : ""} withdrawals</p>
          <p className="text-[11px] text-text-3">
            {filter === "pending"
              ? "When users request withdrawals, they'll appear here for review"
              : "Try a different filter or clear search"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((w) => {
            const wallet = getUserWallet(w.userId);
            const isRejecting = rejectingId === w.id;
            const isApproving = approvingId === w.id;
            const isExpanded = expandedId === w.id;
            const linkedTx = getLinkedTransaction(w.transactionId);
            return (
              <div
                key={w.id}
                className={cn(
                  "rounded-xl border bg-raised overflow-hidden",
                  w.status === "pending" ? "border-yellow-500/30" :
                  w.status === "processing" ? "border-blue-500/30" :
                  w.status === "completed" ? "border-green-500/20" :
                  w.status === "rejected" ? "border-red-500/20" : "border-token",
                )}
              >
                {/* Top row */}
                <div className="flex items-center gap-3 p-3">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                      w.status === "pending" ? "bg-yellow-500/15" :
                      w.status === "processing" ? "bg-blue-500/15" :
                      w.status === "completed" ? "bg-green-500/15" :
                      w.status === "rejected" ? "bg-red-500/15" : "bg-overlay",
                    )}
                  >
                    {w.status === "pending" ? <Hourglass className="h-4 w-4 text-yellow-400" /> :
                     w.status === "processing" ? <Activity className="h-4 w-4 text-blue-400" /> :
                     w.status === "completed" ? <CheckCircle2 className="h-4 w-4 text-green-400" /> :
                     w.status === "rejected" ? <XCircle className="h-4 w-4 text-red-400" /> :
                     <ArrowUpRight className="h-4 w-4 text-orange-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-text-1">{formatCurrency(w.amount)}</p>
                      <span className="rounded-md bg-overlay px-1.5 py-0.5 text-[10px] font-semibold uppercase text-text-2">
                        {w.walletType}
                      </span>
                      <span className="text-[11px] text-text-3">\\u00b7</span>
                      <span className="text-[11px] text-text-2">{getUserName(w.userId)}</span>
                    </div>
                    <p className="text-[11px] text-text-3 truncate">{w.accountName} \\u00b7 {w.upiId}</p>
                    <p className="mt-0.5 text-[10px] text-text-3">
                      Requested {relativeTime(w.requestedAt)}
                      {w.reviewedAt && ` \\u00b7 reviewed ${relativeTime(w.reviewedAt)}`}
                    </p>
                  </div>
                  <WithdrawalStatusBadge status={w.status} />
                </div>

                {/* User wallet balance row (for pending/processing) */}
                {(w.status === "pending" || w.status === "processing") && wallet && (
                  <div className="flex items-center gap-3 border-t border-token bg-overlay/30 px-3 py-1.5 text-[10px] flex-wrap">
                    <span className="text-text-3">User wallet:</span>
                    <span className="font-mono text-text-2">Winning \\u20b9{wallet.winning.toLocaleString("en-IN")}</span>
                    <span className="text-text-3">\\u00b7</span>
                    <span className="font-mono text-text-2">Main \\u20b9{wallet.main.toLocaleString("en-IN")}</span>
                    <span className="text-text-3">\\u00b7</span>
                    <span className={cn(
                      "rounded px-1 py-0.5 text-[9px] font-bold uppercase",
                      wallet.kyc === "approved" ? "bg-green-500/15 text-green-400" :
                      wallet.kyc === "pending" ? "bg-yellow-500/15 text-yellow-400" :
                      "bg-red-500/15 text-red-400",
                    )}>
                      KYC: {wallet.kyc}
                    </span>
                    {wallet.isFrozen && (
                      <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-red-400">\\u26a0 Frozen</span>
                    )}
                  </div>
                )}

                {/* Held-amount explanation (for pending) */}
                {w.status === "pending" && (
                  <div className="border-t border-token bg-yellow-500/5 px-3 py-1.5 text-[10px] text-yellow-300/80">
                    <Shield className="inline h-2.5 w-2.5 mr-1" />
                    \\u20b9{w.amount.toLocaleString("en-IN")} was already DEDUCTED from user\\u2019s {w.walletType} wallet at request time. Approving will mark the payout as completed; rejecting will REFUND the held amount back.
                  </div>
                )}

                {/* Completed notice */}
                {w.status === "completed" && (
                  <div className="border-t border-token bg-green-500/5 px-3 py-1.5 text-[10px] text-green-300/80">
                    <CheckCircle2 className="inline h-2.5 w-2.5 mr-1" />
                    Funds RELEASED to {w.upiId} \\u2014 money has already left the user\\u2019s wallet at request time. User has been notified.
                  </div>
                )}

                {/* Rejected notice */}
                {w.status === "rejected" && (
                  <div className="border-t border-token bg-red-500/5 px-3 py-1.5 text-[10px] text-red-300/80">
                    <ArrowDownLeft className="inline h-2.5 w-2.5 mr-1" />
                    \\u20b9{w.amount.toLocaleString("en-IN")} REFUNDED to user\\u2019s {w.walletType} wallet \\u2014 balance restored and is now available for use.
                  </div>
                )}

                {/* Admin note (for reviewed) */}
                {w.status !== "pending" && w.status !== "processing" && w.adminNote && (
                  <div className="border-t border-token bg-overlay/30 px-3 py-1.5">
                    <p className="text-[9px] uppercase tracking-wide text-text-3">Admin note</p>
                    <p className="text-[11px] text-text-2">{w.adminNote}</p>
                  </div>
                )}

                {/* Action row for pending */}
                {w.status === "pending" && (
                  <div className="flex items-center gap-2 border-t border-token bg-overlay/30 px-3 py-2">
                    <button
                      onClick={() => { setApprovingId(w.id); setRejectingId(null); setApproveNote(""); }}
                      disabled={wallet?.isFrozen}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-green-500/15 py-1.5 text-xs font-bold text-green-400 hover:bg-green-500/25 disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve &amp; Release
                    </button>
                    <button
                      onClick={() => handleMarkProcessing(w.id, w.amount, getUserName(w.userId))}
                      className="flex items-center justify-center gap-1 rounded-lg bg-blue-500/15 px-3 py-1.5 text-xs font-bold text-blue-400 hover:bg-blue-500/25"
                      title="Mark as processing \\u2014 admin is initiating the UPI payout"
                    >
                      <Activity className="h-3.5 w-3.5" />
                      Processing
                    </button>
                    <button
                      onClick={() => { setRejectingId(w.id); setApprovingId(null); setRejectNote(""); }}
                      className="flex items-center justify-center gap-1 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-400 hover:bg-red-500/25"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject &amp; Refund
                    </button>
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : w.id)}
                      className="flex items-center justify-center gap-1 rounded-lg border border-token px-2 py-1.5 text-xs font-semibold text-text-2 hover:text-text-1"
                      title="View transaction details"
                    >
                      {isExpanded ? "Hide" : "Details"}
                    </button>
                  </div>
                )}

                {/* Action row for processing */}
                {w.status === "processing" && (
                  <div className="flex items-center gap-2 border-t border-token bg-overlay/30 px-3 py-2">
                    <button
                      onClick={() => { setApprovingId(w.id); setRejectingId(null); setApproveNote(""); }}
                      disabled={wallet?.isFrozen}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-green-500/15 py-1.5 text-xs font-bold text-green-400 hover:bg-green-500/25 disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete &amp; Release
                    </button>
                    <button
                      onClick={() => { setRejectingId(w.id); setApprovingId(null); setRejectNote(""); }}
                      className="flex items-center justify-center gap-1 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-400 hover:bg-red-500/25"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject &amp; Refund
                    </button>
                  </div>
                )}

                {/* Approve form */}
                {isApproving && (w.status === "pending" || w.status === "processing") && (
                  <div className="border-t border-token p-3 space-y-2 bg-green-500/5">
                    <label className="text-[10px] uppercase tracking-wide text-green-400">Admin note (optional \\u2014 shown to user)</label>
                    <input
                      value={approveNote}
                      onChange={(e) => setApproveNote(e.target.value)}
                      placeholder="e.g. UPI transfer initiated, txn ref 12345"
                      className="w-full rounded-md border border-token bg-overlay px-2 py-1.5 text-[11px] text-text-1 placeholder:text-text-3 focus:border-green-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-2 text-[10px] text-text-3">
                      <Shield className="h-3 w-3 text-green-400" />
                      <span>
                        On approval: <span className="font-mono font-bold text-green-400">\\u20b9{w.amount.toLocaleString("en-IN")}</span> will be marked as RELEASED.
                        Money was already held from user\\u2019s wallet at request time.
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleApprove(w.id, w.amount, getUserName(w.userId))}
                        className="flex-1 rounded-md bg-green-500 py-1.5 text-[11px] font-bold text-white hover:bg-green-500/90"
                      >
                        Confirm Approve &amp; Release \\u20b9{w.amount.toLocaleString("en-IN")}
                      </button>
                      <button
                        onClick={() => { setApprovingId(null); setApproveNote(""); }}
                        className="rounded-md border border-token px-3 py-1.5 text-[11px] font-semibold text-text-2 hover:text-text-1"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Reject form */}
                {isRejecting && (w.status === "pending" || w.status === "processing") && (
                  <div className="border-t border-token p-3 space-y-2 bg-red-500/5">
                    <label className="text-[10px] uppercase tracking-wide text-red-400">Rejection reason (optional \\u2014 shown to user)</label>
                    <input
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      placeholder="e.g. Invalid UPI ID, suspicious activity, KYC mismatch"
                      className="w-full rounded-md border border-token bg-overlay px-2 py-1.5 text-[11px] text-text-1 placeholder:text-text-3 focus:border-red-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-2 text-[10px] text-text-3">
                      <ArrowDownLeft className="h-3 w-3 text-red-400" />
                      <span>
                        On reject: <span className="font-mono font-bold text-red-400">\\u20b9{w.amount.toLocaleString("en-IN")}</span> will be REFUNDED to user\\u2019s {w.walletType} wallet and become immediately available.
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleReject(w.id, w.amount, getUserName(w.userId))}
                        className="flex-1 rounded-md bg-red-500/80 py-1.5 text-[11px] font-bold text-white hover:bg-red-500"
                      >
                        Confirm Reject &amp; Refund \\u20b9{w.amount.toLocaleString("en-IN")}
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

                {/* Expanded details */}
                {isExpanded && (
                  <div className="border-t border-token bg-overlay/30 px-3 py-2 space-y-1">
                    <p className="text-[9px] uppercase tracking-wide text-text-3">Transaction details</p>
                    {linkedTx ? (
                      <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                        <DetailRow label="Txn ID" value={linkedTx.id} mono />
                        <DetailRow label="Reference" value={linkedTx.reference} mono />
                        <DetailRow label="Type" value={linkedTx.type} />
                        <DetailRow label="Status" value={linkedTx.status} highlight={linkedTx.status === "success" ? "green" : linkedTx.status === "reversed" ? "red" : undefined} />
                        <DetailRow label="Amount" value={`\\u20b9${linkedTx.amount.toLocaleString("en-IN")}`} highlight="green" />
                        <DetailRow label="Wallet" value={linkedTx.walletType} />
                        <DetailRow label="Balance before" value={`\\u20b9${linkedTx.balanceBefore.toLocaleString("en-IN")}`} />
                        <DetailRow label="Balance after" value={`\\u20b9${linkedTx.balanceAfter.toLocaleString("en-IN")}`} />
                        <DetailRow label="Created" value={new Date(linkedTx.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} />
                        {linkedTx.note && <div className="col-span-2"><DetailRow label="Note" value={linkedTx.note} /></div>}
                      </div>
                    ) : (
                      <p className="text-[10px] text-text-3">No linked transaction found</p>
                    )}
                    {w.reviewedBy && <p className="text-[10px] text-text-3">Reviewed by: {w.reviewedBy}</p>}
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

function WithdrawalStatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; text: string; label: string }> = {
    pending: { bg: "bg-yellow-500/15", text: "text-yellow-400", label: "Pending" },
    processing: { bg: "bg-blue-500/15", text: "text-blue-400", label: "Processing" },
    approved: { bg: "bg-green-500/15", text: "text-green-400", label: "Approved" },
    completed: { bg: "bg-green-500/15", text: "text-green-400", label: "Completed" },
    rejected: { bg: "bg-red-500/15", text: "text-red-400", label: "Rejected" },
    failed: { bg: "bg-red-500/15", text: "text-red-400", label: "Failed" },
  };
  const m = map[status] || { bg: "bg-slate-500/15", text: "text-slate-400", label: status };
  return (
    <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase", m.bg, m.text)}>
      {m.label}
    </span>
  );
}'''

new_text = text[:start_idx] + NEW_FUNC + text[end_idx + 2:]
FILE.write_text(new_text)
print(f"Replaced WithdrawalsTab. New file length: {len(new_text)} chars, {new_text.count(chr(10))} lines")
