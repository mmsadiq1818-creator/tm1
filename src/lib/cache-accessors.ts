// =====================================================================
// TournamentHub Pro — Cached data accessors
// =====================================================================
//
// High-level functions that wrap the cache-aside pattern around
// PostgreSQL reads. These are the ONLY functions the API routes should
// call to read cached data.
//
// Each function:
//   1. Tries Redis first (via cacheAside)
//   2. On miss, reads from PostgreSQL via Prisma
//   3. Caches the result with the entity's configured TTL
//   4. On Redis failure, falls back to PostgreSQL transparently
//
// Cached entities (per spec):
//   - Leaderboard (60s TTL)
//   - Match list (60s)
//   - Tournament list (60s)
//   - Platform settings (1h)
//   - Game list (24h)
//   - Banner list (10m)
//
// NOT cached (per spec) — always read directly from PostgreSQL:
//   - Wallet balances, transactions, ledger, deposits, withdrawals
//   - Payment status, auth state, JWT, OTP
// =====================================================================

import { db } from "./db";
import { cacheAside } from "./cache";
import { paisaToRupees } from "./db";

// ---------------------------------------------------------------------
// Leaderboard (cached, TTL: 60s)
// ---------------------------------------------------------------------

export interface CachedLeaderboardEntry {
  userId: string;
  name: string;
  avatar?: string | null;
  score: number;
  rank: number;
  wins: number;
  losses: number;
  totalPrizesWon: number; // rupees
  isCurrentUser?: boolean;
}

export async function getLeaderboardCached(
  limit: number = 50,
  currentUserId?: string,
): Promise<CachedLeaderboardEntry[]> {
  return cacheAside(
    "leaderboard",
    `global:top${limit}`,
    async () => {
      const entries = await db.leaderboardEntry.findMany({
        where: { rank: { not: null } },
        orderBy: { rank: "asc" },
        take: limit,
      });

      return entries.map((e) => ({
        userId: e.userId,
        name: e.name,
        avatar: e.avatar,
        score: e.score,
        rank: e.rank ?? 0,
        wins: e.wins,
        losses: e.losses,
        totalPrizesWon: paisaToRupees(e.totalPrizesWon),
        isCurrentUser: e.userId === currentUserId,
      }));
    },
  );
}

// ---------------------------------------------------------------------
// Tournament list (cached, TTL: 60s)
// ---------------------------------------------------------------------

export interface CachedTournament {
  id: string;
  name: string;
  game: string;
  gameSlug: string;
  gameIcon: string;
  gamePrimaryColor: string;
  entryFee: number; // rupees
  prizePool: number; // rupees
  maxParticipants: number;
  currentParticipants: number;
  status: string;
  startTime: string;
}

export async function getTournamentsCached(
  filter?: { status?: string; gameSlug?: string },
): Promise<CachedTournament[]> {
  const cacheKey = `list:${filter?.status ?? "all"}:${filter?.gameSlug ?? "all"}`;

  return cacheAside(
    "tournaments",
    cacheKey,
    async () => {
      const tournaments = await db.tournament.findMany({
        where: {
          ...(filter?.status ? { status: filter.status as any } : {}),
          ...(filter?.gameSlug ? { gameSlug: filter.gameSlug } : {}),
        },
        orderBy: { startTime: "asc" },
        take: 100,
      });

      return tournaments.map((t) => ({
        id: t.id,
        name: t.name,
        game: t.game,
        gameSlug: t.gameSlug,
        gameIcon: t.gameIcon,
        gamePrimaryColor: t.gamePrimaryColor,
        entryFee: paisaToRupees(t.entryFee),
        prizePool: paisaToRupees(t.prizePool),
        maxParticipants: t.maxParticipants,
        currentParticipants: t.currentParticipants,
        status: t.status,
        startTime: t.startTime.toISOString(),
      }));
    },
  );
}

// ---------------------------------------------------------------------
// Match list (cached, TTL: 60s)
// ---------------------------------------------------------------------

export interface CachedMatch {
  id: string;
  title: string;
  mode: string;
  map: string;
  entryFee: number; // rupees
  prizePool: number; // rupees
  perKill: number; // rupees
  slotsFilled: number;
  slotsTotal: number;
  startTime: string;
  status: string;
}

export async function getMatchesCached(
  filter?: { status?: string; mode?: string },
): Promise<CachedMatch[]> {
  const cacheKey = `list:${filter?.status ?? "all"}:${filter?.mode ?? "all"}`;

  return cacheAside(
    "matches",
    cacheKey,
    async () => {
      const matches = await db.gameMatch.findMany({
        where: {
          ...(filter?.status ? { status: filter.status as any } : {}),
          ...(filter?.mode ? { mode: filter.mode } : {}),
        },
        orderBy: { startTime: "asc" },
        take: 100,
      });

      return matches.map((m) => ({
        id: m.id,
        title: m.title,
        mode: m.mode,
        map: m.map,
        entryFee: paisaToRupees(m.entryFee),
        prizePool: paisaToRupees(m.prizePool),
        perKill: paisaToRupees(m.perKill),
        slotsFilled: m.slotsFilled,
        slotsTotal: m.slotsTotal,
        startTime: m.startTime.toISOString(),
        status: m.status,
      }));
    },
  );
}

// ---------------------------------------------------------------------
// Platform settings (cached, TTL: 1 hour)
// ---------------------------------------------------------------------

export interface CachedPlatformSettings {
  defaultCommissionRate: number;
  minDeposit: number; // rupees
  maxDeposit: number;
  minWithdrawal: number;
  maxWithdrawalDaily: number;
  referralBonusAmount: number;
  autoApproveWithdrawalLimit: number;
  payoutMock: boolean;
}

