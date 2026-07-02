"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  Banner,
  NotificationItem,
  Tournament,
  Transaction,
  TransactionType,
  User,
  Wallet,
  WalletType,
  ViewKey,
  NavParams,
  WithdrawRequest,
  GameCategory,
  GameMatch,
  GameMatchCard,
  FraudAlert,
  AuditLogEntry,
  PlatformSettings,
  Achievement,
  ProfileCustomization,
  DailyChallenge,
  KillSubmission,
  KycDetails,
  AdminUser,
} from "./types";
import {
  ADMIN_METRICS,
  ADMIN_USERS_LIST,
  ADMIN_WITHDRAWALS,
  ADMIN_ACTIVITY_FEED,
  CURRENT_USER,
  CURRENT_WALLET,
  GAME_CATEGORIES,
  INITIAL_BANNERS,
  NOTIFICATIONS,
  TOURNAMENTS,
  TRANSACTIONS,
  REVENUE_CHART_DATA,
  GLOBAL_LEADERBOARD,
  QUICK_ALERT_PRESETS,
  FRAUD_ALERTS,
  AUDIT_LOGS,
  PLATFORM_SETTINGS,
  ADMINS_LIST,
  REVENUE_BY_GAME,
  ACHIEVEMENTS,
  computeUserLevel,
  DEFAULT_PROFILE_CUSTOMIZATION,
  DAILY_CHALLENGES,
} from "./mock-data";
import { genId, genReference } from "./utils";
import { findMatchById, GAMING_ADDA_CARDS, getLiveMatchStatus, getNextMatchNumber } from "./gaming-adda-data";

interface Toast {
  id: string;
  title: string;
  description?: string;
  variant: "default" | "success" | "destructive" | "warning" | "info";
}

interface AppState {
  // Auth
  user: User | null;
  isAuthenticated: boolean;
  login: (user?: User) => void;
  logout: () => void;

  // Navigation
  currentView: ViewKey;
  navParams: NavParams;
  navigate: (view: ViewKey, params?: NavParams) => void;
  goBack: () => void;
  history: { view: ViewKey; params: NavParams }[];

  // Games
  games: GameCategory[];

  // Tournaments
  tournaments: Tournament[];
  joinTournament: (tournamentId: string) => { success: boolean; error?: string };
  joinedTournamentIds: string[];

  // Wallet
  wallet: Wallet;
  transactions: Transaction[];
  addMoney: (amount: number, walletType: "main" | "bonus" | "winning") => void;
  requestWithdrawal: (amount: number, upiId: string, accountName: string, walletType: "main" | "winning") => { success: boolean; error?: string };

  // Banners
  banners: Banner[];
  dismissBanner: (bannerId: string) => void;
  createBanner: (banner: Partial<Banner>) => void;
  deactivateBanner: (bannerId: string) => void;
  trackBannerImpression: (bannerId: string) => void;
  trackBannerClick: (bannerId: string) => void;
  pushQuickAlert: (presetId: string) => void;

  // Notifications
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  pushNotification: (n: Omit<NotificationItem, "id" | "userId" | "isRead" | "createdAt">) => void;

  // Toasts
  toasts: Toast[];
  pushToast: (toast: Omit<Toast, "id">) => void;
  dismissToast: (id: string) => void;

  // Admin data
  adminMetrics: typeof ADMIN_METRICS;
  adminUsers: AdminUser[];
  adminWithdrawals: WithdrawRequest[];
  adminActivity: typeof ADMIN_ACTIVITY_FEED;
  revenueChart: typeof REVENUE_CHART_DATA;
  leaderboard: typeof GLOBAL_LEADERBOARD;
  quickAlertPresets: typeof QUICK_ALERT_PRESETS;

  // Admin actions
  approveWithdrawal: (id: string, adminNote?: string) => void;
  rejectWithdrawal: (id: string, adminNote?: string) => void;
  /** Mark a pending withdrawal as "processing" — admin has started payout but hasn't completed it yet */
  markWithdrawalProcessing: (id: string) => void;
  /** Bulk approve all pending withdrawals */
  bulkApproveWithdrawals: () => { success: boolean; approvedCount?: number; totalAmount?: number };
  banUser: (userId: string) => void;
  unbanUser: (userId: string) => void;
  freezeUserWallet: (userId: string) => void;
  unfreezeUserWallet: (userId: string) => void;
  // KYC actions
  submitKyc: (details: Omit<KycDetails, "status" | "submittedAt" | "approvedAt" | "rejectionReason">) => { success: boolean; error?: string };
  approveKyc: (userId: string) => void;
  rejectKyc: (userId: string, rejectionReason: string) => void;
  adminAdjustWallet: (params: {
    userId: string;
    walletType: WalletType;
    action: "credit" | "debit";
    amount: number;
    note?: string;
    /** Override the transaction type. Defaults to admin_credit/admin_debit. Use "kill_reward" for per-kill rewards so they show as "Kill Reward" in wallet history. */
    transactionType?: TransactionType;
  }) => { success: boolean; error?: string; newBalance?: number };
  createTournament: (data: Partial<Tournament>) => void;
  cancelTournament: (tournamentId: string, reason: string) => void;
  declareTournamentResults: (tournamentId: string, rankings: { userId: string; userName: string; rank: number; prizeWon: number }[]) => { success: boolean; error?: string; creditedCount?: number };

  // ============ PER-KILL REWARD SUBMISSIONS ============
  killSubmissions: KillSubmission[];
  /** User submits their kill count + screenshot for a joined match */
  submitKillSubmission: (params: {
    matchId: string;
    kills: number;
    imagePreview: string;
    imageName?: string;
  }) => { success: boolean; error?: string; submissionId?: string };
  /** Admin approves — auto-credits kills × perKillRate to user's winning wallet */
  approveKillSubmission: (submissionId: string, adminNote?: string) => { success: boolean; error?: string; newBalance?: number };
  /** Approve a kill submission with an overridden reward amount (admin discretion) */
  approveKillSubmissionWithOverride: (submissionId: string, overrideAmount: number, kills?: number, adminNote?: string) => { success: boolean; error?: string; newBalance?: number };
  /** Admin rejects — no credit issued, marked with note */
  rejectKillSubmission: (submissionId: string, adminNote?: string) => { success: boolean; error?: string };
  /** Bulk approve all pending submissions for a match */
  bulkApproveByMatch: (matchId: string) => { success: boolean; approvedCount?: number; totalCredited?: number; error?: string };
  /** Admin manually credits a kill reward for a joined user who didn't submit */
  adminManualCreditKill: (params: {
    matchId: string;
    userId: string;
    userName: string;
    userAvatar?: string;
    kills: number;
    perKillRate: number;
    adminNote?: string;
  }) => { success: boolean; error?: string; submissionId?: string; newBalance?: number };

  // ============ SUPER ADMIN ============
  fraudAlerts: FraudAlert[];
  auditLogs: AuditLogEntry[];
  platformSettings: PlatformSettings;
  adminsList: typeof ADMINS_LIST;
  revenueByGame: typeof REVENUE_BY_GAME;
  resolveFraudAlert: (id: string, status: "resolved" | "dismissed") => void;
  updatePlatformSettings: (settings: Partial<PlatformSettings>) => void;
  toggleAdminStatus: (adminId: string) => void;
  createAdmin: (data: { name: string; email: string; role: "admin" | "superadmin"; permissions: string[] }) => { success: boolean; error?: string };

  // ============ REAL-TIME (simulated slot updates) ============
  simulateSlotJoin: () => void;
  /** Simulate other users joining matches in real-time (slot updates) */
  simulateMatchSlotJoin: () => void;

  // ============ GAMING ADDA MATCHES ============
  joinedMatchIds: string[];
  joinMatch: (matchId: string) => { success: boolean; error?: string; shortfall?: number; totalDeducted?: number };
  leaveMatch: (matchId: string) => { success: boolean; error?: string };

  // ============ ACHIEVEMENTS ============
  achievements: Achievement[];
  unlockedAchievementToast: Achievement | null;
  dismissAchievementToast: () => void;
  /** Internal: check & unlock any achievements matching the given event */
  checkAndUnlockAchievements: (event: {
    type: "tournament_joined" | "tournament_won" | "deposit" | "withdrawal" | "referral";
    value?: number;
  }) => void;

  // ============ PROFILE CUSTOMIZATION ============
  profileCustomization: ProfileCustomization;
  updateProfileCustomization: (data: Partial<ProfileCustomization>) => void;

  // ============ DAILY CHALLENGES ============
  dailyChallenges: DailyChallenge[];
  updateChallengeProgress: (type: string, value: number) => void;
  claimChallengeReward: (challengeId: string) => void;

  // ============ EDITABLE MATCH PRICING (admin) ============
  editableMatchCards: typeof GAMING_ADDA_CARDS;
  updateMatchPricing: (matchId: string, entryFee: number, perKill: number, prizePool?: number) => void;
  updateRoomCredentials: (matchId: string, roomId: string, roomPassword: string) => void;
  createNewMatch: (cardId: string, data: { mode: string; map: string; entryFee: number; perKill: number; slotsTotal: number; startTime: string; prizePool?: number; roomId?: string; roomPassword?: string; matchName?: string }) => void;
  deleteMatch: (matchId: string) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
  // ============ AUTH ============
  user: null,
  isAuthenticated: false,
  login: (user) =>
    set({
      user: user || CURRENT_USER,
      isAuthenticated: true,
      currentView: "home",
      history: [],
    }),
  logout: () =>
    set({
      user: null,
      isAuthenticated: false,
      currentView: "auth-login",
      history: [],
    }),

  // ============ NAVIGATION ============
  currentView: "splash",
  navParams: {},
  history: [],
  navigate: (view, params = {}) =>
    set((state) => ({
      currentView: view,
      navParams: params,
      history: [...state.history, { view: state.currentView, params: state.navParams }],
    })),
  goBack: () =>
    set((state) => {
      if (state.history.length === 0) return state;
      const prev = state.history[state.history.length - 1];
      return {
        currentView: prev.view,
        navParams: prev.params,
        history: state.history.slice(0, -1),
      };
    }),

  // ============ GAMES ============
  games: GAME_CATEGORIES,

