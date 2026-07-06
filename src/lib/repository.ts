// =====================================================================
// TournamentHub Pro — Repository layer (PostgreSQL, transactional)
// =====================================================================
//
// This file exposes typed, ACID-safe operations for the critical flows:
//   - joinTournament
//   - joinMatch
//   - processDeposit
//   - processWithdrawal (request + approve + reject)
//   - distributePrize
//   - recordKillReward
//
// Every operation runs inside a SERIALIZABLE transaction with row-level
// locking (SELECT ... FOR UPDATE) on the wallet/tournament/match rows.
// Concurrent writers either block or hit a serialization failure that
// we retry with exponential backoff.
//
// All amounts are BigInt in PAISA. Use rupeesToPaisa/paisaToRupees from
// db.ts at the API boundary.
//
// These functions are PURE DB operations — they don't touch the Zustand
// store. The Zustand store currently drives the UI; when the API layer
// is wired up, swap store mutations for these functions.
// =====================================================================

import { db, runSerializableTx, lockWallet, lockTournament, lockMatch, lockWithdrawRequest, rupeesToPaisa, paisaToRupees, PAISA_PER_RUPEE } from "./db";
import type { TxClient } from "./db";
import type { Wallet, Tournament, GameMatch, WithdrawRequest, Transaction } from "@prisma/client";