export async function getPlatformSettingsCached(): Promise<CachedPlatformSettings | null> {
  return cacheAside(
    "platform_settings",
    "singleton",
    async () => {
      const settings = await db.platformSettings.findUnique({
        where: { id: "singleton" },
      });
      if (!settings) return null;

      return {
        defaultCommissionRate: Number(settings.defaultCommissionRate),
        minDeposit: paisaToRupees(settings.minDeposit),
        maxDeposit: paisaToRupees(settings.maxDeposit),
        minWithdrawal: paisaToRupees(settings.minWithdrawal),
        maxWithdrawalDaily: paisaToRupees(settings.maxWithdrawalDaily),
        referralBonusAmount: paisaToRupees(settings.referralBonusAmount),
        autoApproveWithdrawalLimit: paisaToRupees(settings.autoApproveWithdrawalLimit),
        payoutMock: settings.payoutMock,
      };
    },
  );
}

// ---------------------------------------------------------------------
// Game list (cached, TTL: 24 hours)
// ---------------------------------------------------------------------

export interface CachedGame {
  id: string;
  name: string;
  slug: string;
  category: string;
  iconUrl: string;
  primaryColor: string;
  accentColor: string;
  isActive: boolean;
  isFeatured: boolean;
  totalTournaments: number;
  activeTournaments: number;
  sortOrder: number;
  platform: string;
}

export async function getGamesCached(
  filter?: { activeOnly?: boolean; featuredOnly?: boolean },
): Promise<CachedGame[]> {
  const cacheKey = `list:${filter?.activeOnly ? "active" : "all"}:${filter?.featuredOnly ? "featured" : "all"}`;

  return cacheAside(
    "games",
    cacheKey,
    async () => {
      const games = await db.gameCategory.findMany({
        where: {
          ...(filter?.activeOnly ? { isActive: true } : {}),
          ...(filter?.featuredOnly ? { isFeatured: true } : {}),
        },
        orderBy: { sortOrder: "asc" },
      });

      return games.map((g) => ({
        id: g.id,
        name: g.name,
        slug: g.slug,
        category: g.category,
        iconUrl: g.iconUrl,
        primaryColor: g.primaryColor,
        accentColor: g.accentColor,
        isActive: g.isActive,
        isFeatured: g.isFeatured,
        totalTournaments: g.totalTournaments,
        activeTournaments: g.activeTournaments,
        sortOrder: g.sortOrder,
        platform: g.platform,
      }));
    },
  );
}

// ---------------------------------------------------------------------
// Banner list (cached, TTL: 10 minutes)
// ---------------------------------------------------------------------

export interface CachedBanner {
  id: string;
  type: string;
  title: string;
  subtitle?: string | null;
  message?: string | null;
  ctaText?: string | null;
  ctaAction?: string | null;
  targetScreen: string;
  targetRole: string;
  isDismissible: boolean;
  isActive: boolean;
  priority: number;
  expiresAt?: string | null;
  createdAt: string;
}

export async function getBannersCached(
  targetScreen?: string,
): Promise<CachedBanner[]> {
  const cacheKey = `active:${targetScreen ?? "all"}`;

  return cacheAside(
    "banners",
    cacheKey,
    async () => {
      const now = new Date();
      // CRITICAL FIX: Use AND array instead of two OR keys (second overwrote first)
      const banners = await db.banner.findMany({
        where: {
          isActive: true,
          AND: [
            // Screen filter (if specified)
            ...(targetScreen ? [{
              OR: [
                { targetScreen: "ALL" as const },
                { targetScreen: targetScreen as any },
              ],
            }] : []),
            // Expiry filter (not expired)
            {
              OR: [
                { expiresAt: null },
                { expiresAt: { gt: now } },
              ],
            },
          ],
        },
        orderBy: { priority: "desc" },
        take: 10,
      });

      return banners.map((b) => ({
        id: b.id,
        type: b.type,
        title: b.title,
        subtitle: b.subtitle,
        message: b.message,
        ctaText: b.ctaText,
        ctaAction: b.ctaAction,
        targetScreen: b.targetScreen,
        targetRole: b.targetRole,
        isDismissible: b.isDismissible,
        isActive: b.isActive,
        priority: b.priority,
        expiresAt: b.expiresAt?.toISOString() ?? null,
        createdAt: b.createdAt.toISOString(),
      }));
    },
  );
}

// ---------------------------------------------------------------------
// NOT CACHED — direct PostgreSQL reads for financial / auth data
// ---------------------------------------------------------------------
//
// These functions intentionally bypass the cache per spec.
// They're defined here so there's a single import surface for all
// data access — callers can see at a glance which reads are cached.
// ---------------------------------------------------------------------

/**
 * Get wallet balance — ALWAYS reads from PostgreSQL (never cached).
 * Wallet balances change on every financial operation and must be
 * 100% accurate at all times.
 */
export async function getWalletBalanceDirect(userId: string) {
  return db.walletV2.findUnique({ where: { userId } });
}

/**
 * Get wallet ledger — ALWAYS reads from PostgreSQL (never cached).
 * Financial history must be real-time and accurate.
 */
export async function getWalletLedgerDirect(userId: string, limit = 20) {
  return db.walletLedger.findMany({
    where: { userId },
    orderBy: { id: "desc" },
    take: limit,
  });
}

/**
 * Get withdrawal — ALWAYS reads from PostgreSQL (never cached).
 * Withdrawal status affects held coins and must be real-time.
 */
export async function getWithdrawalDirect(withdrawalId: string) {
  return db.withdrawal.findUnique({ where: { id: withdrawalId } });
}