  // ============ TOURNAMENTS ============
  tournaments: TOURNAMENTS,
  joinedTournamentIds: [],
  joinTournament: (tournamentId) => {
    const state = get();
    const tournament = state.tournaments.find((t) => t.id === tournamentId);
    if (!tournament) return { success: false, error: "Tournament not found" };
    if (tournament.status !== "registration_open")
      return { success: false, error: "Registration is not open" };
    if (tournament.currentParticipants >= tournament.maxParticipants)
      return { success: false, error: "Tournament is full" };
    if (state.joinedTournamentIds.includes(tournamentId))
      return { success: false, error: "You're already registered" };

    const totalBalance =
      state.wallet.mainBalance + state.wallet.bonusBalance;
    // Allow joining even with insufficient balance — deduct whatever's available.
    // Bonus-first, then main. Wallets just go to zero if total < entryFee.

    // Determine which wallet to debit (bonus first, then main)
    const bonusUsed = Math.min(tournament.entryFee, state.wallet.bonusBalance);
    const remainingAfterBonus = tournament.entryFee - bonusUsed;
    const mainUsed = Math.min(remainingAfterBonus, state.wallet.mainBalance);
    const totalDeducted = bonusUsed + mainUsed;
    const shortfall = tournament.entryFee - totalDeducted;

    const newTournaments = state.tournaments.map((t) =>
      t.id === tournamentId
        ? {
            ...t,
            currentParticipants: t.currentParticipants + 1,
            status:
              t.currentParticipants + 1 >= t.maxParticipants
                ? ("registration_closed" as const)
                : t.status,
          }
        : t,
    );

    const newTransactions = [...state.transactions];
    if (bonusUsed > 0) {
      newTransactions.unshift({
        id: genId("tx"),
        userId: "u1",
        walletId: "w1",
        type: "entry_fee",
        walletType: "bonus",
        amount: -bonusUsed,
        balanceBefore: state.wallet.bonusBalance,
        balanceAfter: state.wallet.bonusBalance - bonusUsed,
        status: "success",
        reference: genReference("TXN"),
        tournamentId,
        tournamentName: tournament.name,
        note: `Entry fee for ${tournament.name} (bonus wallet)`,
        createdAt: new Date().toISOString(),
      });
    }
    if (mainUsed > 0) {
      newTransactions.unshift({
        id: genId("tx"),
        userId: "u1",
        walletId: "w1",
        type: "entry_fee",
        walletType: "main",
        amount: -mainUsed,
        balanceBefore: state.wallet.mainBalance,
        balanceAfter: state.wallet.mainBalance - mainUsed,
        status: "success",
        reference: genReference("TXN"),
        tournamentId,
        tournamentName: tournament.name,
        note: `Entry fee for ${tournament.name}`,
        createdAt: new Date().toISOString(),
      });
    }

    set({
      tournaments: newTournaments,
      joinedTournamentIds: [...state.joinedTournamentIds, tournamentId],
      wallet: {
        ...state.wallet,
        bonusBalance: state.wallet.bonusBalance - bonusUsed,
        mainBalance: state.wallet.mainBalance - mainUsed,
      },
      transactions: newTransactions,
      notifications: [
        {
          id: genId("n"),
          userId: "u1",
          type: "tournament",
          title: "Tournament Joined",
          body: `You've successfully registered for ${tournament.name}. Be online 10 minutes before start.`,
          isRead: false,
          createdAt: new Date().toISOString(),
          actionLabel: "View",
          actionView: "tournament-detail",
          actionParams: { tournamentId },
        },
        ...state.notifications,
      ],
      user: state.user
        ? { ...state.user, tournamentsPlayed: state.user.tournamentsPlayed + 1 }
        : state.user,
    });

    // Check achievements (tournament_joined event)
    get().checkAndUnlockAchievements({ type: "tournament_joined" });

    return { success: true };
  },

  // ============ WALLET ============
  wallet: CURRENT_WALLET,
  transactions: TRANSACTIONS,
  addMoney: (amount, walletType) => {
    const state = get();
    const balanceBefore =
      walletType === "main"
        ? state.wallet.mainBalance
        : walletType === "bonus"
          ? state.wallet.bonusBalance
          : state.wallet.winningBalance;
    const newTransaction: Transaction = {
      id: genId("tx"),
      userId: "u1",
      walletId: "w1",
      type: "deposit",
      walletType,
      amount,
      balanceBefore,
      balanceAfter: balanceBefore + amount,
      status: "success",
      reference: genReference("TXN"),
      note: `SpacePay UPI deposit · UTR: ${Math.floor(Math.random() * 9000000 + 1000000)}`,
      createdAt: new Date().toISOString(),
    };
    set({
      wallet: {
        ...state.wallet,
        mainBalance:
          walletType === "main" ? state.wallet.mainBalance + amount : state.wallet.mainBalance,
        bonusBalance:
          walletType === "bonus" ? state.wallet.bonusBalance + amount : state.wallet.bonusBalance,
        winningBalance:
          walletType === "winning"
            ? state.wallet.winningBalance + amount
            : state.wallet.winningBalance,
        totalDeposited: walletType === "main" ? state.wallet.totalDeposited + amount : state.wallet.totalDeposited,
      },
      // Also reflect the deposit in adminUsers so admin sees up-to-date balances
      adminUsers: state.adminUsers.map((u) =>
        u.id === (state.user?.id || "u1")
          ? {
              ...u,
              mainBalance: walletType === "main" ? u.mainBalance + amount : u.mainBalance,
              bonusBalance: walletType === "bonus" ? (u.bonusBalance || 0) + amount : (u.bonusBalance || 0),
              winningBalance: walletType === "winning" ? u.winningBalance + amount : u.winningBalance,
            }
          : u,
      ),
      transactions: [newTransaction, ...state.transactions],
      notifications: [
        {
          id: genId("n"),
          userId: "u1",
          type: "wallet",
          title: "Deposit Successful",
          body: `₹${amount.toLocaleString("en-IN")} added to your ${walletType} wallet via UPI.`,
          isRead: false,
          createdAt: new Date().toISOString(),
          actionLabel: "View",
          actionView: "wallet",
        },
        ...state.notifications,
      ],
    });

    // Check achievements (deposit event)
    if (walletType === "main") {
      get().checkAndUnlockAchievements({ type: "deposit", value: amount });
      // Update daily challenges: deposit
      get().updateChallengeProgress("deposit", amount);
    }
  },
  requestWithdrawal: (amount, upiId, accountName, walletType) => {
    const state = get();
    const availableBalance =
      walletType === "main" ? state.wallet.mainBalance : state.wallet.winningBalance;
    if (amount < 100) return { success: false, error: "Minimum withdrawal is ₹100" };
    if (amount > 50000) return { success: false, error: "Daily withdrawal limit is ₹50,000" };
    if (walletType === "winning" && state.user?.kycStatus !== "approved")
      return { success: false, error: "KYC required to withdraw from winning wallet" };
    if (amount > availableBalance)
      return { success: false, error: "Insufficient balance in selected wallet" };

    const balanceBefore = availableBalance;
    const withdrawalId = genId("wd");
    const txnId = genId("tx");
    const now = new Date().toISOString();
    const newTransaction: Transaction = {
      id: txnId,
      userId: state.user?.id || "u1",
      walletId: "w1",
      type: "withdrawal",
      walletType,
      amount: -amount,
      balanceBefore,
      balanceAfter: balanceBefore - amount,
      // Mark as PENDING — admin must approve before the money is actually sent
      status: "pending",
      reference: genReference("WD"),
      note: `Withdrawal to ${upiId} · ${accountName} (pending admin approval)`,
      createdAt: now,
    };

    // Create a matching admin withdrawal request entry
    const newWithdrawal: WithdrawRequest = {
      id: withdrawalId,
      userId: state.user?.id || "u1",
      amount,
      walletType,
      upiId,
      accountName,
      status: "pending",
      requestedAt: now,
      transactionId: txnId,
    };

    set({
      // Hold the money immediately (deduct from user's wallet)
      wallet: {
        ...state.wallet,
        mainBalance:
          walletType === "main" ? state.wallet.mainBalance - amount : state.wallet.mainBalance,
        winningBalance:
          walletType === "winning"
            ? state.wallet.winningBalance - amount
            : state.wallet.winningBalance,
        // NOTE: totalWithdrawn is NOT incremented here — only on actual approval.
        //       If admin rejects, the held amount is refunded back. Counting at
        //       request time would inflate the lifetime-withdrawn stat while
        //       a request is still pending.
      },
      // Also reflect the deduction in adminUsers so admin sees the up-to-date balance
      adminUsers: state.adminUsers.map((u) =>
        u.id === (state.user?.id || "u1")
          ? {
              ...u,
              mainBalance: walletType === "main" ? u.mainBalance - amount : u.mainBalance,
              winningBalance: walletType === "winning" ? u.winningBalance - amount : u.winningBalance,
            }
          : u,
      ),
      transactions: [newTransaction, ...state.transactions],
      // Add to admin queue for approval
      adminWithdrawals: [newWithdrawal, ...state.adminWithdrawals],
      adminMetrics: {
        ...state.adminMetrics,
        pendingWithdrawals: state.adminMetrics.pendingWithdrawals + 1,
        pendingWithdrawalsAmount: state.adminMetrics.pendingWithdrawalsAmount + amount,
      },
      notifications: [
        {
          id: genId("n"),
          userId: state.user?.id || "u1",
          type: "withdrawal",
          title: "Withdrawal Requested",
          body: `₹${amount.toLocaleString("en-IN")} to ${upiId} — pending admin approval. Funds held until processed.`,
          isRead: false,
          createdAt: now,
          actionLabel: "View",
          actionView: "wallet",
        },
        ...state.notifications,
      ],
    });

    // Check achievements (withdrawal event)
    get().checkAndUnlockAchievements({ type: "withdrawal", value: amount });

    return { success: true };
  },