// ---------------------------------------------------------------------
// Shared utilities
// ---------------------------------------------------------------------

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function genReference(prefix: string): string {
  return `${prefix}${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

// ---------------------------------------------------------------------
// Wallet debit — bonus → main → winning (per business rule)
// Returns the split amounts so callers can record separate transactions.
// ---------------------------------------------------------------------

interface WalletDebitSplit {
  bonusUsed: bigint;
  mainUsed: bigint;
  winningUsed: bigint;
  totalUsed: bigint;
}

function computeDebitSplit(wallet: Wallet, amount: bigint): WalletDebitSplit {
  // Per project rules: bonus first, then main, then winning.
  const bonusUsed = wallet.bonusBalance >= amount ? amount : wallet.bonusBalance;
  let remaining = amount - bonusUsed;
  const mainUsed = wallet.mainBalance >= remaining ? remaining : wallet.mainBalance;
  remaining -= mainUsed;
  const winningUsed = wallet.winningBalance >= remaining ? remaining : wallet.winningBalance;
  return {
    bonusUsed,
    mainUsed,
    winningUsed,
    totalUsed: bonusUsed + mainUsed + winningUsed,
  };
}

// ---------------------------------------------------------------------
// Record a transaction ledger entry
// ---------------------------------------------------------------------

async function recordTransaction(
  tx: TxClient,
  params: {
    userId: string;
    walletId: string;
    type: Transaction["type"];
    walletType: Transaction["walletType"];
    amount: bigint;
    balanceBefore: bigint;
    balanceAfter: bigint;
    status?: Transaction["status"];
    tournamentId?: string;
    tournamentName?: string;
    matchId?: string;
    note?: string;
  },
): Promise<Transaction> {
  return tx.transaction.create({
    data: {
      id: genId("tx"),
      userId: params.userId,
      walletId: params.walletId,
      type: params.type,
      walletType: params.walletType,
      amount: params.amount,
      balanceBefore: params.balanceBefore,
      balanceAfter: params.balanceAfter,
      status: params.status ?? "SUCCESS",
      reference: genReference("TXN"),
      tournamentId: params.tournamentId,
      tournamentName: params.tournamentName,
      matchId: params.matchId,
      note: params.note,
    },
  });
}

// =====================================================================
// 1. TOURNAMENT JOIN
// =====================================================================

export interface JoinTournamentResult {
  success: boolean;
  error?: string;
  transactionIds?: string[];
  tournamentName?: string;
}

export async function joinTournament(
  userId: string,
  tournamentId: string,
): Promise<JoinTournamentResult> {
  return runSerializableTx(async (tx) => {
    // 1. Lock + fetch tournament
    const tournament = await lockTournament(tx, tournamentId);
    if (!tournament) return { success: false, error: "Tournament not found" };
    if (tournament.status !== "REGISTRATION_OPEN")
      return { success: false, error: "Registration is not open" };
    if (tournament.currentParticipants >= tournament.maxParticipants)
      return { success: false, error: "Tournament is full" };

    // 2. Lock + fetch wallet
    const wallet = await lockWallet(tx, userId);
    if (!wallet) return { success: false, error: "Wallet not found" };
    if (wallet.isFrozen) return { success: false, error: "Wallet is frozen" };

    // 3. Check for existing join (unique constraint also enforces this)
    const existing = await tx.tournamentParticipant.findUnique({
      where: { tournamentId_userId: { tournamentId, userId } },
    });
    if (existing) return { success: false, error: "You're already registered" };

    // 4. Check + compute wallet split
    const entryFee = tournament.entryFee;
    const totalAvailable = wallet.bonusBalance + wallet.mainBalance + wallet.winningBalance;
    if (totalAvailable < entryFee)
      return { success: false, error: "Insufficient balance. Add money to your wallet." };

    const split = computeDebitSplit(wallet, entryFee);

    // 5. Debit wallet
    const updatedWallet = await tx.wallet.update({
      where: { userId },
      data: {
        bonusBalance: wallet.bonusBalance - split.bonusUsed,
        mainBalance: wallet.mainBalance - split.mainUsed,
        winningBalance: wallet.winningBalance - split.winningUsed,
      },
    });

    // 6. Record transactions (one per wallet type used)
    const transactionIds: string[] = [];
    if (split.bonusUsed > 0n) {
      const t = await recordTransaction(tx, {
        userId, walletId: wallet.id, type: "ENTRY_FEE", walletType: "BONUS",
        amount: -split.bonusUsed,
        balanceBefore: wallet.bonusBalance,
        balanceAfter: wallet.bonusBalance - split.bonusUsed,
        tournamentId, tournamentName: tournament.name,
        note: `Entry fee for ${tournament.name} (bonus wallet)`,
      });
      transactionIds.push(t.id);
    }
    if (split.mainUsed > 0n) {
      const t = await recordTransaction(tx, {
        userId, walletId: wallet.id, type: "ENTRY_FEE", walletType: "MAIN",
        amount: -split.mainUsed,
        balanceBefore: wallet.mainBalance,
        balanceAfter: wallet.mainBalance - split.mainUsed,
        tournamentId, tournamentName: tournament.name,
        note: `Entry fee for ${tournament.name}`,
      });
      transactionIds.push(t.id);
    }
    if (split.winningUsed > 0n) {
      const t = await recordTransaction(tx, {
        userId, walletId: wallet.id, type: "ENTRY_FEE", walletType: "WINNING",
        amount: -split.winningUsed,
        balanceBefore: wallet.winningBalance,
        balanceAfter: wallet.winningBalance - split.winningUsed,
        tournamentId, tournamentName: tournament.name,
        note: `Entry fee for ${tournament.name} (winning wallet)`,
      });
      transactionIds.push(t.id);
    }

    // 7. Create participant row (snapshot of debit split for refund support)
    await tx.tournamentParticipant.create({
      data: {
        tournamentId, userId,
        bonusUsed: split.bonusUsed,
        mainUsed: split.mainUsed,
        winningUsed: split.winningUsed,
      },
    });

    // 8. Increment tournament participant count (close registration if full)
    const newCount = tournament.currentParticipants + 1;
    await tx.tournament.update({
      where: { id: tournamentId },
      data: {
        currentParticipants: newCount,
        status: newCount >= tournament.maxParticipants ? "REGISTRATION_CLOSED" : tournament.status,
      },
    });

    // 9. Increment user's tournamentsPlayed
    await tx.user.update({
      where: { id: userId },
      data: { tournamentsPlayed: { increment: 1 } },
    });

    return { success: true, transactionIds, tournamentName: tournament.name };
  });
}

// =====================================================================
// 2. MATCH JOIN (Gaming Adda matches)
// =====================================================================

export interface JoinMatchResult {
  success: boolean;
  error?: string;
  transactionId?: string;
  matchTitle?: string;
}

export async function joinMatch(
  userId: string,
  matchId: string,
): Promise<JoinMatchResult> {
  return runSerializableTx(async (tx) => {
    const match = await lockMatch(tx, matchId);
    if (!match) return { success: false, error: "Match not found" };
    if (match.status !== "UPCOMING")
      return { success: false, error: "Match is not open for registration" };
    if (match.slotsFilled >= match.slotsTotal)
      return { success: false, error: "Match is full" };

    const wallet = await lockWallet(tx, userId);
    if (!wallet) return { success: false, error: "Wallet not found" };
    if (wallet.isFrozen) return { success: false, error: "Wallet is frozen" };

    // Check existing join
    const existing = await tx.matchParticipant.findUnique({
      where: { matchId_userId: { matchId, userId } },
    });
    if (existing) return { success: false, error: "You've already joined this match" };

    const entryFee = match.entryFee;
    const totalAvailable = wallet.bonusBalance + wallet.mainBalance + wallet.winningBalance;
    if (totalAvailable < entryFee)
      return { success: false, error: "Insufficient balance. Add money to your wallet." };

    const split = computeDebitSplit(wallet, entryFee);

    // Debit wallet
    await tx.wallet.update({
      where: { userId },
      data: {
        bonusBalance: wallet.bonusBalance - split.bonusUsed,
        mainBalance: wallet.mainBalance - split.mainUsed,
        winningBalance: wallet.winningBalance - split.winningUsed,
      },
    });

    // Record transaction (single ledger entry, primary wallet = first non-zero)
    let txRecord: Transaction | null = null;
    if (split.bonusUsed > 0n) {
      txRecord = await recordTransaction(tx, {
        userId, walletId: wallet.id, type: "ENTRY_FEE", walletType: "BONUS",
        amount: -split.bonusUsed,
        balanceBefore: wallet.bonusBalance,
        balanceAfter: wallet.bonusBalance - split.bonusUsed,
        matchId, note: `Entry fee for ${match.title} (bonus wallet)`,
      });
    } else if (split.mainUsed > 0n) {
      txRecord = await recordTransaction(tx, {
        userId, walletId: wallet.id, type: "ENTRY_FEE", walletType: "MAIN",
        amount: -split.mainUsed,
        balanceBefore: wallet.mainBalance,
        balanceAfter: wallet.mainBalance - split.mainUsed,
        matchId, note: `Entry fee for ${match.title}`,
      });
    } else if (split.winningUsed > 0n) {
      txRecord = await recordTransaction(tx, {
        userId, walletId: wallet.id, type: "ENTRY_FEE", walletType: "WINNING",
        amount: -split.winningUsed,
        balanceBefore: wallet.winningBalance,
        balanceAfter: wallet.winningBalance - split.winningUsed,
        matchId, note: `Entry fee for ${match.title} (winning wallet)`,
      });
    }

    // Create participant
    await tx.matchParticipant.create({
      data: {
        matchId, userId,
      },
    });

    // Increment slots
    await tx.gameMatch.update({
      where: { id: matchId },
      data: { slotsFilled: { increment: 1 } },
    });

    return { success: true, transactionId: txRecord?.id, matchTitle: match.title };
  });
}

// =====================================================================
// 3. DEPOSIT (mock / payment-gateway)
// =====================================================================

export interface DepositResult {
  success: boolean;
  error?: string;
  transactionId?: string;
  newBalance?: number; // rupees (main wallet)
}

export async function processDeposit(
  userId: string,
  amountRupees: number,
  note?: string,
): Promise<DepositResult> {
  const amount = rupeesToPaisa(amountRupees);
  if (amount <= 0n) return { success: false, error: "Amount must be positive" };

  return runSerializableTx(async (tx) => {
    const wallet = await lockWallet(tx, userId);
    if (!wallet) return { success: false, error: "Wallet not found" };
    if (wallet.isFrozen) return { success: false, error: "Wallet is frozen" };

    const balanceBefore = wallet.mainBalance;
    const balanceAfter = balanceBefore + amount;

    await tx.wallet.update({
      where: { userId },
      data: {
        mainBalance: balanceAfter,
        totalDeposited: { increment: amount },
      },
    });

    const t = await recordTransaction(tx, {
      userId, walletId: wallet.id, type: "DEPOSIT", walletType: "MAIN",
      amount,
      balanceBefore, balanceAfter,
      note: note ?? "Deposit via UPI",
    });

    return { success: true, transactionId: t.id, newBalance: paisaToRupees(balanceAfter) };
  });
}

// =====================================================================
// 4. WITHDRAWAL — request + approve + reject
// =====================================================================

export interface WithdrawalRequestResult {
  success: boolean;
  error?: string;
  requestId?: string;
  transactionId?: string; // held-amount txn
}

/**
 * Step 1 — User requests a withdrawal. We immediately debit the wallet
 * and create a PENDING transaction so the funds are "held". If the
 * admin rejects, we reverse it.
 */
export async function requestWithdrawal(
  userId: string,
  amountRupees: number,
  walletType: "MAIN" | "BONUS" | "WINNING",
  upiId: string,
  accountName: string,
): Promise<WithdrawalRequestResult> {
  const amount = rupeesToPaisa(amountRupees);
  if (amount <= 0n) return { success: false, error: "Amount must be positive" };

  return runSerializableTx(async (tx) => {
    const wallet = await lockWallet(tx, userId);
    if (!wallet) return { success: false, error: "Wallet not found" };
    if (wallet.isFrozen) return { success: false, error: "Wallet is frozen" };

    // Check balance in the requested wallet type
    const available =
      walletType === "MAIN" ? wallet.mainBalance :
      walletType === "BONUS" ? wallet.bonusBalance :
      wallet.winningBalance;
    if (available < amount) return { success: false, error: "Insufficient balance in selected wallet" };

    // Debit immediately (held)
    const balanceBefore = available;
    const balanceAfter = available - amount;

    await tx.wallet.update({
      where: { userId },
      data:
        walletType === "MAIN"
          ? { mainBalance: balanceAfter, totalWithdrawn: { increment: amount } }
          : walletType === "BONUS"
          ? { bonusBalance: balanceAfter }
          : { winningBalance: balanceAfter },
    });

    // Record PENDING transaction
    const t = await recordTransaction(tx, {
      userId, walletId: wallet.id, type: "WITHDRAWAL", walletType,
      amount: -amount,
      balanceBefore, balanceAfter,
      status: "PENDING",
      note: `Withdrawal request to ${upiId} (${accountName})`,
    });

    // Create the withdraw request row, linked to the held txn
    const req = await tx.withdrawRequest.create({
      data: {
        userId, amount, walletType, upiId, accountName,
        status: "PENDING",
        transactionId: t.id,
      },
    });

    return { success: true, requestId: req.id, transactionId: t.id };
  });
}

/**
 * Step 2a — Admin approves. Marks txn SUCCESS, request COMPLETED.
 */
export async function approveWithdrawal(
  requestId: string,
  adminId: string,
): Promise<WithdrawalRequestResult> {
  return runSerializableTx(async (tx) => {
    const req = await lockWithdrawRequest(tx, requestId);
    if (!req) return { success: false, error: "Withdrawal request not found" };
    if (req.status !== "PENDING" && req.status !== "APPROVED" && req.status !== "PROCESSING")
      return { success: false, error: `Cannot approve request in status ${req.status}` };

    await tx.withdrawRequest.update({
      where: { id: requestId },
      data: {
        status: "COMPLETED",
        reviewedAt: new Date(),
        reviewedBy: adminId,
      },
    });

    if (req.transactionId) {
      await tx.transaction.update({
        where: { id: req.transactionId },
        data: { status: "SUCCESS" },
      });
    }

    return { success: true, requestId: req.id, transactionId: req.transactionId ?? undefined };
  });
}

/**
 * Step 2b — Admin rejects. Reverses the held amount back to the wallet.
 */
export async function rejectWithdrawal(
  requestId: string,
  adminId: string,
  adminNote?: string,
): Promise<WithdrawalRequestResult> {
  return runSerializableTx(async (tx) => {
    const req = await lockWithdrawRequest(tx, requestId);
    if (!req) return { success: false, error: "Withdrawal request not found" };
    if (req.status === "COMPLETED" || req.status === "REJECTED")
      return { success: false, error: `Cannot reject request in status ${req.status}` };

    const wallet = await lockWallet(tx, req.userId);
    if (!wallet) return { success: false, error: "Wallet not found" };

    // Reverse the held debit
    const field =
      req.walletType === "MAIN" ? "mainBalance" :
      req.walletType === "BONUS" ? "bonusBalance" :
      "winningBalance";
    const balanceBefore =
      req.walletType === "MAIN" ? wallet.mainBalance :
      req.walletType === "BONUS" ? wallet.bonusBalance :
      wallet.winningBalance;
    const balanceAfter = balanceBefore + req.amount;

    await tx.wallet.update({
      where: { userId: req.userId },
      data: {
        [field]: balanceAfter,
        totalWithdrawn: req.walletType === "MAIN" ? { decrement: req.amount } : undefined,
      } as any,
    });

    // Reverse the held txn (mark REVERSED) + create refund txn
    if (req.transactionId) {
      await tx.transaction.update({
        where: { id: req.transactionId },
        data: { status: "REVERSED" },
      });
      await recordTransaction(tx, {
        userId: req.userId, walletId: wallet.id,
        type: "REFUND", walletType: req.walletType,
        amount: req.amount,
        balanceBefore, balanceAfter,
        note: `Withdrawal request ${req.id} rejected${adminNote ? `: ${adminNote}` : ""}`,
      });
    }

    await tx.withdrawRequest.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        reviewedAt: new Date(),
        reviewedBy: adminId,
        adminNote,
      },
    });

    return { success: true, requestId: req.id };
  });
}

// =====================================================================
// 5. PRIZE DISTRIBUTION
// =====================================================================

export interface PrizeDistribution {
  userId: string;
  amountRupees: number;
  rank: number;
}

export interface DistributePrizeResult {
  success: boolean;
  error?: string;
  distributedCount?: number;
}

/**
 * Distribute prizes to N winners for a tournament.
 * Each winner gets a credit to their WINNING wallet + a PRIZE txn.
 * Tournament is marked COMPLETED atomically.
 *
 * This is the hottest write path — all N updates happen in one txn so
 * either all winners get paid or none do.
 */
export async function distributePrizes(
  tournamentId: string,
  winners: PrizeDistribution[],
): Promise<DistributePrizeResult> {
  if (winners.length === 0) return { success: false, error: "No winners provided" };

  return runSerializableTx(async (tx) => {
    const tournament = await lockTournament(tx, tournamentId);
    if (!tournament) return { success: false, error: "Tournament not found" };
    if (tournament.status === "COMPLETED")
      return { success: false, error: "Tournament already completed" };
    if (tournament.status !== "LIVE" && tournament.status !== "REGISTRATION_CLOSED")
      return { success: false, error: `Cannot distribute prizes for tournament in ${tournament.status} status` };

    // Lock all winner wallets in deterministic id order to avoid deadlocks
    const sortedWinners = [...winners].sort((a, b) => a.userId.localeCompare(b.userId));
    for (const w of sortedWinners) {
      await lockWallet(tx, w.userId);
    }

    let distributed = 0;
    for (const w of sortedWinners) {
      const wallet = await tx.wallet.findUnique({ where: { userId: w.userId } });
      if (!wallet) continue;

      const amount = rupeesToPaisa(w.amountRupees);
      const balanceBefore = wallet.winningBalance;
      const balanceAfter = balanceBefore + amount;

      await tx.wallet.update({
        where: { userId: w.userId },
        data: {
          winningBalance: balanceAfter,
          totalWon: { increment: amount },
        },
      });

      await recordTransaction(tx, {
        userId: w.userId, walletId: wallet.id,
        type: "PRIZE", walletType: "WINNING",
        amount, balanceBefore, balanceAfter,
        tournamentId, tournamentName: tournament.name,
        note: `Prize for rank #${w.rank} in ${tournament.name}`,
      });

      // Increment user's wins if rank 1
      if (w.rank === 1) {
        await tx.user.update({
          where: { id: w.userId },
          data: {
            tournamentsWon: { increment: 1 },
            totalEarnings: { increment: amount },
          },
        });
      } else {
        await tx.user.update({
          where: { id: w.userId },
          data: { totalEarnings: { increment: amount } },
        });
      }

      distributed++;
    }

    // Mark tournament COMPLETED with winner count
    await tx.tournament.update({
      where: { id: tournamentId },
      data: {
        status: "COMPLETED",
        winnerCount: winners.length,
      },
    });

    return { success: true, distributedCount: distributed };
  }, { timeoutMs: 30000 }); // longer timeout for batch operation
}

