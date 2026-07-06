// =====================================================================
// TournamentHub Pro — Prisma client (PostgreSQL, production-grade)
// =====================================================================
// Features:
//   - Uses @prisma/adapter-pg driver adapter for native pg connection pooling
//   - Pool size configurable via PG_POOL_MAX (default 10)
//   - Idle/statement timeouts to prevent stuck queries under load
//   - Logs queries in dev, errors+warns in prod
//   - Singleton via globalThis to survive Next.js HMR in dev
//   - Exposes typed transaction + row-level-lock helpers used by:
//       - joinTournament
//       - joinMatch
//       - processDeposit
//       - processWithdrawal
//       - distributePrize
//     (all critical operations use SELECT ... FOR UPDATE inside the txn)
// =====================================================================

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

// ---------------------------------------------------------------------
// Transaction client type — accepts both the root PrismaClient and the
// interactive-transaction client (which omits $transaction/$connect/etc).
// ---------------------------------------------------------------------
export type TxClient = Omit<PrismaClient, "$transaction" | "$connect" | "$disconnect" | "$on" | "$extends">;

// ---------------------------------------------------------------------
// Money helpers — all DB amounts are BigInt in paisa (1 INR = 100 paisa)
// ---------------------------------------------------------------------

export const PAISA_PER_RUPEE = 100n;

/** Convert rupees (number, may be fractional) to paisa (BigInt). */
export function rupeesToPaisa(rupees: number): bigint {
  return BigInt(Math.round(rupees * Number(PAISA_PER_RUPEE)));
}

/** Convert paisa (BigInt) back to rupees (number). */
export function paisaToRupees(paisa: bigint): number {
  return Number(paisa) / Number(PAISA_PER_RUPEE);
}

// ---------------------------------------------------------------------
// Connection pool — shared between all Prisma queries on this process
// ---------------------------------------------------------------------

const poolMax = Number(process.env.PG_POOL_MAX ?? "10");
const poolIdleTimeoutMs = Number(process.env.PG_IDLE_TIMEOUT_MS ?? "30000");
const poolConnTimeoutMs = Number(process.env.PG_CONN_TIMEOUT_MS ?? "5000");
const poolStatementTimeoutMs = Number(process.env.PG_STATEMENT_TIMEOUT_MS ?? "15000");

function createPool(): Pool {
  return new Pool({
    connectionString: process.env.DATABASE_URL,
    max: poolMax,
    idleTimeoutMillis: poolIdleTimeoutMs,
    connectionTimeoutMillis: poolConnTimeoutMs,
    // Statement-level safety: any single query that takes longer than this
    // is aborted by PG, preventing a slow query from holding locks and
    // stalling tournament joins / wallet writes.
    statement_timeout: poolStatementTimeoutMs,
    application_name: "tournamenthub",
  });
}

// ---------------------------------------------------------------------
// Singleton PrismaClient — survives Next.js HMR in dev
// ---------------------------------------------------------------------

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
};

function createPrisma(): PrismaClient {
  // Reuse the existing pool if present (HMR)
  const pool = globalForPrisma.pgPool ?? createPool();
  globalForPrisma.pgPool = pool;

  const adapter = new PrismaPg(pool);
  const log: ("query" | "error" | "warn")[] =
    process.env.NODE_ENV === "production"
      ? ["error", "warn"]
      : ["query", "error", "warn"];

  return new PrismaClient({ adapter, log });
}

export const db = globalForPrisma.prisma ?? createPrisma();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}

// ---------------------------------------------------------------------
// Graceful shutdown — close pool on process exit
// ---------------------------------------------------------------------

if (!globalForPrisma.pgPool?.listeners("end").length) {
  // Ensure we only register exit handlers once
  const handleClose = async () => {
    try {
      if (globalForPrisma.pgPool) {
        await globalForPrisma.pgPool.end();
      }
    } catch {
      // ignore — process is exiting anyway
    }
  };
  process.once("SIGINT", handleClose);
  process.once("SIGTERM", handleClose);
  process.once("beforeExit", handleClose);
}