  // ============ BANNERS ============
  banners: INITIAL_BANNERS,
  dismissBanner: (bannerId) =>
    set((state) => ({
      banners: state.banners.map((b) =>
        b.id === bannerId ? { ...b, dismissedByMe: true } : b,
      ),
    })),
  createBanner: (banner) => {
    const state = get();
    const newBanner: Banner = {
      id: genId("b"),
      type: banner.type || "info",
      title: banner.title || "New Banner",
      subtitle: banner.subtitle,
      ctaText: banner.ctaText,
      ctaAction: banner.ctaAction,
      targetScreen: banner.targetScreen || "all",
      targetRole: banner.targetRole || "all",
      isDismissible: banner.isDismissible ?? true,
      isActive: true,
      priority: banner.priority || 5,
      expiresAt: banner.expiresAt,
      createdAt: new Date().toISOString(),
      impressionCount: 0,
      clickCount: 0,
    };
    set({
      banners: [newBanner, ...state.banners],
      adminMetrics: {
        ...state.adminMetrics,
        activeBanners: state.adminMetrics.activeBanners + 1,
      },
      notifications: [
        {
          id: genId("n"),
          userId: "u1",
          type: "banner",
          title: newBanner.title,
          body: newBanner.subtitle || "New platform update.",
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...state.notifications,
      ],
    });
  },
  deactivateBanner: (bannerId) =>
    set((state) => ({
      banners: state.banners.map((b) =>
        b.id === bannerId ? { ...b, isActive: false } : b,
      ),
      adminMetrics: {
        ...state.adminMetrics,
        activeBanners: Math.max(0, state.adminMetrics.activeBanners - 1),
      },
    })),
  trackBannerImpression: (bannerId) =>
    set((state) => ({
      banners: state.banners.map((b) =>
        b.id === bannerId ? { ...b, impressionCount: b.impressionCount + 1 } : b,
      ),
    })),
  trackBannerClick: (bannerId) =>
    set((state) => ({
      banners: state.banners.map((b) =>
        b.id === bannerId ? { ...b, clickCount: b.clickCount + 1 } : b,
      ),
    })),
  pushQuickAlert: (presetId) => {
    const state = get();
    const preset = state.quickAlertPresets.find((p) => p.id === presetId);
    if (!preset) return;
    const newBanner: Banner = {
      id: genId("b"),
      type: preset.type,
      title: preset.title,
      subtitle: preset.subtitle,
      targetScreen: "all",
      targetRole: "all",
      isDismissible: true,
      isActive: true,
      priority: preset.priority,
      createdAt: new Date().toISOString(),
      impressionCount: 0,
      clickCount: 0,
    };
    set({
      banners: [newBanner, ...state.banners],
      adminMetrics: {
        ...state.adminMetrics,
        activeBanners: state.adminMetrics.activeBanners + 1,
      },
    });
  },

  // ============ NOTIFICATIONS ============
  notifications: NOTIFICATIONS,
  markNotificationRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, isRead: true } : n,
      ),
    })),
  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
    })),
  pushNotification: (n) =>
    set((state) => ({
      notifications: [
        { ...n, id: genId("n"), userId: "u1", isRead: false, createdAt: new Date().toISOString() },
        ...state.notifications,
      ],
    })),

  // ============ TOASTS ============
  toasts: [],
  pushToast: (toast) => {
    const id = genId("toast");
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
    // Play sound effect based on variant
    if (typeof window !== "undefined") {
      import("./sounds").then(({ playSound }) => {
        switch (toast.variant) {
          case "success":
            playSound("success");
            break;
          case "destructive":
            playSound("error");
            break;
          case "warning":
            playSound("warning");
            break;
          default:
            playSound("notification");
        }
      }).catch(() => {});
    }
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 3500);
  },
  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  // ============ ADMIN DATA ============
  adminMetrics: ADMIN_METRICS,
  adminUsers: ADMIN_USERS_LIST,
  adminWithdrawals: ADMIN_WITHDRAWALS,
  adminActivity: ADMIN_ACTIVITY_FEED,
  revenueChart: REVENUE_CHART_DATA,
  leaderboard: GLOBAL_LEADERBOARD,
  quickAlertPresets: QUICK_ALERT_PRESETS,
  killSubmissions: [] as KillSubmission[],

  // ============ ADMIN ACTIONS ============
  approveWithdrawal: (id, adminNote) => {
    const state = get();
    const w = state.adminWithdrawals.find((x) => x.id === id);
    if (!w) return;
    if (w.status !== "pending") return; // already processed

    const now = new Date().toISOString();
    const adminName = "Super Admin";

    // Update the linked transaction from "pending" → "success"
    const updatedTransactions = w.transactionId
      ? state.transactions.map((t) =>
          t.id === w.transactionId
            ? {
                ...t,
                status: "success" as const,
                note: `Withdrawal to ${w.upiId} · ${w.accountName} — approved${adminNote ? ` (${adminNote})` : ""}`,
              }
            : t,
        )
      : state.transactions;

    // Notify user
    const userNotification: NotificationItem = {
      id: genId("n"),
      userId: w.userId,
      type: "withdrawal",
      title: "Withdrawal Approved ✓",
      body: `₹${w.amount.toLocaleString("en-IN")} to ${w.upiId} has been approved. Will be credited within 6 hours.`,
      isRead: false,
      createdAt: now,
      actionLabel: "View",
      actionView: "wallet",
    };

    // Audit log
    const auditLog: AuditLogEntry = {
      id: genId("audit"),
      adminId: "admin-1",
      adminName,
      action: "WITHDRAWAL_APPROVE",
      entity: "WithdrawRequest",
      entityId: id,
      summary: `Approved ₹${w.amount} withdrawal for ${w.accountName} → ${w.upiId} (${w.walletType})${adminNote ? ` — ${adminNote}` : ""}`,
      ip: "192.168.1.1",
      createdAt: now,
    };

    set((s) => ({
      adminWithdrawals: s.adminWithdrawals.map((x) =>
        x.id === id
          ? { ...x, status: "completed" as const, adminNote, reviewedAt: now, reviewedBy: adminName }
          : x,
      ),
      transactions: updatedTransactions,
      notifications: [userNotification, ...s.notifications],
      auditLogs: [auditLog, ...s.auditLogs],
      adminMetrics: {
        ...s.adminMetrics,
        pendingWithdrawals: Math.max(0, s.adminMetrics.pendingWithdrawals - 1),
        pendingWithdrawalsAmount: Math.max(0, s.adminMetrics.pendingWithdrawalsAmount - w.amount),
      },
      // Increment totalWithdrawn ONLY on approval — money has now truly left the
      // platform. (At request time, funds were merely HELD — refundable on reject.)
      wallet: s.user?.id === w.userId
        ? {
            ...s.wallet,
            totalWithdrawn: s.wallet.totalWithdrawn + w.amount,
          }
        : s.wallet,
    }));
  },
  rejectWithdrawal: (id, adminNote) => {
    const state = get();
    const w = state.adminWithdrawals.find((x) => x.id === id);
    if (!w) return;
    if (w.status !== "pending") return; // already processed

    const now = new Date().toISOString();
    const adminName = "Super Admin";

    // REFUND the user — money was held at request time
    // 1. If the user is the current logged-in user, refund their live wallet state
    // 2. Always refund in adminUsers (so admin list stays accurate)
    const isCurrentUser = state.user?.id === w.userId;

    // Reverse the original transaction (status: pending → reversed)
    const updatedTransactions = w.transactionId
      ? state.transactions.map((t) =>
          t.id === w.transactionId
            ? {
                ...t,
                status: "reversed" as const,
                note: `Withdrawal to ${w.upiId} REJECTED — ₹${w.amount} refunded${adminNote ? ` (${adminNote})` : ""}`,
              }
            : t,
        )
      : state.transactions;

    // Create a refund transaction (admin_credit) — only if user is current user (we don't track other users' transaction history)
    let refundTxn: Transaction | null = null;
    if (isCurrentUser) {
      const currentBalance =
        w.walletType === "main" ? state.wallet.mainBalance : state.wallet.winningBalance;
      refundTxn = {
        id: genId("tx"),
        userId: w.userId,
        walletId: "w1",
        type: "admin_credit",
        walletType: w.walletType,
        amount: w.amount,
        balanceBefore: currentBalance,
        balanceAfter: currentBalance + w.amount,
        status: "success",
        reference: genReference("REF"),
        note: `Withdrawal refund — ${w.upiId} request rejected${adminNote ? ` (${adminNote})` : ""}`,
        createdAt: now,
      };
    }

    // Notify user
    const userNotification: NotificationItem = {
      id: genId("n"),
      userId: w.userId,
      type: "withdrawal",
      title: "Withdrawal Rejected",
      body: `Your ₹${w.amount.toLocaleString("en-IN")} withdrawal to ${w.upiId} was rejected. ₹${w.amount.toLocaleString("en-IN")} has been refunded to your ${w.walletType} wallet.${adminNote ? ` Reason: ${adminNote}` : ""}`,
      isRead: false,
      createdAt: now,
      actionLabel: "View",
      actionView: "wallet",
    };

    // Audit log
    const auditLog: AuditLogEntry = {
      id: genId("audit"),
      adminId: "admin-1",
      adminName,
      action: "WITHDRAWAL_REJECT",
      entity: "WithdrawRequest",
      entityId: id,
      summary: `Rejected ₹${w.amount} withdrawal for ${w.accountName} → ${w.upiId} (${w.walletType}). Refunded to user.${adminNote ? ` — ${adminNote}` : ""}`,
      ip: "192.168.1.1",
      createdAt: now,
    };

    set((s) => ({
      adminWithdrawals: s.adminWithdrawals.map((x) =>
        x.id === id
          ? { ...x, status: "rejected" as const, adminNote, reviewedAt: now, reviewedBy: adminName }
          : x,
      ),
      // Refund the live wallet if this is the current user
      wallet: isCurrentUser
        ? {
            ...s.wallet,
            mainBalance:
              w.walletType === "main" ? s.wallet.mainBalance + w.amount : s.wallet.mainBalance,
            winningBalance:
              w.walletType === "winning" ? s.wallet.winningBalance + w.amount : s.wallet.winningBalance,
            // NOTE: totalWithdrawn was never incremented at request time, so
            //       nothing to reverse here. Keeping the field untouched.
          }
        : s.wallet,
      // Also refund in adminUsers (so the admin user list stays accurate)
      adminUsers: s.adminUsers.map((u) =>
        u.id === w.userId
          ? {
              ...u,
              mainBalance: w.walletType === "main" ? u.mainBalance + w.amount : u.mainBalance,
              winningBalance: w.walletType === "winning" ? u.winningBalance + w.amount : u.winningBalance,
            }
          : u,
      ),
      // Add the refund txn (if current user) + update the original txn to "reversed"
      transactions: refundTxn ? [refundTxn, ...updatedTransactions] : updatedTransactions,
      notifications: [userNotification, ...s.notifications],
      auditLogs: [auditLog, ...s.auditLogs],
      adminMetrics: {
        ...s.adminMetrics,
        pendingWithdrawals: Math.max(0, s.adminMetrics.pendingWithdrawals - 1),
        pendingWithdrawalsAmount: Math.max(0, s.adminMetrics.pendingWithdrawalsAmount - w.amount),
      },
    }));
  },
  markWithdrawalProcessing: (id) => {
    set((s) => {
      const w = s.adminWithdrawals.find((x) => x.id === id);
      if (!w) return s;
      if (w.status !== "pending") return s;
      return {
        ...s,
        adminWithdrawals: s.adminWithdrawals.map((x) =>
          x.id === id
            ? {
                ...x,
                status: "processing" as const,
                reviewedAt: new Date().toISOString(),
                reviewedBy: "Super Admin",
              }
            : x,
        ),
      };
    });
  },
  bulkApproveWithdrawals: () => {
    const state = get();
    const pending = state.adminWithdrawals.filter((w) => w.status === "pending");
    if (pending.length === 0) return { success: false };
    let approvedCount = 0;
    let totalAmount = 0;
    for (const w of pending) {
      const before = get().adminWithdrawals.find((x) => x.id === w.id);
      get().approveWithdrawal(w.id, "Bulk approved");
      const after = get().adminWithdrawals.find((x) => x.id === w.id);
      if (before && after && after.status === "completed" && before.status === "pending") {
        approvedCount++;
        totalAmount += w.amount;
      }
    }
    if (approvedCount === 0) return { success: false };
    return { success: true, approvedCount, totalAmount };
  },
  banUser: (userId) =>
    set((state) => ({
      adminUsers: state.adminUsers.map((u) =>
        u.id === userId ? { ...u, isBanned: true } : u,
      ),
    })),
  unbanUser: (userId) =>
    set((state) => ({
      adminUsers: state.adminUsers.map((u) =>
        u.id === userId ? { ...u, isBanned: false } : u,
      ),
    })),
  freezeUserWallet: (userId) =>
    set((state) => ({
      adminUsers: state.adminUsers.map((u) =>
        u.id === userId ? { ...u, isFrozen: true } : u,
      ),
    })),
  unfreezeUserWallet: (userId) =>
    set((state) => ({
      adminUsers: state.adminUsers.map((u) =>
        u.id === userId ? { ...u, isFrozen: false } : u,
      ),
    })),

  // ============ KYC ACTIONS ============
  submitKyc: (details) => {
    const state = get();
    if (!state.user) return { success: false, error: "Not logged in" };
    // Validate required fields
    if (!details.panNumber || !details.aadhaarNumber || !details.fullName || !details.upiId) {
      return { success: false, error: "PAN, Aadhaar, Full Name, and UPI are required" };
    }
    // PAN format: 5 letters + 4 digits + 1 letter
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(details.panNumber)) {
      return { success: false, error: "Invalid PAN format (e.g. ABCDE1234F)" };
    }
    // Aadhaar: 12 digits, optionally formatted as XXXX-XXXX-XXXX
    const aadhaarDigits = details.aadhaarNumber.replace(/[^0-9]/g, "");
    if (aadhaarDigits.length !== 12) {
      return { success: false, error: "Aadhaar must be 12 digits" };
    }
    // IFSC: 4 letters + 0 + 6 alphanumeric
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(details.ifscCode)) {
      return { success: false, error: "Invalid IFSC format (e.g. HDFC0001234)" };
    }
    // UPI: name@bank
    if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(details.upiId)) {
      return { success: false, error: "Invalid UPI ID (format: name@bank)" };
    }
    // Bank account number: at least 9 digits
    if (details.bankAccountNumber.replace(/[^0-9]/g, "").length < 9) {
      return { success: false, error: "Bank account number must be at least 9 digits" };
    }

    const now = new Date().toISOString();
    const kycRecord: KycDetails = {
      ...details,
      status: "pending",
      submittedAt: now,
      approvedAt: undefined,
      rejectionReason: undefined,
    };

    set((s) => ({
      // Update current user
      user: s.user ? { ...s.user, kycStatus: "pending" as const, kycDetails: kycRecord } : s.user,
      // Mirror to adminUsers so admin sees the submission
      adminUsers: s.adminUsers.map((u) =>
        u.id === s.user?.id
          ? { ...u, kycStatus: "pending" as const, kycDetails: kycRecord }
          : u,
      ),
      notifications: [
        {
          id: genId("n"),
          userId: s.user?.id || "u1",
          type: "kyc",
          title: "KYC Submitted",
          body: `Your KYC verification is under review. PAN: ${details.panNumber}. Approval takes 24-48 hours.`,
          isRead: false,
          createdAt: now,
          actionLabel: "View",
          actionView: "kyc",
        },
        ...s.notifications,
      ],
    }));
    return { success: true };
  },
  approveKyc: (userId) => {
    const state = get();
    const user = state.adminUsers.find((u) => u.id === userId);
    if (!user) return;
    if (user.kycStatus !== "pending") return;
    const now = new Date().toISOString();
    const adminName = "Super Admin";

    set((s) => ({
      adminUsers: s.adminUsers.map((u) =>
        u.id === userId
          ? {
              ...u,
              kycStatus: "approved" as const,
              kycDetails: u.kycDetails
                ? { ...u.kycDetails, status: "approved" as const, approvedAt: now, rejectionReason: undefined }
                : u.kycDetails,
            }
          : u,
      ),
      // If this is the current user, update live user state too
      user: s.user?.id === userId
        ? { ...s.user, kycStatus: "approved" as const, kycDetails: s.user.kycDetails ? { ...s.user.kycDetails, status: "approved" as const, approvedAt: now, rejectionReason: undefined } : s.user.kycDetails }
        : s.user,
      notifications: [
        {
          id: genId("n"),
          userId,
          type: "kyc",
          title: "KYC Approved ✓",
          body: `Your KYC verification has been approved. You can now withdraw from your winning wallet.`,
          isRead: false,
          createdAt: now,
          actionLabel: "View",
          actionView: "wallet",
        },
        ...s.notifications,
      ],
      auditLogs: [
        {
          id: genId("audit"),
          adminId: "admin-1",
          adminName,
          action: "KYC_APPROVE",
          entity: "User",
          entityId: userId,
          summary: `Approved KYC for ${user.name} (PAN: ${user.kycDetails?.panNumber || "N/A"})`,
          ip: "192.168.1.1",
          createdAt: now,
        },
        ...s.auditLogs,
      ],
    }));
  },
  rejectKyc: (userId, rejectionReason) => {
    const state = get();
    const user = state.adminUsers.find((u) => u.id === userId);
    if (!user) return;
    if (user.kycStatus !== "pending") return;
    const now = new Date().toISOString();
    const adminName = "Super Admin";

    set((s) => ({
      adminUsers: s.adminUsers.map((u) =>
        u.id === userId
          ? {
              ...u,
              kycStatus: "rejected" as const,
              kycDetails: u.kycDetails
                ? { ...u.kycDetails, status: "rejected" as const, rejectionReason, approvedAt: undefined }
                : u.kycDetails,
            }
          : u,
      ),
      user: s.user?.id === userId
        ? { ...s.user, kycStatus: "rejected" as const, kycDetails: s.user.kycDetails ? { ...s.user.kycDetails, status: "rejected" as const, rejectionReason, approvedAt: undefined } : s.user.kycDetails }
        : s.user,
      notifications: [
        {
          id: genId("n"),
          userId,
          type: "kyc",
          title: "KYC Rejected",
          body: `Your KYC verification was rejected. Reason: ${rejectionReason}. Please update your details and resubmit.`,
          isRead: false,
          createdAt: now,
          actionLabel: "View",
          actionView: "kyc",
        },
        ...s.notifications,
      ],
      auditLogs: [
        {
          id: genId("audit"),
          adminId: "admin-1",
          adminName,
          action: "KYC_REJECT",
          entity: "User",
          entityId: userId,
          summary: `Rejected KYC for ${user.name}. Reason: ${rejectionReason}`,
          ip: "192.168.1.1",
          createdAt: now,
        },
        ...s.auditLogs,
      ],
    }));
  },

  adminAdjustWallet: ({ userId, walletType, action, amount, note, transactionType }) => {
    const state = get();
    const user = state.adminUsers.find((u) => u.id === userId);
    if (!user) return { success: false, error: "User not found" };
    if (user.isFrozen && action === "credit") {
      return { success: false, error: "Cannot credit to a frozen wallet" };
    }
    if (amount <= 0) return { success: false, error: "Amount must be greater than 0" };

    const currentBalance =
      walletType === "main" ? user.mainBalance
      : walletType === "bonus" ? (user.bonusBalance || 0)
      : user.winningBalance;

    let newBalance: number;
    if (action === "credit") {
      newBalance = currentBalance + amount;
    } else {
      // debit
      if (currentBalance < amount) {
        return { success: false, error: `Insufficient balance (current: ₹${currentBalance})` };
      }
      newBalance = currentBalance - amount;
    }

    const txId = genId("tx");
    const ref = genReference(action === "credit" ? "AC" : "AD");
    const now = new Date().toISOString();
    const adminName = "Super Admin";

    // Use the override transaction type if provided (e.g. "kill_reward"), otherwise default to admin_credit/admin_debit
    const txType: TransactionType = transactionType
      || (action === "credit" ? "admin_credit" : "admin_debit");

    const newTx: Transaction = {
      id: txId,
      userId,
      walletId: `w-${userId}-${walletType}`,
      type: txType,
      walletType,
      amount: action === "credit" ? amount : -amount,
      balanceBefore: currentBalance,
      balanceAfter: newBalance,
      status: "success",
      reference: ref,
      note: note || (action === "credit" ? "Admin credit" : "Admin debit"),
      createdAt: now,
    };

    const auditLog: AuditLogEntry = {
      id: genId("audit"),
      adminId: "admin-1",
      adminName,
      action: action === "credit" ? "WALLET_CREDIT" : "WALLET_DEBIT",
      entity: "UserWallet",
      entityId: userId,
      summary: `${action === "credit" ? "Credited" : "Debited"} ₹${amount} ${action === "credit" ? "to" : "from"} ${user.name}'s ${walletType} wallet (₹${currentBalance} → ₹${newBalance})${note ? ` — ${note}` : ""}`,
      ip: "192.168.1.1",
      createdAt: now,
    };

    set((s) => ({
      adminUsers: s.adminUsers.map((u) =>
        u.id === userId
          ? {
              ...u,
              mainBalance: walletType === "main" ? newBalance : u.mainBalance,
              bonusBalance: walletType === "bonus" ? newBalance : (u.bonusBalance || 0),
              winningBalance: walletType === "winning" ? newBalance : u.winningBalance,
            }
          : u,
      ),
      // ALSO update the live wallet if this action targets the current logged-in user.
      // Without this, kill-reward approvals / admin credits show in transaction history
      // but the user's wallet balance doesn't actually change.
      wallet: s.user?.id === userId
        ? {
            ...s.wallet,
            mainBalance: walletType === "main" ? newBalance : s.wallet.mainBalance,
            bonusBalance: walletType === "bonus" ? newBalance : s.wallet.bonusBalance,
            winningBalance: walletType === "winning" ? newBalance : s.wallet.winningBalance,
            // Track totals for credits
            totalWon: action === "credit" && walletType === "winning" ? s.wallet.totalWon + amount : s.wallet.totalWon,
          }
        : s.wallet,
      transactions: [newTx, ...s.transactions],
      auditLogs: [auditLog, ...s.auditLogs],
    }));

    return { success: true, newBalance };
  },
  createTournament: (data) =>
    set((state) => {
      const game = state.games.find((g) => g.slug === data.gameSlug) || state.games[0];
      const maxP = data.maxParticipants || 50;
      const entryFee = data.entryFee || 50;
      const commissionRate = (data as any).commissionRate ? (data as any).commissionRate / 100 : 0.1;
      const manualPrizePool = (data as any).prizePool;
      const autoPrizePool = Math.round(entryFee * maxP * (1 - commissionRate));
      const prizePool = manualPrizePool && manualPrizePool > 0 ? manualPrizePool : autoPrizePool;
      const winnerCount = (data as any).winnerCount || 3;
      const distribution = Array.from({ length: winnerCount }, (_, i) => {
        const rank = i + 1;
        const percentage =
          rank === 1 ? 0.5 : rank === 2 ? 0.25 : rank === 3 ? 0.12 : rank === 4 ? 0.06 : 0.02;
        return {
          rank,
          amount: Math.round((prizePool * percentage) / 10) * 10,
          percentage: Math.round(percentage * 100),
        };
      });
      const startTime = data.startTime || new Date(Date.now() + 3600 * 1000).toISOString();
      const tournamentId = genId("t");
      const newTournament: Tournament = {
        id: tournamentId,
        name: data.name || "Untitled Tournament",
        game: game.name,
        gameSlug: game.slug,
        gameCategoryId: game.id,
        gameIcon: game.iconUrl,
        gamePrimaryColor: game.primaryColor,
        bannerUrl: (data as any).bannerUrl,
        description: (data as any).description || `${data.name} — ${game.name} tournament. ${maxP} players compete for a prize pool of ₹${prizePool.toLocaleString("en-IN")}.`,
        rules: (data as any).rules || [
          `1. Entry fee ₹${entryFee} is non-refundable once the tournament starts.`,
          `2. Be online 10 minutes before the start time. Late joiners will be disqualified.`,
          `3. Room ID and password will be shared 5 minutes before start via in-app notification.`,
          `4. Use of hacks, mods, or third-party tools results in permanent ban + forfeit.`,
          `5. Disconnections mid-match count as elimination — no remakes.`,
          `6. Top ${winnerCount} players win prizes credited to winning wallet within 30 minutes.`,
          `7. Tournament organizers reserve the right to reschedule or cancel with full refund.`,
        ].join("\n"),
        entryFee,
        prizePool,
        commissionRate,
        prizeDistribution: distribution,
        type: data.type || "single_elimination",
        maxParticipants: maxP,
        currentParticipants: 0,
        winnerCount,
        status: (data as any).status || "registration_open",
        startTime,
        endTime: new Date(new Date(startTime).getTime() + 3 * 3600 * 1000).toISOString(),
        registrationCloseTime: new Date(new Date(startTime).getTime() - 15 * 60 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
      };

      // ── ALSO create a match in editableMatchCards so the tournament
      //    appears in game categories (Home → Game → Mode → Matches) ──
      const matchNumber = getNextMatchNumber(state.editableMatchCards);
      const newMatch = {
        id: `tour-${tournamentId}`,
        matchNumber,
        title: data.name || `Match #${matchNumber}`,
        mode: ((data as any).mode || "Solo") as any,
        map: (data as any).map || "TBD",
        entryFee,
        prizePool,
        perKill: (data as any).perKill || 0,
        slotsFilled: 0,
        slotsTotal: maxP,
        startTime,
        status: "upcoming" as const,
        roomId: (data as any).roomId,
        roomPassword: (data as any).roomPassword,
      };

      return {
        tournaments: [newTournament, ...state.tournaments],
        // Also add the match to the correct game card
        editableMatchCards: state.editableMatchCards.map((card) =>
          card.gameSlug === game.slug
            ? { ...card, matches: [...card.matches, newMatch], totalMatches: card.matches.length + 1 }
            : card,
        ),
        adminMetrics: {
          ...state.adminMetrics,
          activeTournaments: state.adminMetrics.activeTournaments + 1,
        },
      };
    }),
  cancelTournament: (tournamentId, reason) =>
    set((state) => ({
      tournaments: state.tournaments.map((t) =>
        t.id === tournamentId ? { ...t, status: "cancelled", cancelReason: reason } : t,
      ),
      adminMetrics: {
        ...state.adminMetrics,
        activeTournaments: Math.max(0, state.adminMetrics.activeTournaments - 1),
      },
    })),
  declareTournamentResults: (tournamentId, rankings) => {
    const state = get();
    const tournament = state.tournaments.find((t) => t.id === tournamentId);
    if (!tournament) return { success: false, error: "Tournament not found" };
    if (tournament.status === "completed")
      return { success: false, error: "Results already declared" };
    if (tournament.status === "cancelled")
      return { success: false, error: "Cannot declare results for cancelled tournament" };

    // ── NEW BEHAVIOUR ──────────────────────────────────────────────
    // Result declaration NO LONGER credits rank-based prizes.
    // Credit is ONLY based on approved kill submissions (kills × perKill),
    // which happens via the Kill Rewards approval flow.
    //
    // When result is declared we:
    //   1. Auto-approve ALL pending kill submissions (so users get credited)
    //   2. Mark the tournament as completed
    //   3. Log to audit trail
    //   4. Notify all users whose submissions were auto-approved
    // ────────────────────────────────────────────────────────────────

    // Auto-approve all pending kill submissions
    const pendingSubs = state.killSubmissions.filter((s) => s.status === "pending");
    let autoApprovedCount = 0;
    let totalAutoCredited = 0;

    for (const sub of pendingSubs) {
      const r = get().approveKillSubmission(sub.id, "Auto-approved on result declaration");
      if (r.success) {
        autoApprovedCount++;
        totalAutoCredited += sub.rewardAmount;
      }
    }

    const now = new Date().toISOString();

    set((s) => ({
      tournaments: s.tournaments.map((t) =>
        t.id === tournamentId ? { ...t, status: "completed" as const } : t,
      ),
      adminMetrics: {
        ...s.adminMetrics,
        activeTournaments: Math.max(0, s.adminMetrics.activeTournaments - 1),
        completedTournaments: s.adminMetrics.completedTournaments + 1,
      },
      auditLogs: [
        {
          id: genId("al"),
          adminId: "a1",
          adminName: "TournamentHub Admin",
          action: "DECLARE_RESULTS",
          entity: "Tournament",
          entityId: tournamentId,
          summary: `Declared results for ${tournament.name}. No rank-based prizes credited. Auto-approved ${autoApprovedCount} kill submissions (₹${totalAutoCredited} total kill rewards already credited via Kill Rewards approval).`,
          ip: "13.232.45.12",
          createdAt: now,
        },
        ...s.auditLogs,
      ],
    }));

    return { success: true, creditedCount: autoApprovedCount };
  },

  // ============ PER-KILL REWARD SUBMISSIONS ============
  submitKillSubmission: ({ matchId, kills, imagePreview, imageName }) => {
    const state = get();
    if (!state.user) return { success: false, error: "Not logged in" };
    if (kills < 0) return { success: false, error: "Kills must be 0 or more" };
    if (!imagePreview) return { success: false, error: "Screenshot required" };
    if (!state.joinedMatchIds.includes(matchId)) {
      return { success: false, error: "You haven't joined this match" };
    }
    // Find the match + card across all editable match cards
    let matchInfo: { match: any; card: any } | null = null;
    for (const card of state.editableMatchCards) {
      const m = card.matches.find((mm: any) => mm.id === matchId);
      if (m) { matchInfo = { match: m, card }; break; }
    }
    if (!matchInfo) return { success: false, error: "Match not found" };
    // Prevent duplicate pending submissions for the same match
    const existing = state.killSubmissions.find(
      (s) => s.matchId === matchId && s.userId === state.user!.id && s.status === "pending",
    );
    if (existing) {
      return { success: false, error: "You already have a pending submission for this match" };
    }

    const { match, card } = matchInfo;
    const perKillRate = match.perKill ?? 0;
    const rewardAmount = kills * perKillRate;
    const submission: KillSubmission = {
      id: genId("ks"),
      matchId,
      matchName: card.gameName,
      matchTitle: match.title,
      gameName: card.gameName,
      gameSlug: card.gameSlug,
      mode: match.mode,
      map: match.map,
      userId: state.user.id,
      userName: state.user.name,
      userAvatar: state.profileCustomization?.avatarEmoji,
      kills,
      perKillRate,
      rewardAmount,
      imagePreview,
      imageName,
      status: "pending",
      submittedAt: new Date().toISOString(),
    };
    set((s) => ({ killSubmissions: [submission, ...s.killSubmissions] }));
    return { success: true, submissionId: submission.id };
  },

  approveKillSubmission: (submissionId, adminNote) => {
    const state = get();
    const sub = state.killSubmissions.find((s) => s.id === submissionId);
    if (!sub) return { success: false, error: "Submission not found" };
    if (sub.status !== "pending") return { success: false, error: `Already ${sub.status}` };

    // Credit reward to user's winning wallet via existing adminAdjustWallet
    const credit = get().adminAdjustWallet({
      userId: sub.userId,
      walletType: "winning",
      action: "credit",
      amount: sub.rewardAmount,
      note: `Kill reward — ${sub.matchTitle} (${sub.kills} kills × ₹${sub.perKillRate})`,
      transactionType: "kill_reward",
    });
    if (!credit.success) {
      return { success: false, error: credit.error };
    }

    // Find the linked transaction (most recent kill_reward for this user)
    const linkedTx = get().transactions.find(
      (t) => t.userId === sub.userId && t.type === "kill_reward" && t.amount === sub.rewardAmount,
    );

    set((s) => ({
      killSubmissions: s.killSubmissions.map((x) =>
        x.id === submissionId
          ? {
              ...x,
              status: "approved",
              reviewedAt: new Date().toISOString(),
              reviewedBy: "Super Admin",
              adminNote,
              creditedWallet: "winning",
              transactionId: linkedTx?.id,
            }
          : x,
      ),
    }));
    return { success: true, newBalance: credit.newBalance };
  },

  rejectKillSubmission: (submissionId, adminNote) => {
    const state = get();
    const sub = state.killSubmissions.find((s) => s.id === submissionId);
    if (!sub) return { success: false, error: "Submission not found" };
    if (sub.status !== "pending") return { success: false, error: `Already ${sub.status}` };

    set((s) => ({
      killSubmissions: s.killSubmissions.map((x) =>
        x.id === submissionId
          ? {
              ...x,
              status: "rejected",
              reviewedAt: new Date().toISOString(),
              reviewedBy: "Super Admin",
              adminNote,
            }
          : x,
      ),
    }));
    return { success: true };
  },

  bulkApproveByMatch: (matchId) => {
    const state = get();
    const pending = state.killSubmissions.filter(
      (s) => s.matchId === matchId && s.status === "pending",
    );
    if (pending.length === 0) {
      return { success: false, error: "No pending submissions for this match" };
    }
    let approvedCount = 0;
    let totalCredited = 0;
    for (const sub of pending) {
      const r = get().approveKillSubmission(sub.id);
      if (r.success) {
        approvedCount++;
        totalCredited += sub.rewardAmount;
      }
    }
    return { success: true, approvedCount, totalCredited };
  },

  approveKillSubmissionWithOverride: (submissionId, overrideAmount, kills, adminNote) => {
    const state = get();
    const sub = state.killSubmissions.find((s) => s.id === submissionId);
    if (!sub) return { success: false, error: "Submission not found" };
    if (sub.status !== "pending") return { success: false, error: `Already ${sub.status}` };
    if (overrideAmount < 0) return { success: false, error: "Amount must be ≥ 0" };

    // Credit the OVERRIDDEN reward to the user's winning wallet
    const credit = get().adminAdjustWallet({
      userId: sub.userId,
      walletType: "winning",
      action: "credit",
      amount: overrideAmount,
      note: `Kill reward (admin override) — ${sub.matchTitle} (${kills ?? sub.kills} kills, ₹${overrideAmount} total)`,
      transactionType: "kill_reward",
    });
    if (!credit.success) return { success: false, error: credit.error };

    const linkedTx = get().transactions.find(
      (t) => t.userId === sub.userId && t.type === "kill_reward" && t.amount === overrideAmount,
    );

    set((s) => ({
      killSubmissions: s.killSubmissions.map((x) =>
        x.id === submissionId
          ? {
              ...x,
              status: "approved" as const,
              kills: kills ?? x.kills,
              rewardAmount: overrideAmount,
              reviewedAt: new Date().toISOString(),
              reviewedBy: "Super Admin",
              adminNote: adminNote || `Admin override: ₹${overrideAmount} total`,
              creditedWallet: "winning" as const,
              transactionId: linkedTx?.id,
            }
          : x,
      ),
    }));
    return { success: true, newBalance: credit.newBalance };
  },

  adminManualCreditKill: ({ matchId, userId, userName, userAvatar, kills, perKillRate, adminNote }) => {
    const state = get();
    if (kills < 0) return { success: false, error: "Kills must be ≥ 0" };
    if (perKillRate < 0) return { success: false, error: "Per-kill rate must be ≥ 0" };

    // Locate the match to pull canonical title / mode / map / game info
    let matchInfo: { match: GameMatch; card: GameMatchCard } | null = null;
    for (const card of state.editableMatchCards) {
      const m = card.matches.find((mm) => mm.id === matchId);
      if (m) { matchInfo = { match: m, card }; break; }
    }
    if (!matchInfo) return { success: false, error: "Match not found" };
    const { match, card } = matchInfo;

    const rewardAmount = kills * perKillRate;

    // Credit the reward to the user's winning wallet
    const credit = get().adminAdjustWallet({
      userId,
      walletType: "winning",
      action: "credit",
      amount: rewardAmount,
      note: `Kill reward (admin-entered) — ${match.title} (${kills} kills × ₹${perKillRate})`,
      transactionType: "kill_reward",
    });
    if (!credit.success) return { success: false, error: credit.error };

    const linkedTx = get().transactions.find(
      (t) => t.userId === userId && t.type === "kill_reward" && t.amount === rewardAmount,
    );

    // Record a new submission entry so it shows up in the audit trail
    const submission: KillSubmission = {
      id: genId("ks"),
      matchId,
      matchName: card.gameName,
      matchTitle: match.title,
      gameName: card.gameName,
      gameSlug: card.gameSlug,
      mode: match.mode,
      map: match.map,
      userId,
      userName,
      userAvatar,
      kills,
      perKillRate,
      rewardAmount,
      imagePreview: "", // admin-entered — no screenshot
      imageName: undefined,
      status: "approved",
      submittedAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
      reviewedBy: "Super Admin",
      adminNote: adminNote || "Manually credited by admin (no screenshot submitted)",
      creditedWallet: "winning",
      transactionId: linkedTx?.id,
    };

    set((s) => ({ killSubmissions: [submission, ...s.killSubmissions] }));
    return { success: true, submissionId: submission.id, newBalance: credit.newBalance };
  },

  // ============ SUPER ADMIN ============
  fraudAlerts: FRAUD_ALERTS,
  auditLogs: AUDIT_LOGS,
  platformSettings: PLATFORM_SETTINGS,
  adminsList: ADMINS_LIST,
  revenueByGame: REVENUE_BY_GAME,
  resolveFraudAlert: (id, status) =>
    set((state) => ({
      fraudAlerts: state.fraudAlerts.map((f) =>
        f.id === id ? { ...f, status } : f,
      ),
      auditLogs: [
        {
          id: genId("al"),
          adminId: "a1",
          adminName: "TournamentHub Admin",
          action: "RESOLVE_FRAUD",
          entity: "FraudAlert",
          entityId: id,
          summary: `Marked fraud alert ${id} as ${status}`,
          ip: "13.232.45.12",
          createdAt: new Date().toISOString(),
        },
        ...state.auditLogs,
      ],
    })),
  updatePlatformSettings: (settings) =>
    set((state) => ({
      platformSettings: { ...state.platformSettings, ...settings },
      auditLogs: [
        {
          id: genId("al"),
          adminId: "a1",
          adminName: "TournamentHub Admin",
          action: "UPDATE_SETTINGS",
          entity: "PlatformSettings",
          entityId: "global",
          summary: `Updated platform settings: ${Object.keys(settings).join(", ")}`,
          ip: "13.232.45.12",
          createdAt: new Date().toISOString(),
        },
        ...state.auditLogs,
      ],
    })),
  toggleAdminStatus: (adminId) =>
    set((state) => ({
      adminsList: state.adminsList.map((a) =>
        a.id === adminId ? { ...a, isActive: !a.isActive } : a,
      ),
    })),
  createAdmin: (data) => {
    const state = get();
    // Validation
    if (!data.name.trim()) return { success: false, error: "Name is required" };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
      return { success: false, error: "Invalid email format" };
    if (state.adminsList.some((a) => a.email.toLowerCase() === data.email.toLowerCase()))
      return { success: false, error: "An admin with this email already exists" };
    if (data.permissions.length === 0 && data.role === "admin")
      return { success: false, error: "Select at least one permission" };

    const newAdmin = {
      id: genId("a"),
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      role: data.role,
      isActive: true,
      permissions: data.role === "superadmin" ? ["*"] : data.permissions,
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    set({
      adminsList: [...state.adminsList, newAdmin],
      auditLogs: [
        {
          id: genId("al"),
          adminId: "a1",
          adminName: "TournamentHub Admin",
          action: "CREATE_ADMIN",
          entity: "Admin",
          entityId: newAdmin.id,
          summary: `Created ${newAdmin.role} account for ${newAdmin.name} (${newAdmin.email}) with permissions: ${newAdmin.permissions.join(", ")}`,
          ip: "13.232.45.12",
          createdAt: new Date().toISOString(),
        },
        ...state.auditLogs,
      ],
    });
    return { success: true };
  },

  // ============ REAL-TIME ============
  simulateSlotJoin: () => {
    const state = get();
    // Pick a random open tournament with slots available
    const candidates = state.tournaments.filter(
      (t) =>
        t.status === "registration_open" &&
        t.currentParticipants < t.maxParticipants,
    );
    if (candidates.length === 0) return;
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    const newCount = target.currentParticipants + 1;
    const newStatus =
      newCount >= target.maxParticipants ? "registration_closed" : target.status;
    set({
      tournaments: state.tournaments.map((t) =>
        t.id === target.id
          ? { ...t, currentParticipants: newCount, status: newStatus }
          : t,
      ),
    });
  },
  simulateMatchSlotJoin: () => {
    const state = get();
    // Pick a random upcoming match with available slots
    const candidates: { cardId: string; matchId: string }[] = [];
    state.editableMatchCards.forEach((card) => {
      card.matches.forEach((m) => {
        const liveStatus = getLiveMatchStatus(m);
        if (liveStatus === "upcoming" && m.slotsFilled < m.slotsTotal) {
          candidates.push({ cardId: card.id, matchId: m.id });
        }
      });
    });
    if (candidates.length === 0) return;
    const target = candidates[Math.floor(Math.random() * candidates.length)];

    // Generate a random fake user name
    const prefixes = ["Phoenix", "Ghost", "Venom", "Shadow", "Dragon", "Noob", "Ace", "Iron", "Crimson", "Night", "Thunder", "Frost", "Mystic", "Silver", "Blaze", "Storm", "Rapid", "Toxic", "Savage", "Elite"];
    const suffixes = ["AK", "Sniper", "X", "Queen", "Slayer", "Master", "Pilot", "Wolf", "Arrow", "Owl", "Bolt", "Blade", "Rider", "Fox", "Runner", "Strike", "Fury", "King", "Legend", "Pro"];
    const fakeName = prefixes[Math.floor(Math.random() * prefixes.length)] + suffixes[Math.floor(Math.random() * suffixes.length)] + Math.floor(Math.random() * 99);
    const fakeId = `bot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const fakeAvatar = fakeName.charAt(0);

    set((s) => ({
      editableMatchCards: s.editableMatchCards.map((card) =>
        card.id === target.cardId
          ? {
              ...card,
              matches: card.matches.map((m) => {
                if (m.id !== target.matchId) return m;
                const existing = m.joinedUsers || [];
                return {
                  ...m,
                  slotsFilled: Math.min(m.slotsFilled + 1, m.slotsTotal),
                  joinedUsers: [...existing, { id: fakeId, name: fakeName, avatar: fakeAvatar, joinedAt: new Date().toISOString() }],
                };
              }),
            }
          : card,
      ),
    }));
  },

  // ============ GAMING ADDA MATCHES ============
  joinedMatchIds: [],
  joinMatch: (matchId) => {
    const state = get();
    if (state.joinedMatchIds.includes(matchId))
      return { success: false, error: "Already joined" };

    // Find the match across all game cards
    let matchInfo: { match: GameMatch; card: GameMatchCard } | null = null;
    for (const card of state.editableMatchCards) {
      const m = card.matches.find((mm) => mm.id === matchId);
      if (m) { matchInfo = { match: m, card }; break; }
    }
    if (!matchInfo) return { success: false, error: "Match not found" };

    const { match, card } = matchInfo;
    if (match.slotsFilled >= match.slotsTotal)
      return { success: false, error: "Match is full" };

    const entryFee = match.entryFee;
    const totalBalance = state.wallet.mainBalance + state.wallet.bonusBalance;

    // Bonus-first debit — deduct whatever's available, even if total < entryFee.
    // The user can join even with insufficient balance; wallets just go to zero.
    const bonusUsed = Math.min(entryFee, state.wallet.bonusBalance);
    const remainingAfterBonus = entryFee - bonusUsed;
    const mainUsed = Math.min(remainingAfterBonus, state.wallet.mainBalance);
    const totalDeducted = bonusUsed + mainUsed;
    const shortfall = entryFee - totalDeducted; // amount the user couldn't cover

    const user = state.user;
    const userId = user?.id || "u1";
    const userName = user?.name || "You";
    const userAvatar = state.profileCustomization?.avatarEmoji || user?.name?.charAt(0) || "U";
    const now = new Date().toISOString();

    // Build entry-fee transactions (one per wallet debited)
    const newTransactions: Transaction[] = [];
    if (bonusUsed > 0) {
      newTransactions.unshift({
        id: genId("tx"),
        userId,
        walletId: "w1",
        type: "entry_fee",
        walletType: "bonus",
        amount: -bonusUsed,
        balanceBefore: state.wallet.bonusBalance,
        balanceAfter: state.wallet.bonusBalance - bonusUsed,
        status: "success",
        reference: genReference("TXN"),
        note: `Entry fee for ${card.gameName} · ${match.title} (bonus wallet)${shortfall > 0 ? ` · partial ₹${shortfall} shortfall` : ""}`,
        createdAt: now,
      });
    }
    if (mainUsed > 0) {
      newTransactions.unshift({
        id: genId("tx"),
        userId,
        walletId: "w1",
        type: "entry_fee",
        walletType: "main",
        amount: -mainUsed,
        balanceBefore: state.wallet.mainBalance,
        balanceAfter: state.wallet.mainBalance - mainUsed,
        status: "success",
        reference: genReference("TXN"),
        note: `Entry fee for ${card.gameName} · ${match.title}${shortfall > 0 ? ` · partial ₹${shortfall} shortfall` : ""}`,
        createdAt: now,
      });
    }

    set((s) => ({
      joinedMatchIds: [...s.joinedMatchIds, matchId],
      // Deduct entry fee (bonus-first)
      wallet: {
        ...s.wallet,
        bonusBalance: s.wallet.bonusBalance - bonusUsed,
        mainBalance: s.wallet.mainBalance - mainUsed,
      },
      // Mirror deduction in adminUsers so admin sees up-to-date balance
      adminUsers: s.adminUsers.map((u) =>
        u.id === userId
          ? {
              ...u,
              bonusBalance: u.bonusBalance - bonusUsed,
              mainBalance: u.mainBalance - mainUsed,
            }
          : u,
      ),
      // Log entry-fee transactions
      transactions: [...newTransactions, ...s.transactions],
      // Add user to match's joinedUsers list + increment slotsFilled
      editableMatchCards: s.editableMatchCards.map((c) => ({
        ...c,
        matches: c.matches.map((m) => {
          if (m.id !== matchId) return m;
          const existing = m.joinedUsers || [];
          // Don't add duplicate
          if (existing.some((u) => u.id === userId)) return m;
          return {
            ...m,
            slotsFilled: Math.min(m.slotsFilled + 1, m.slotsTotal),
            joinedUsers: [...existing, { id: userId, name: userName, avatar: userAvatar, joinedAt: now }],
          };
        }),
      })),
    }));

    // Update daily challenges: join_matches + spend (entry fee)
    get().updateChallengeProgress("join_matches", 1);
    get().updateChallengeProgress("spend", totalDeducted);

    // Check achievements (tournament_joined event)
    get().checkAndUnlockAchievements({ type: "tournament_joined", value: entryFee });

    return { success: true, shortfall: shortfall > 0 ? shortfall : undefined, totalDeducted };
  },
  leaveMatch: (matchId) => {
    const state = get();
    if (!state.joinedMatchIds.includes(matchId))
      return { success: false, error: "Not joined" };

    // Find the match to know the entry fee
    let matchInfo: { match: GameMatch; card: GameMatchCard } | null = null;
    for (const card of state.editableMatchCards) {
      const m = card.matches.find((mm) => mm.id === matchId);
      if (m) { matchInfo = { match: m, card }; break; }
    }
    if (!matchInfo) return { success: false, error: "Match not found" };

    const { match, card } = matchInfo;
    const entryFee = match.entryFee;
    const userId = state.user?.id || "u1";
    const now = new Date().toISOString();

    // Refund the entry fee — credit bonus wallet first (up to original bonusUsed),
    // then main wallet for the remainder. We don't track the original split per-join,
    // so we use a simple heuristic: refund to main wallet (the "real money" wallet).
    // This is the safest refund path — bonus is promotional and non-refundable in most
    // real-money gaming platforms. If you want exact split tracking, store bonusUsed/mainUsed
    // on the joinedUsers entry at join time.
    const refundTxn: Transaction = {
      id: genId("tx"),
      userId,
      walletId: "w1",
      type: "refund",
      walletType: "main",
      amount: entryFee,
      balanceBefore: state.wallet.mainBalance,
      balanceAfter: state.wallet.mainBalance + entryFee,
      status: "success",
      reference: genReference("REF"),
      note: `Refund — left ${card.gameName} · ${match.title}`,
      createdAt: now,
    };

    set((s) => ({
      joinedMatchIds: s.joinedMatchIds.filter((id) => id !== matchId),
      // Refund entry fee to main wallet
      wallet: {
        ...s.wallet,
        mainBalance: s.wallet.mainBalance + entryFee,
      },
      // Mirror refund in adminUsers
      adminUsers: s.adminUsers.map((u) =>
        u.id === userId
          ? { ...u, mainBalance: u.mainBalance + entryFee }
          : u,
      ),
      // Log refund transaction
      transactions: [refundTxn, ...s.transactions],
      // Remove user from match's joinedUsers list + decrement slotsFilled
      editableMatchCards: s.editableMatchCards.map((c) => ({
        ...c,
        matches: c.matches.map((m) => {
          if (m.id !== matchId) return m;
          const existing = m.joinedUsers || [];
          const wasJoined = existing.some((u) => u.id === userId);
          return {
            ...m,
            slotsFilled: Math.max(0, m.slotsFilled - (wasJoined ? 1 : 0)),
            joinedUsers: existing.filter((u) => u.id !== userId),
          };
        }),
      })),
    }));

    return { success: true };
  },

  // ============ ACHIEVEMENTS ============
  achievements: ACHIEVEMENTS,
  unlockedAchievementToast: null,
  dismissAchievementToast: () => set({ unlockedAchievementToast: null }),
  checkAndUnlockAchievements: (event) => {
    const state = get();
    const user = state.user;
    if (!user) return;

    // Compute current user stats for threshold-based achievements
    const tournamentsPlayed = user.tournamentsPlayed + (event.type === "tournament_joined" ? 1 : 0);
    const tournamentsWon = user.tournamentsWon + (event.type === "tournament_won" ? 1 : 0);
    const totalDeposited = state.wallet.totalDeposited + (event.type === "deposit" ? (event.value || 0) : 0);
    const totalWon = state.wallet.totalWon + (event.type === "tournament_won" ? (event.value || 0) : 0);
    // Referrals — derived from referral history count (mock: 3 + new)
    const referralCount = 3 + (event.type === "referral" ? 1 : 0);
    // Win streak — mock: increment on win, reset on loss (we don't track losses here, so use mock)
    const winStreak = 2 + (event.type === "tournament_won" ? 1 : 0);

    const updates: Achievement[] = [];
    const newNotifications: NotificationItem[] = [];
    let toastAchievement: Achievement | null = null;

    const checkAchievement = (
      id: string,
      currentProgress: number,
    ) => {
      const ach = state.achievements.find((a) => a.id === id);
      if (!ach || ach.unlockedAt) return; // already unlocked or not found
      const clamped = Math.min(currentProgress, ach.maxProgress);
      if (clamped > ach.currentProgress) {
        const unlocked = clamped >= ach.maxProgress;
        const updated: Achievement = {
          ...ach,
          currentProgress: clamped,
          unlockedAt: unlocked ? new Date().toISOString() : undefined,
        };
        // Reveal secret achievements when unlocked
        if (unlocked && ach.isSecret) {
          updated.title = id === "dark_horse" ? "Dark Horse" : id === "comeback_king" ? "Comeback King" : ach.title;
          updated.description = id === "dark_horse"
            ? "Win a tournament after being in last place"
            : id === "comeback_king"
              ? "Recover from a losing streak with 3 wins in a row"
              : ach.description;
          updated.icon = id === "dark_horse" ? "🐴" : id === "comeback_king" ? "🦸" : ach.icon;
          updated.color = id === "dark_horse" ? "#9B59B6" : id === "comeback_king" ? "#7C3AED" : ach.color;
        }
        updates.push(updated);
        if (unlocked) {
          toastAchievement = updated;
          newNotifications.push({
            id: genId("n"),
            userId: user.id,
            type: "achievement",
            title: `Achievement Unlocked: ${updated.title} ${updated.icon}`,
            body: `${updated.description} · +${updated.xpReward} XP earned`,
            isRead: false,
            createdAt: new Date().toISOString(),
            actionLabel: "View",
            actionView: "achievements",
            priority: "high",
          });
        }
      }
    };

    // Map events to achievement progress checks
    checkAchievement("first_blood", tournamentsPlayed);
    checkAchievement("veteran", tournamentsPlayed);
    checkAchievement("grinder", tournamentsPlayed);
    checkAchievement("tournament_machine", tournamentsPlayed);
    checkAchievement("first_win", tournamentsWon);
    checkAchievement("hat_trick", tournamentsWon);
    checkAchievement("win_streak_5", winStreak);
    checkAchievement("dominator", tournamentsWon);
    checkAchievement("high_roller", totalDeposited);
    checkAchievement("whale", totalDeposited);
    checkAchievement("big_winner", totalWon);
    checkAchievement("influencer", referralCount);
    checkAchievement("ambassador", referralCount);

    // first_deposit / first_withdrawal / first_referral — already unlocked in seed data
    // dark_horse / comeback_king — secret, unlock via random chance on tournament_won (10%)
    if (event.type === "tournament_won" && Math.random() < 0.15) {
      checkAchievement("dark_horse", 1);
      checkAchievement("comeback_king", 1);
    }

    if (updates.length === 0 && !toastAchievement) return;

    set({
      achievements: state.achievements.map((a) => {
        const update = updates.find((u) => u.id === a.id);
        return update || a;
      }),
      notifications: [...newNotifications, ...state.notifications],
      unlockedAchievementToast: toastAchievement || state.unlockedAchievementToast,
    });

    // Play achievement sound if an achievement was unlocked
    if (toastAchievement && typeof window !== "undefined") {
      import("./sounds").then(({ playSound }) => playSound("achievement")).catch(() => {});
    }
  },

  // ============ PROFILE CUSTOMIZATION ============
  profileCustomization: DEFAULT_PROFILE_CUSTOMIZATION,
  updateProfileCustomization: (data) =>
    set((state) => ({
      profileCustomization: { ...state.profileCustomization, ...data },
    })),

  // ============ DAILY CHALLENGES ============
  dailyChallenges: DAILY_CHALLENGES,
  updateChallengeProgress: (type, value) => {
    const state = get();
    const updated = state.dailyChallenges.map((c) => {
      if (c.type !== type || c.status === "claimed") return c;
      const newProgress = c.type === "deposit" || c.type === "spend"
        ? c.currentProgress + value // cumulative for currency-based
        : c.currentProgress + value; // count-based
      const clamped = Math.min(newProgress, c.target);
      const completed = clamped >= c.target;
      return {
        ...c,
        currentProgress: clamped,
        status: completed ? "completed" as const : "in_progress" as const,
      };
    });

    // Check if any challenge just completed — push notification
    const newlyCompleted = updated.filter((c, i) =>
      c.status === "completed" && state.dailyChallenges[i].status !== "completed"
    );

    set({
      dailyChallenges: updated,
      notifications: newlyCompleted.length > 0
        ? [
            ...newlyCompleted.map((c) => ({
              id: genId("n"),
              userId: state.user?.id || "u1",
              type: "system" as const,
              title: `Challenge Completed: ${c.title} ${c.icon}`,
              body: `${c.description} — Claim your reward: +${c.rewardXp} XP & ₹${c.rewardBonus} bonus!`,
              isRead: false,
              createdAt: new Date().toISOString(),
              actionLabel: "Claim",
              actionView: "daily-challenges" as ViewKey,
              priority: "high" as const,
            })),
            ...state.notifications,
          ]
        : state.notifications,
    });
  },
  claimChallengeReward: (challengeId) => {
    const state = get();
    const challenge = state.dailyChallenges.find((c) => c.id === challengeId);
    if (!challenge || challenge.status !== "completed") return;

    // Credit bonus to wallet
    const newTransaction: Transaction = {
      id: genId("tx"),
      userId: state.user?.id || "u1",
      walletId: "w1",
      type: "bonus",
      walletType: "bonus",
      amount: challenge.rewardBonus,
      balanceBefore: state.wallet.bonusBalance,
      balanceAfter: state.wallet.bonusBalance + challenge.rewardBonus,
      status: "success",
      reference: genReference("TXN_CHALLENGE"),
      note: `Daily challenge reward: ${challenge.title}`,
      createdAt: new Date().toISOString(),
    };

    set({
      dailyChallenges: state.dailyChallenges.map((c) =>
        c.id === challengeId ? { ...c, status: "claimed" as const } : c,
      ),
      wallet: {
        ...state.wallet,
        bonusBalance: state.wallet.bonusBalance + challenge.rewardBonus,
      },
      transactions: [newTransaction, ...state.transactions],
      notifications: [
        {
          id: genId("n"),
          userId: state.user?.id || "u1",
          type: "wallet" as const,
          title: "Challenge Reward Claimed! 🎁",
          body: `₹${challenge.rewardBonus} bonus credited for completing "${challenge.title}". +${challenge.rewardXp} XP also earned!`,
          isRead: false,
          createdAt: new Date().toISOString(),
          actionLabel: "View",
          actionView: "wallet" as ViewKey,
        },
        ...state.notifications,
      ],
    });

    // Play coin sound
    if (typeof window !== "undefined") {
      import("./sounds").then(({ playSound }) => playSound("coin")).catch(() => {});
    }
  },

  // ============ EDITABLE MATCH PRICING (admin) ============
  editableMatchCards: JSON.parse(JSON.stringify(GAMING_ADDA_CARDS)) as typeof GAMING_ADDA_CARDS,
  updateMatchPricing: (matchId, entryFee, perKill, prizePool) =>
    set((state) => ({
      editableMatchCards: state.editableMatchCards.map((card) => ({
        ...card,
        matches: card.matches.map((m) => {
          if (m.id !== matchId) return m;
          const calculatedPrize = prizePool ?? Math.round(entryFee * m.slotsTotal * 0.9);
          return { ...m, entryFee, perKill, prizePool: calculatedPrize };
        }),
      })),
    })),
  updateRoomCredentials: (matchId, roomId, roomPassword) =>
    set((state) => ({
      editableMatchCards: state.editableMatchCards.map((card) => ({
        ...card,
        matches: card.matches.map((m) =>
          m.id === matchId ? { ...m, roomId, roomPassword } : m,
        ),
      })),
    })),
  createNewMatch: (cardId, data) => {
    const state = get();
    const matchNumber = getNextMatchNumber(state.editableMatchCards);
    const newMatchId = `admin-${Date.now().toString(36)}`;
    const autoPrize = Math.round(data.entryFee * data.slotsTotal * 0.9);
    const prizePool = data.prizePool && data.prizePool > 0 ? data.prizePool : autoPrize;
    const startTime = data.startTime;

    // Find the game card to get game info
    const card = state.editableMatchCards.find((c) => c.id === cardId);
    if (!card) return;
    const game = state.games.find((g) => g.slug === card.gameSlug) || state.games[0];

    const newMatch = {
      id: newMatchId,
      matchNumber,
      title: data.matchName || `Match #${matchNumber}`,
      mode: data.mode as any,
      map: data.map,
      entryFee: data.entryFee,
      prizePool,
      perKill: data.perKill,
      slotsFilled: 0,
      slotsTotal: data.slotsTotal,
      startTime,
      status: "upcoming" as const,
      roomId: data.roomId,
      roomPassword: data.roomPassword,
    };

    // ── ALSO create a tournament entry so the match appears in the admin
    //    Tournaments tab (bidirectional sync with createTournament) ──
    const tournamentId = genId("t");
    const winnerCount = 3;
    const distribution = Array.from({ length: winnerCount }, (_, i) => {
      const rank = i + 1;
      const percentage = rank === 1 ? 0.5 : rank === 2 ? 0.25 : 0.12;
      return {
        rank,
        amount: Math.round((prizePool * percentage) / 10) * 10,
        percentage: Math.round(percentage * 100),
      };
    });
    const newTournament: Tournament = {
      id: tournamentId,
      name: data.matchName || `Match #${matchNumber}`,
      game: game.name,
      gameSlug: game.slug,
      gameCategoryId: game.id,
      gameIcon: game.iconUrl,
      gamePrimaryColor: game.primaryColor,
      description: `${data.matchName || `Match #${matchNumber}`} — ${game.name} · ${data.mode} · ${data.map}. ${data.slotsTotal} players compete for a prize pool of ₹${prizePool.toLocaleString("en-IN")}.`,
      rules: [
        `1. Entry fee ₹${data.entryFee} is non-refundable once the match starts.`,
        `2. Be online 10 minutes before the start time. Late joiners will be disqualified.`,
        `3. Room ID and password will be shared 5 minutes before start via in-app notification.`,
        `4. Use of hacks, mods, or third-party tools results in permanent ban + forfeit.`,
        `5. Per-kill reward ₹${data.perKill} credited to winning wallet after admin review.`,
        `6. Top ${winnerCount} players win prizes credited to winning wallet within 30 minutes.`,
      ].join("\n"),
      entryFee: data.entryFee,
      prizePool,
      commissionRate: 0.1,
      prizeDistribution: distribution,
      type: "single_elimination",
      maxParticipants: data.slotsTotal,
      currentParticipants: 0,
      winnerCount,
      status: "registration_open",
      startTime,
      endTime: new Date(new Date(startTime).getTime() + 3 * 3600 * 1000).toISOString(),
      registrationCloseTime: new Date(new Date(startTime).getTime() - 15 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
    };

    set({
      // Add the match to the game card
      editableMatchCards: state.editableMatchCards.map((c) =>
        c.id === cardId
          ? { ...c, matches: [...c.matches, newMatch], totalMatches: c.matches.length + 1 }
          : c,
      ),
      // ALSO add a tournament entry so it appears in admin Tournaments tab
      tournaments: [newTournament, ...state.tournaments],
      adminMetrics: {
        ...state.adminMetrics,
        activeTournaments: state.adminMetrics.activeTournaments + 1,
      },
    });
  },
  deleteMatch: (matchId) => {
    const state = get();
    set({
      editableMatchCards: state.editableMatchCards.map((card) => ({
        ...card,
        matches: card.matches.filter((m) => m.id !== matchId),
        totalMatches: card.matches.filter((m) => m.id !== matchId).length,
      })),
      joinedMatchIds: state.joinedMatchIds.filter((id) => id !== matchId),
    });
  },
    }),
    {
      name: "tournamenthub-store",
      version: 13,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        editableMatchCards: state.editableMatchCards,
        tournaments: state.tournaments,
        wallet: state.wallet,
        transactions: state.transactions,
        joinedMatchIds: state.joinedMatchIds,
        joinedTournamentIds: state.joinedTournamentIds,
        killSubmissions: state.killSubmissions,
        adminUsers: state.adminUsers,
        adminWithdrawals: state.adminWithdrawals,
        adminMetrics: state.adminMetrics,
        auditLogs: state.auditLogs,
        notifications: state.notifications,
        user: state.user,
        profileCustomization: state.profileCustomization,
        dailyChallenges: state.dailyChallenges,
        achievements: state.achievements,
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<AppState> | undefined;
        if (!persisted) return currentState;
        const freshCards = JSON.parse(JSON.stringify(GAMING_ADDA_CARDS)) as typeof GAMING_ADDA_CARDS;
        if (persisted.editableMatchCards) {
          persisted.editableMatchCards = persisted.editableMatchCards.map((card, idx) => {
            const freshCard = freshCards[idx];
            if (!freshCard) return card;
            // Build a map of persisted match data (joinedUsers, slotsFilled) by match ID
            const persistedMatchData = new Map<string, { joinedUsers?: any[]; slotsFilled?: number }>();
            card.matches.forEach((m) => {
              persistedMatchData.set(m.id, { joinedUsers: m.joinedUsers, slotsFilled: m.slotsFilled });
            });
            // Refresh mock matches with fresh start times, but preserve joinedUsers + slotsFilled
            const refreshedMockMatches = freshCard.matches.map((fm) => {
              const persisted = persistedMatchData.get(fm.id);
              if (persisted) {
                return {
                  ...fm,
                  slotsFilled: persisted.slotsFilled ?? fm.slotsFilled,
                  joinedUsers: persisted.joinedUsers ?? fm.joinedUsers,
                };
              }
              return fm;
            });
            // Keep admin-added matches
            const adminMatches = card.matches.filter(
              (m) => m.id.startsWith("admin-") || m.id.startsWith("tour-"),
            );
            return {
              ...card,
              matches: [...refreshedMockMatches, ...adminMatches],
              totalMatches: refreshedMockMatches.length + adminMatches.length,
            };
          });
        }
        return { ...currentState, ...persisted };
      },
    },
  ),
);