// =====================================================================
// 6. KILL REWARD (admin records kills for a participant)
// =====================================================================

export interface KillRewardResult {
  success: boolean;
  error?: string;
  transactionId?: string;
  totalCredited?: number; // rupees
}

/**
 * Admin records `kills` for a tournament participant. Computes the reward
 * (kills × perKill) and credits the winning wallet. Idempotent — calling
 * again with the same kill count does NOT re-credit.
 */
export async function recordKillReward(
  tournamentId: string,
  userId: string,
  kills: number,
  perKillRupees: number,
): Promise<KillRewardResult> {
  if (kills < 0) return { success: false, error: "Kills cannot be negative" };

  return runSerializableTx(async (tx) => {
    const tournament = await lockTournament(tx, tournamentId);
    if (!tournament) return { success: false, error: "Tournament not found" };

    // Find the participant
    const participant = await tx.tournamentParticipant.findUnique({
      where: { tournamentId_userId: { tournamentId, userId } },
    });
    if (!participant) return { success: false, error: "User did not participate in this tournament" };

    // Idempotency: only credit the delta between new kills and already-recorded kills
    const deltaKills = kills - participant.kills;
    if (deltaKills <= 0) {
      return { success: true, transactionId: undefined, totalCredited: 0 };
    }

    const rewardAmount = rupeesToPaisa(deltaKills * perKillRupees);

    const wallet = await lockWallet(tx, userId);
    if (!wallet) return { success: false, error: "Wallet not found" };

    const balanceBefore = wallet.winningBalance;
    const balanceAfter = balanceBefore + rewardAmount;

    await tx.wallet.update({
      where: { userId },
      data: {
        winningBalance: balanceAfter,
        totalWon: { increment: rewardAmount },
      },
    });

    const t = await recordTransaction(tx, {
      userId, walletId: wallet.id,
      type: "KILL_REWARD", walletType: "WINNING",
      amount: rewardAmount,
      balanceBefore, balanceAfter,
      tournamentId, tournamentName: tournament.name,
      note: `Kill reward for ${deltaKills} kills in ${tournament.name}`,
    });

    // Update participant's kill count + reward total
    await tx.tournamentParticipant.update({
      where: { id: participant.id },
      data: {
        kills,
        killReward: { increment: rewardAmount },
      },
    });

    // Update user earnings
    await tx.user.update({
      where: { id: userId },
      data: { totalEarnings: { increment: rewardAmount } },
    });

    return {
      success: true,
      transactionId: t.id,
      totalCredited: paisaToRupees(rewardAmount),
    };
  });
}

