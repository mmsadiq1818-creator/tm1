"use client";

import { create } from "zustand";
import type {
  Banner,
  NotificationItem,
  Tournament,
  Transaction,
  User,
  Wallet,
  ViewKey,
  NavParams,
  WithdrawRequest,
  GameCategory,
  FraudAlert,
  AuditLogEntry,
  PlatformSettings,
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
  COMPLETED_WINNERS,
  REVENUE_CHART_DATA,
  GLOBAL_LEADERBOARD,
  QUICK_ALERT_PRESETS,
  FRAUD_ALERTS,
  AUDIT_LOGS,
  PLATFORM_SETTINGS,
  ADMINS_LIST,
  REVENUE_BY_GAME,
} from "./mock-data";
import { genId, genReference } from "./utils";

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
  adminUsers: typeof ADMIN_USERS_LIST;
  adminWithdrawals: WithdrawRequest[];
  adminActivity: typeof ADMIN_ACTIVITY_FEED;
  revenueChart: typeof REVENUE_CHART_DATA;
  leaderboard: typeof GLOBAL_LEADERBOARD;
  completedWinners: typeof COMPLETED_WINNERS;
  quickAlertPresets: typeof QUICK_ALERT_PRESETS;

  // Admin actions
  approveWithdrawal: (id: string) => void;
  rejectWithdrawal: (id: string) => void;
  banUser: (userId: string) => void;
  unbanUser: (userId: string) => void;
  createTournament: (data: Partial<Tournament>) => void;
  cancelTournament: (tournamentId: string, reason: string) => void;
  declareTournamentResults: (tournamentId: string, rankings: { userId: string; userName: string; rank: number; prizeWon: number }[]) => { success: boolean; error?: string; creditedCount?: number };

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
  lastSlotUpdate: { tournamentId: string; current: number; max: number; timestamp: number } | null;
  recordSlotUpdate: (tournamentId: string, current: number, max: number) => void;
  simulateSlotJoin: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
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
    if (totalBalance < tournament.entryFee)
      return { success: false, error: "Insufficient balance. Add money to your wallet." };

    // Determine which wallet to debit (bonus first, then main)
    const bonusUsed = Math.min(tournament.entryFee, state.wallet.bonusBalance);
    const mainUsed = tournament.entryFee - bonusUsed;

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
        },
        ...state.notifications,
      ],
    });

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
        },
        ...state.notifications,
      ],
    });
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
    const newTransaction: Transaction = {
      id: genId("tx"),
      userId: "u1",
      walletId: "w1",
      type: "withdrawal",
      walletType,
      amount: -amount,
      balanceBefore,
      balanceAfter: balanceBefore - amount,
      status: "success",
      reference: genReference("TXN"),
      note: `Withdrawal to ${upiId} · ${accountName}`,
      createdAt: new Date().toISOString(),
    };
    set({
      wallet: {
        ...state.wallet,
        mainBalance:
          walletType === "main" ? state.wallet.mainBalance - amount : state.wallet.mainBalance,
        winningBalance:
          walletType === "winning"
            ? state.wallet.winningBalance - amount
            : state.wallet.winningBalance,
        totalWithdrawn: state.wallet.totalWithdrawn + amount,
      },
      transactions: [newTransaction, ...state.transactions],
      notifications: [
        {
          id: genId("n"),
          userId: "u1",
          type: "withdrawal",
          title: "Withdrawal Processed",
          body: `₹${amount.toLocaleString("en-IN")} will be credited to ${upiId} within 6 hours.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...state.notifications,
      ],
    });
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
  completedWinners: COMPLETED_WINNERS,
  quickAlertPresets: QUICK_ALERT_PRESETS,

  // ============ ADMIN ACTIONS ============
  approveWithdrawal: (id) =>
    set((state) => ({
      adminWithdrawals: state.adminWithdrawals.map((w) =>
        w.id === id ? { ...w, status: "completed" as const } : w,
      ),
      adminMetrics: {
        ...state.adminMetrics,
        pendingWithdrawals: Math.max(0, state.adminMetrics.pendingWithdrawals - 1),
        pendingWithdrawalsAmount: Math.max(
          0,
          state.adminMetrics.pendingWithdrawalsAmount -
            (state.adminWithdrawals.find((w) => w.id === id)?.amount || 0),
        ),
      },
    })),
  rejectWithdrawal: (id) =>
    set((state) => ({
      adminWithdrawals: state.adminWithdrawals.map((w) =>
        w.id === id ? { ...w, status: "rejected" as const } : w,
      ),
      adminMetrics: {
        ...state.adminMetrics,
        pendingWithdrawals: Math.max(0, state.adminMetrics.pendingWithdrawals - 1),
        pendingWithdrawalsAmount: Math.max(
          0,
          state.adminMetrics.pendingWithdrawalsAmount -
            (state.adminWithdrawals.find((w) => w.id === id)?.amount || 0),
        ),
      },
    })),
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
  createTournament: (data) =>
    set((state) => {
      const game = state.games.find((g) => g.slug === data.gameSlug) || state.games[0];
      const maxP = data.maxParticipants || 50;
      const entryFee = data.entryFee || 50;
      const prizePool = Math.round(entryFee * maxP * 0.9);
      const newTournament: Tournament = {
        id: genId("t"),
        name: data.name || "Untitled Tournament",
        game: game.name,
        gameSlug: game.slug,
        gameCategoryId: game.id,
        gameIcon: game.iconUrl,
        gamePrimaryColor: game.primaryColor,
        description: data.description || `${data.name} — ${game.name} tournament.`,
        rules: "Standard tournament rules apply. Be online 10 minutes before start.",
        entryFee,
        prizePool,
        commissionRate: 0.1,
        prizeDistribution: [
          { rank: 1, amount: Math.round(prizePool * 0.5), percentage: 50 },
          { rank: 2, amount: Math.round(prizePool * 0.25), percentage: 25 },
          { rank: 3, amount: Math.round(prizePool * 0.12), percentage: 12 },
          { rank: 4, amount: Math.round(prizePool * 0.06), percentage: 6 },
        ],
        type: data.type || "single_elimination",
        maxParticipants: maxP,
        currentParticipants: 0,
        winnerCount: 3,
        status: data.status || "registration_open",
        startTime: data.startTime || new Date(Date.now() + 3600 * 1000).toISOString(),
        endTime: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
        registrationCloseTime: new Date(Date.now() + 0.75 * 3600 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
      };
      return {
        tournaments: [newTournament, ...state.tournaments],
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
    if (rankings.length === 0)
      return { success: false, error: "Select at least one winner" };

    // Validate rankings: ranks should be 1, 2, 3, ... no duplicates
    const ranks = rankings.map((r) => r.rank);
    const uniqueRanks = new Set(ranks);
    if (uniqueRanks.size !== ranks.length)
      return { success: false, error: "Duplicate ranks detected" };

    // Validate prize amounts against tournament prize distribution
    for (const r of rankings) {
      const tier = tournament.prizeDistribution.find((p) => p.rank === r.rank);
      if (!tier) return { success: false, error: `No prize tier for rank ${r.rank}` };
      if (r.prizeWon !== tier.amount)
        return { success: false, error: `Prize for rank ${r.rank} should be ${tier.amount}` };
    }

    // Simulate atomic MongoDB session: credit all winners
    // If any one fails, the whole transaction would roll back.
    // Here we just apply all credits + create transactions + audit log in one set() call.
    const newTransactions = rankings.map((r) => {
      // Find wallet balance for this user (mock — for current user we use real state, others use mock balances)
      const isCurrentUser = r.userId === state.user?.id;
      const balanceBefore = isCurrentUser ? state.wallet.winningBalance : Math.floor(Math.random() * 5000);
      return {
        id: genId("tx"),
        userId: r.userId,
        walletId: `w-${r.userId}`,
        type: "prize" as const,
        walletType: "winning" as const,
        amount: r.prizeWon,
        balanceBefore,
        balanceAfter: balanceBefore + r.prizeWon,
        status: "success" as const,
        reference: genReference("TXN_PRIZE"),
        tournamentId,
        tournamentName: tournament.name,
        note: `Won Rank #${r.rank} in ${tournament.name}`,
        createdAt: new Date().toISOString(),
      };
    });

    // Update wallet if current user is among winners
    const currentUserWinning = rankings.find((r) => r.userId === state.user?.id);
    const newWinningBalance = currentUserWinning
      ? state.wallet.winningBalance + currentUserWinning.prizeWon
      : state.wallet.winningBalance;
    const newTotalWon = currentUserWinning
      ? state.wallet.totalWon + currentUserWinning.prizeWon
      : state.wallet.totalWon;

    set({
      tournaments: state.tournaments.map((t) =>
        t.id === tournamentId ? { ...t, status: "completed" as const } : t,
      ),
      transactions: [...newTransactions, ...state.transactions],
      wallet: currentUserWinning
        ? {
            ...state.wallet,
            winningBalance: newWinningBalance,
            totalWon: newTotalWon,
          }
        : state.wallet,
      adminMetrics: {
        ...state.adminMetrics,
        activeTournaments: Math.max(0, state.adminMetrics.activeTournaments - 1),
        completedTournaments: state.adminMetrics.completedTournaments + 1,
      },
      auditLogs: [
        {
          id: genId("al"),
          adminId: "a1",
          adminName: "TournamentHub Admin",
          action: "DECLARE_RESULTS",
          entity: "Tournament",
          entityId: tournamentId,
          summary: `Declared results for ${tournament.name}: ${rankings.length} winners credited · Total prizes: ₹${rankings.reduce((s, r) => s + r.prizeWon, 0)}`,
          ip: "13.232.45.12",
          createdAt: new Date().toISOString(),
        },
        ...state.auditLogs,
      ],
      notifications: currentUserWinning
        ? [
            {
              id: genId("n"),
              userId: state.user!.id,
              type: "wallet" as const,
              title: "Prize Credited! 🏆",
              body: `₹${currentUserWinning.prizeWon} added to your Winning Wallet for Rank #${currentUserWinning.rank} in ${tournament.name}.`,
              isRead: false,
              createdAt: new Date().toISOString(),
            },
            ...state.notifications,
          ]
        : state.notifications,
    });

    return { success: true, creditedCount: rankings.length };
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
  lastSlotUpdate: null,
  recordSlotUpdate: (tournamentId, current, max) =>
    set(() => ({
      lastSlotUpdate: {
        tournamentId,
        current,
        max,
        timestamp: Date.now(),
      },
    })),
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
      lastSlotUpdate: {
        tournamentId: target.id,
        current: newCount,
        max: target.maxParticipants,
        timestamp: Date.now(),
      },
    });
  },
}));