// ---------------------------------------------------------------------
// Transaction helpers
// ---------------------------------------------------------------------

/**
 * Run `fn` inside a Prisma transaction with SERIALIZABLE isolation.
 *
 * SERIALIZABLE is the strictest isolation level — it guarantees that the
 * result of concurrently committed transactions is equivalent to some
 * serial execution. Combined with row-level locks (SELECT ... FOR UPDATE)
 * inside `fn`, this prevents:
 *   - double-spending from wallets (lost-update anomaly)
 *   - overbooking tournaments (currentParticipants > maxParticipants)
 *   - double-joining matches (unique violation, but also pre-check)
 *   - duplicate prize distribution
 *
 * On serialization failure (P2034) the caller should retry the whole txn.
 */
export async function runSerializableTx<T>(
  fn: (tx: TxClient) => Promise<T>,
  options?: { maxAttempts?: number; timeoutMs?: number },
): Promise<T> {
  const maxAttempts = options?.maxAttempts ?? 3;
  const timeoutMs = options?.timeoutMs ?? 10000;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await db.$transaction(
        async (tx) => {
          // Set the isolation level for THIS transaction.
          // Prisma exposes interactive transactions; we send a raw query
          // first to bump isolation before any reads happen.
          await tx.$executeRaw`SET TRANSACTION ISOLATION LEVEL SERIALIZABLE`;
          return fn(tx);
        },
        { timeout: timeoutMs },
      );
    } catch (err: any) {
      lastError = err;
      // Prisma's serialization-failure code (PG SQLSTATE 40001 / 40P01)
      const code = err?.code ?? err?.cause?.code;
      if (code === "P2034" || code === "40001" || code === "40P01") {
        // Exponential backoff before retrying
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 50 * 2 ** attempt));
          continue;
        }
      }
      throw err;
    }
  }
  throw lastError;
}

/**
 * Lock a wallet row for the duration of the surrounding transaction.
 * Call this at the top of any wallet-mutating operation so concurrent
 * writers block until the lock is released.
 *
 * Usage:
 *   await runSerializableTx(async (tx) => {
 *     const wallet = await lockWallet(tx, userId);
 *     // ... mutate and persist ...
 *   });
 */
export async function lockWallet(tx: TxClient, userId: string) {
  // SELECT ... FOR UPDATE on the wallets row — other writers block here.
  // Prisma doesn't expose FOR UPDATE natively, so we use $queryRaw.
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "wallets" WHERE "userId" = ${userId} FOR UPDATE
  `;
  if (rows.length === 0) return null;
  return tx.wallet.findUnique({ where: { userId } });
}

/**
 * Lock a tournament row to prevent concurrent joins from overbooking.
 * Returns the current tournament state (including currentParticipants).
 */
export async function lockTournament(tx: TxClient, tournamentId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "tournaments" WHERE "id" = ${tournamentId} FOR UPDATE
  `;
  if (rows.length === 0) return null;
  return tx.tournament.findUnique({ where: { id: tournamentId } });
}

/**
 * Lock a match row to prevent concurrent joins from overbooking slots.
 */
export async function lockMatch(tx: TxClient, matchId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "game_matches" WHERE "id" = ${matchId} FOR UPDATE
  `;
  if (rows.length === 0) return null;
  return tx.gameMatch.findUnique({ where: { id: matchId } });
}

/**
 * Lock a withdraw request row so two admins can't approve it simultaneously.
 */
export async function lockWithdrawRequest(tx: TxClient, requestId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "withdraw_requests" WHERE "id" = ${requestId} FOR UPDATE
  `;
  if (rows.length === 0) return null;
  return tx.withdrawRequest.findUnique({ where: { id: requestId } });
}

// ---------------------------------------------------------------------
// Pagination helper type — concrete paginated queries live in repository.ts
// (e.g. paginateTransactions, paginateNotifications). They use cursor-based
// (keyset) pagination: WHERE id < cursor ORDER BY id DESC LIMIT n+1.
// This is O(log n) on the primary key index, vs O(n) for OFFSET.
// ---------------------------------------------------------------------

export interface PageResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export { db as prisma };
export default db;