// =====================================================================
// 7. ADMIN CREDIT/DEBIT (wallet adjustment by admin)
// =====================================================================

export interface AdminAdjustResult {
  success: boolean;
  error?: string;
  transactionId?: string;
}

export async function adminAdjustWallet(
  userId: string,
  amountRupees: number,
  direction: "credit" | "debit",
  walletType: "MAIN" | "BONUS" | "WINNING",
  note: string,
  adminId: string,
): Promise<AdminAdjustResult> {
  const amount = rupeesToPaisa(amountRupees);
  if (amount <= 0n) return { success: false, error: "Amount must be positive" };

  return runSerializableTx(async (tx) => {
    const wallet = await lockWallet(tx, userId);
    if (!wallet) return { success: false, error: "Wallet not found" };

    const field =
      walletType === "MAIN" ? "mainBalance" :
      walletType === "BONUS" ? "bonusBalance" :
      "winningBalance";
    const balanceBefore =
      walletType === "MAIN" ? wallet.mainBalance :
      walletType === "BONUS" ? wallet.bonusBalance :
      wallet.winningBalance;

    if (direction === "debit" && balanceBefore < amount)
      return { success: false, error: "Insufficient balance" };

    const signedAmount = direction === "credit" ? amount : -amount;
    const balanceAfter = balanceBefore + signedAmount;

    await tx.wallet.update({
      where: { userId },
      data: { [field]: balanceAfter } as any,
    });

    const t = await recordTransaction(tx, {
      userId, walletId: wallet.id,
      type: direction === "credit" ? "ADMIN_CREDIT" : "ADMIN_DEBIT",
      walletType,
      amount: signedAmount,
      balanceBefore, balanceAfter,
      note: `${direction === "credit" ? "Admin credit" : "Admin debit"}: ${note}`,
    });

    return { success: true, transactionId: t.id };
  });
}

