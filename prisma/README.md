# TournamentHub Pro — Database Layer (PostgreSQL + Prisma)

Production-grade PostgreSQL implementation. SQLite has been fully replaced.

## Quick start

### 1. Provision PostgreSQL

Local dev:
```bash
docker run -d --name th-pg \
  -e POSTGRES_USER=tournamenthub \
  -e POSTGRES_PASSWORD=tournamenthub \
  -e POSTGRES_DB=tournamenthub \
  -p 5432:5432 \
  postgres:17
```

Production: use a managed instance (RDS / Cloud SQL / DigitalOcean Managed PG / Supabase / Neon). Recommended specs for 20k users / 1k concurrent: 2 vCPU / 4 GB RAM / 50 GB SSD, PG 14+.

### 2. Configure `.env`

Copy `.env.example` → `.env` and fill in your real connection strings:

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/tournamenthub?schema=public&connection_limit=20&pool_timeout=10"
DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/tournamenthub?schema=public"
```

- `DATABASE_URL` — runtime pooler URL (use PgBouncer or Prisma Accelerate in prod).
- `DIRECT_URL` — direct URL for `prisma migrate` (bypass the pooler).

### 3. Run migrations

```bash
npm run db:migrate:prod        # prisma migrate deploy (safe for prod)
npm run db:migrate:status      # check pending migrations
npm run db:generate            # regenerate Prisma client after schema changes
```

### 4. Rollback (emergency)

```bash
npm run db:migrate:rollback    # runs prisma/migrations/20260706000000_init/rollback.sql
```

The rollback script is idempotent — all `DROP TABLE IF EXISTS` + `DROP TYPE IF EXISTS`.

## Architecture

### Schema (`prisma/schema.prisma`)

- **Provider**: `postgresql`
- **Money**: all monetary amounts stored as `BigInt` in **paisa** (1 INR = 100 paisa). Prevents floating-point rounding errors. Convert at the API boundary with `rupeesToPaisa()` / `paisaToRupees()` from `src/lib/db.ts`.
- **Timestamps**: `@db.Timestamptz` everywhere — UTC-stored, timezone-aware.
- **Enums**: PostgreSQL native enums for all status/type fields (UserRole, TournamentStatus, TransactionType, etc.).
- **JSON**: `prizeDistribution` (PrizeTier[]), `leaderboard` (MatchLeaderboardEntry[]), `actionParams` stored as `Json` — flexible for schema evolution without migrations.

### Indexes (40+ across the schema)

**Single-column indexes** on every frequently-queried field:
- `users`: role, isBanned, referredBy, createdAt, phone
- `wallets`: isFrozen
- `tournaments`: status, gameSlug, gameCategoryId, startTime
- `transactions`: reference, status, tournamentId, matchId
- `banners`: isActive+priority, targetScreen+isActive, expiresAt
- `leaderboard_entries`: score, rank, totalPrizesWon
- `notifications`: userId+isRead+createdAt, type
- `withdraw_requests`: status+requestedAt, reviewedBy
- `game_matches`: cardId+status, status+startTime, mode+status
- `audit_logs`: adminId+createdAt, entity+entityId
- `fraud_alerts`: status+severity, detectedAt
- `support_tickets`: status+priority+createdAt, category

**Composite indexes** for the hottest query paths:
- `transactions(userId, createdAt)` — wallet history pagination
- `transactions(walletId, createdAt)` — wallet audit
- `transactions(type, createdAt)` — admin reports
- `tournaments(status, startTime)` — upcoming/live listings
- `tournaments(status, currentParticipants)` — fill-rate monitoring
- `notifications(userId, isRead, createdAt)` — unread badge count
- `withdraw_requests(status, requestedAt)` — admin queue
- `audit_logs(entity, entityId)` — entity history

**Unique constraints** to prevent data corruption:
- `tournament_participants(tournamentId, userId)` — can't join twice
- `match_participants(matchId, userId)` — can't join twice
- `user_achievements(userId, achievementId)` — one progress row per achievement
- `user_daily_challenges(userId, challengeId)` — one progress row per challenge
- `banner_dismissals(bannerId, userId)` — one dismissal per banner per user
- `leaderboard_entries(userId)` — one rank row per user

### Foreign keys with explicit cascade rules

- **RESTRICT** on money-critical parents (can't delete a User/Wallet/Tournament that has transactions):
  - `transactions.userId → users.id ON DELETE RESTRICT`
  - `transactions.walletId → wallets.id ON DELETE RESTRICT`
  - `wallets.userId → users.id ON DELETE RESTRICT`
  - `withdraw_requests.userId → users.id ON DELETE RESTRICT`
  - `audit_logs.adminId → users.id ON DELETE RESTRICT`

- **CASCADE** on owned children (deleting parent cleans up):
  - `tournament_participants.tournamentId → tournaments.id ON DELETE CASCADE`
  - `match_participants.matchId → game_matches.id ON DELETE CASCADE`
  - `notifications.userId → users.id ON DELETE CASCADE`
  - `chat_messages.tournamentId → tournaments.id ON DELETE CASCADE`
  - `user_achievements`, `user_daily_challenges`, `fraud_alerts`, `support_tickets` → CASCADE on user delete

- **SET NULL** for soft references:
  - `transactions.tournamentId → tournaments.id ON DELETE SET NULL` (keep ledger even if tournament deleted)
  - `transactions.matchId → game_matches.id ON DELETE SET NULL`
  - `chat_messages.userId → users.id ON DELETE SET NULL` (keep system messages)

## Transactions & Concurrency (`src/lib/db.ts`)

All critical operations run inside `runSerializableTx()`:

```typescript
await runSerializableTx(async (tx) => {
  const wallet = await lockWallet(tx, userId);   // SELECT ... FOR UPDATE
  const tournament = await lockTournament(tx, id); // SELECT ... FOR UPDATE
  // ... mutate ...
});
```

Features:
- **SERIALIZABLE isolation** — strongest level, prevents phantom reads & write skew.
- **Row-level locking** via `SELECT ... FOR UPDATE` on wallets, tournaments, matches, withdraw requests.
- **Automatic retry** on serialization failures (P2034 / SQLSTATE 40001/40P01) with exponential backoff (50ms × 2^attempt, max 3 attempts).
- **Deterministic lock ordering** — `distributePrizes()` locks wallets in `userId` ascending order to avoid deadlocks.
- **Statement timeout** — `PG_STATEMENT_TIMEOUT_MS=15000` (default) aborts any query longer than 15s, preventing lock pile-up.

### Repository layer (`src/lib/repository.ts`)

Pre-built, ACID-safe operations:

| Function | Locks | Description |
|---|---|---|
| `joinTournament(userId, tournamentId)` | tournament, wallet | Atomic: check status/capacity/balance → debit wallet (bonus→main→winning) → record transactions → create participant → increment counter |
| `joinMatch(userId, matchId)` | match, wallet | Same as tournament join but for Gaming Adda matches |
| `processDeposit(userId, amount, note)` | wallet | Credit main wallet + record DEPOSIT txn |
| `requestWithdrawal(userId, amount, walletType, upi, name)` | wallet | Debit immediately (held) + PENDING txn + create request |
| `approveWithdrawal(requestId, adminId)` | withdraw request | Mark COMPLETED + txn SUCCESS |
| `rejectWithdrawal(requestId, adminId, note)` | withdraw request, wallet | Reverse held amount + REFUND txn + mark REJECTED |
| `distributePrizes(tournamentId, winners[])` | tournament, N wallets | Batch credit all winners + mark tournament COMPLETED (single txn, 30s timeout) |
| `recordKillReward(tournamentId, userId, kills, perKill)` | tournament, wallet | Idempotent: credits only the delta between new and already-recorded kills |
| `adminAdjustWallet(userId, amount, dir, type, note, adminId)` | wallet | Admin credit/debit with note |

### Pagination

Cursor-based (keyset) pagination on all large collections — `WHERE id < cursor ORDER BY id DESC LIMIT n+1`. O(log n) on the primary key index, vs O(n) for OFFSET on deep pages.

```typescript
const page1 = await paginateTransactions(userId, undefined, 20);
const page2 = await paginateTransactions(userId, page1.nextCursor, 20);
```

## Connection pooling

- **Driver adapter**: `@prisma/adapter-pg` over a native `pg.Pool`.
- **Pool size**: `PG_POOL_MAX=10` (default). For 1k concurrent users, set to ~20-30 with PgBouncer in front.
- **Idle timeout**: `PG_IDLE_TIMEOUT_MS=30000` (30s) — idle connections returned to PG.
- **Connection timeout**: `PG_CONN_TIMEOUT_MS=5000` (5s) — fail fast if PG is unreachable.
- **Statement timeout**: `PG_STATEMENT_TIMEOUT_MS=15000` (15s) — kills slow queries.

Pool is shared across the entire Next.js process via `globalThis` singleton (survives HMR in dev).

## Production checklist

- [ ] `DATABASE_URL` points to PgBouncer (transaction mode) or Prisma Accelerate.
- [ ] `DIRECT_URL` points to direct PG (for `prisma migrate`).
- [ ] `PG_POOL_MAX` tuned to `(cpu_cores * 2) + effective_spindle_count`.
- [ ] `NODE_ENV=production` — Prisma logs only `error` + `warn` (not `query`).
- [ ] Daily backups configured (pg_dump or managed-snapshot).
- [ ] `npm run db:migrate:prod` runs in CI/CD pipeline before app deploy.
- [ ] `npm run db:migrate:status` is part of deploy verification.
- [ ] Rollback script tested in staging.

## Files

```
prisma/
  schema.prisma                              # PostgreSQL schema, 25+ models
  migrations/
    migration_lock.toml                      # provider = "postgresql"
    20260706000000_init/
      migration.sql                          # 833 lines — full init
      rollback.sql                           # idempotent rollback
src/lib/
  db.ts                                      # Prisma client + pool + lock helpers
  repository.ts                              # ACID-safe business operations
.env                                         # DATABASE_URL, DIRECT_URL, pool tuning
.env.example                                 # template
package.json                                 # db:migrate:prod, db:migrate:status, db:migrate:rollback scripts
```

## API compatibility

**No API changes.** The only API route (`/api`) returns `{message: "Hello, world!"}` and doesn't touch the DB. The Zustand store continues to drive the UI from in-memory mock data — when you wire API routes to the database, swap store mutations for the `repository.ts` functions (same return shapes).

The `Transaction`, `Wallet`, `Tournament`, etc. types in `src/lib/types.ts` are unchanged. Repository functions accept rupees (number) and convert to paisa internally — the API layer can stay in rupees.
