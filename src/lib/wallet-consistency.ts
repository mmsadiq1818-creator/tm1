// =====================================================================
// TournamentHub Pro — Wallet consistency verifier
// =====================================================================
//
// Verifies that every wallet's balances are internally consistent with
// its ledger history. Run this as a scheduled job (e.g. every hour) or
// on-demand from an admin dashboard.
//
// Invariants checked:
//   1. availableCoins >= 0 (also enforced by DB CHECK)
//   2. heldCoins >= 0 (also enforced by DB CHECK)
//   3. The sum of all ledger entries' amounts equals the current
//      (availableCoins + heldCoins) — i.e. no coins were created or
//      destroyed outside the ledger.
//   4. The latest ledger entry's availableAfter/heldAfter match the
//      wallet's current balances.
//   5. Every withdrawal in PENDING status has a corresponding
//      WITHDRAWAL_HOLD ledger entry.
//   6. Every withdrawal in APPROVED/REJECTED/CANCELLED status has a
//      resolve ledger entry.
//
// If any inconsistency is found, it's logged at ERROR level and the
// admin should be alerted.
// =====================================================================

import { db } from "./db";
import { serverLogger } from "./logger";

export interface ConsistencyReport {
  checkedWallets: number;
  checkedLedgerEntries: number;
  inconsistencies: Array<{
    userId: string;
    type: string;
    message: string;
    expected?: string;
    actual?: string;
  }>;
}

/**
 * Verify wallet consistency for a single user.
 */
export async function verifyUserWallet(userId: string): Promise<ConsistencyReport> {
  const inconsistencies: ConsistencyReport["inconsistencies"] = [];

  const wallet = await db.walletV2.findUnique({ where: { userId } });
  if (!wallet) {
    inconsistencies.push({
      userId,
      type: "wallet_missing",
      message: "WalletV2 row not found",
    });
    return { checkedWallets: 0, checkedLedgerEntries: 0, inconsistencies };
  }

  // 1. Non-negative balances
  if (wallet.availableCoins < 0n) {
    inconsistencies.push({
      userId,
      type: "negative_available",
      message: "availableCoins is negative",
      actual: wallet.availableCoins.toString(),
    });
  }
  if (wallet.heldCoins < 0n) {
    inconsistencies.push({
      userId,
      type: "negative_held",
      message: "heldCoins is negative",
      actual: wallet.heldCoins.toString(),
    });
  }

  // 2. Sum of ledger entries = current balance
  const ledgerEntries = await db.walletLedger.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  // Reconstruct expected balances by replaying the ledger
  let expectedAvailable = 0n;
  let expectedHeld = 0n;
  for (const entry of ledgerEntries) {
    // Each ledger entry's amount affects either available or held,
    // depending on the source.
    switch (entry.transactionSource) {
      case "DEPOSIT":
      case "TOURNAMENT_PRIZE":
      case "REFERRAL_BONUS":
      case "ADMIN_ADJUSTMENT":
      case "KILL_REWARD":
      case "WITHDRAWAL_REJECTED":
      case "WITHDRAWAL_CANCELLED":
      case "TOURNAMENT_REFUND":
        // Affects available
        expectedAvailable += entry.amount;
        break;
      case "TOURNAMENT_ENTRY":
        // Affects available (debit)
        expectedAvailable += entry.amount;
        break;
      case "WITHDRAWAL_HOLD":
        // Move from available to held: amount is negative (debit from available)
        expectedAvailable += entry.amount;
        expectedHeld += -entry.amount; // credit to held
        break;
      case "WITHDRAWAL_APPROVED":
        // Debit from held (amount is negative)
        expectedHeld += entry.amount;
        break;
    }
  }

  if (expectedAvailable !== wallet.availableCoins) {
    inconsistencies.push({
      userId,
      type: "available_mismatch",
      message: "Reconstructed available balance doesn't match wallet",
      expected: expectedAvailable.toString(),
      actual: wallet.availableCoins.toString(),
    });
  }
  if (expectedHeld !== wallet.heldCoins) {
    inconsistencies.push({
      userId,
      type: "held_mismatch",
      message: "Reconstructed held balance doesn't match wallet",
      expected: expectedHeld.toString(),
      actual: wallet.heldCoins.toString(),
    });
  }

  // 3. Latest ledger entry matches current balance
  if (ledgerEntries.length > 0) {
    const latest = ledgerEntries[ledgerEntries.length - 1];
    if (latest.availableAfter !== wallet.availableCoins) {
      inconsistencies.push({
        userId,
        type: "latest_available_mismatch",
        message: "Latest ledger availableAfter doesn't match wallet",
        expected: latest.availableAfter.toString(),
        actual: wallet.availableCoins.toString(),
      });
    }
    if (latest.heldAfter !== wallet.heldCoins) {
      inconsistencies.push({
        userId,
        type: "latest_held_mismatch",
        message: "Latest ledger heldAfter doesn't match wallet",
        expected: latest.heldAfter.toString(),
        actual: wallet.heldCoins.toString(),
      });
    }
  }

  // 4. Withdrawal consistency
  const withdrawals = await db.withdrawal.findMany({ where: { userId } });
  for (const w of withdrawals) {
    if (w.status === "PENDING") {
      if (!w.holdLedgerEntryId) {
        inconsistencies.push({
          userId,
          type: "pending_withdrawal_no_hold",
          message: `Pending withdrawal ${w.id} has no hold ledger entry`,
        });
      }
    } else {
      if (!w.resolveLedgerEntryId) {
        inconsistencies.push({
          userId,
          type: "resolved_withdrawal_no_resolve",
          message: `Withdrawal ${w.id} in status ${w.status} has no resolve ledger entry`,
        });
      }
    }
  }

  return {
    checkedWallets: 1,
    checkedLedgerEntries: ledgerEntries.length,
    inconsistencies,
  };
}

/**
 * Verify all wallets (paginated). Run as a scheduled job.
 */
export async function verifyAllWallets(batchSize = 100): Promise<ConsistencyReport> {
  const allInconsistencies: ConsistencyReport["inconsistencies"] = [];
  let checkedWallets = 0;
  let checkedLedgerEntries = 0;
  let cursor: string | undefined;

  while (true) {
    const wallets = await db.walletV2.findMany({
      orderBy: { id: "asc" },
      take: batchSize,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    if (wallets.length === 0) break;

    for (const w of wallets) {
      const report = await verifyUserWallet(w.userId);
      checkedWallets += report.checkedWallets;
      checkedLedgerEntries += report.checkedLedgerEntries;
      allInconsistencies.push(...report.inconsistencies);
    }

    cursor = wallets[wallets.length - 1].id;
  }

  if (allInconsistencies.length > 0) {
    serverLogger.error("wallet_consistency_inconsistencies_found", {
      count: allInconsistencies.length,
      checkedWallets,
      checkedLedgerEntries,
    });
  } else {
    serverLogger.info("wallet_consistency_verified", {
      checkedWallets,
      checkedLedgerEntries,
    });
  }

  return {
    checkedWallets,
    checkedLedgerEntries,
    inconsistencies: allInconsistencies,
  };
}