// =====================================================================
// 8. PAGINATED QUERIES (cursor-based — prevents OFFSET blow-up)
// =====================================================================

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export async function paginateTransactions(
  userId: string,
  cursor?: string,
  limit = 20,
): Promise<Page<Transaction>> {
  const items = await db.transaction.findMany({
    where: {
      userId,
      ...(cursor ? { id: { lt: cursor } } : {}),
    },
    orderBy: { id: "desc" }, // ids are cuid, monotonically sortable
    take: limit + 1,
  });

  const hasMore = items.length > limit;
  const sliced = hasMore ? items.slice(0, limit) : items;
  return {
    items: sliced,
    nextCursor: sliced.length > 0 ? sliced[sliced.length - 1].id : null,
    hasMore,
  };
}

export async function paginateNotifications(
  userId: string,
  cursor?: string,
  limit = 20,
) {
  const items = await db.notification.findMany({
    where: {
      userId,
      ...(cursor ? { id: { lt: cursor } } : {}),
    },
    orderBy: { id: "desc" },
    take: limit + 1,
  });
  const hasMore = items.length > limit;
  const sliced = hasMore ? items.slice(0, limit) : items;
  return {
    items: sliced,
    nextCursor: sliced.length > 0 ? sliced[sliced.length - 1].id : null,
    hasMore,
  };
}

// =====================================================================
// 9. LEADERBOARD — fast global read using indexed rank column
// =====================================================================

export async function getTopLeaderboard(limit = 50) {
  return db.leaderboardEntry.findMany({
    where: { rank: { not: null } },
    orderBy: { rank: "asc" },
    take: limit,
  });
}

export async function getUserRank(userId: string) {
  return db.leaderboardEntry.findUnique({
    where: { userId },
    select: { rank: true, score: true, totalPrizesWon: true, wins: true, losses: true },
  });
}
