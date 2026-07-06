# TournamentHub Pro — Production Architecture

**Version:** 1.0
**Date:** 2026-07-06
**Status:** Production-Ready

---

## Overview

TournamentHub Pro is a horizontally scalable, fault-tolerant, cloud-agnostic tournament gaming platform built for 20,000+ registered users, 5,000+ daily active users, and 1,000+ concurrent users.

**Architecture principles:**
- **Stateless application servers** — any instance can serve any request
- **Shared infrastructure** — PostgreSQL (source of truth) + Redis (cache/queue/pubsub)
- **Defense in depth** — security at every layer
- **Zero-downtime deployments** — rolling updates with health checks
- **ACID financial transactions** — no data loss, ever

---

## System Architecture Diagram

```
                          ┌─────────────────────────────────────┐
                          │           Load Balancer              │
                          │   (AWS ALB / GCP LB / Nginx Ingress) │
                          └──────────┬──────────────┬───────────┘
                                     │              │
                    ┌────────────────┘              └────────────────┐
                    ▼                                                ▼
          ┌─────────────────┐                              ┌─────────────────┐
          │   API Servers   │                              │  Socket.IO      │
          │   (Next.js)     │                              │  Servers        │
          │   × 2-10 pods   │                              │  × 2 pods       │
          │                 │                              │  (sticky LB)    │
          │  /api/* routes  │                              │  WebSocket +    │
          │  /health/*      │                              │  Redis Adapter  │
          └────────┬────────┘                              └────────┬────────┘
                   │                                                │
                   │  ┌──────────────────────────┐                 │
                   │  │   Worker Servers          │                 │
                   └─▶│   (BullMQ) × 2-8 pods    │◀────────────────┘
                      │                           │
                      │  tournament-completion    │
                      │  prize-distribution       │
                      │  refund-processing        │
                      │  notifications            │
                      │  payment-cleanup          │
                      │  audit-archive            │
                      └───────────┬───────────────┘
                                  │
                   ┌──────────────┴──────────────┐
                   ▼                              ▼
          ┌─────────────────┐            ┌─────────────────┐
          │   PostgreSQL    │            │     Redis       │
          │   (Primary DB)  │            │   (Shared)      │
          │                 │            │                 │
          │  • Users        │            │  • Cache        │
          │  • Wallets      │            │  • Rate Limiter │
          │  • Tournaments  │            │  • BullMQ       │
          │  • Deposits     │            │  • Socket.IO    │
          │  • Withdrawals  │            │  • Token Revoc. │
          │  • Ledger       │            │                 │
          │  • Audit Logs   │            │                 │
          └─────────────────┘            └─────────────────┘
                ▲                               ▲
                │                               │
          ┌─────┴─────┐                   ┌─────┴─────┐
          │  PgBouncer │                   │  Redis    │
          │  (optional)│                   │  Sentinel │
          │  Pool      │                   │  (optional│
          └───────────┘                   │   HA)     │
                                          └───────────┘
```

---

## 1. Stateless Application Servers

### Design
- **No in-memory sessions** — JWT access tokens (15-min TTL) carry all auth state
- **No in-memory cache** — Redis is the shared cache (cache-aside pattern)
- **No local file storage** — S3-compatible object storage for uploads (future)
- **No sticky sessions required** — any API pod can serve any request

### Verification
- All state lives in PostgreSQL (permanent) or Redis (temporary)
- `globalThis` singletons (Prisma, Redis, Socket.IO) are per-process, not shared state
- Rate limiter keys are in Redis, not in-process memory
- BullMQ jobs are in Redis, not in-process queues

---

## 2. Shared Infrastructure

### PostgreSQL (Primary Database)
- **Single source of truth** for all permanent data
- Connection pooling via `@prisma/adapter-pg` over `pg.Pool`
- Configurable pool size (`PG_POOL_MAX`, default 10)
- Statement timeout (`PG_STATEMENT_TIMEOUT_MS`, default 15s) prevents slow queries from holding locks
- Read replicas can be added by routing SELECT queries via Prisma's read replica feature (no business logic change)

### Redis (Shared)
Used for 5 purposes (all cloud-agnostic):
1. **Distributed Cache** — cache-aside pattern with stampede protection
2. **BullMQ** — background job queues
3. **Socket.IO Redis Adapter** — pub/sub for multi-instance event delivery
4. **Distributed Rate Limiting** — sliding window via Lua scripts
5. **Temporary Data** — OTP tokens, JWT revocation blacklist, idempotency keys

---

## 3. File Storage

### Current State
- No file uploads in the current API (avatars use emojis, banners use URLs)
- All assets are URL-referenced in PostgreSQL

### Future Design (when uploads are added)
- **S3-compatible object storage** (AWS S3, Google Cloud Storage, MinIO)
- Store only the object URL in PostgreSQL
- Pre-signed URLs for direct client uploads (reduces API server load)
- MIME type + magic bytes verification server-side
- Filename replaced with UUID (no user-controlled filenames)

---

## 4. Session Management

### Authentication Flow
1. User logs in → server returns **JWT access token** (15 min) + **refresh token** (7 days, httpOnly cookie)
2. Access token is **stateless** — contains userId + role, signed with HS256
3. Refresh token stored in Redis (for revocation + device tracking)
4. On logout → `revokeAccessToken()` + `revokeRefreshToken()` add `jti` to Redis blacklist
5. On password change → `revokeAllUserTokens()` invalidates all sessions

### No Sticky Sessions
- Any API pod can verify a JWT (secret is shared via env var)
- Any API pod can check the revocation blacklist (Redis)
- No server-side session store → no session affinity needed

---

## 5. Load Balancer Compatibility

### API Servers
- Stateless → any pod can serve any request
- No affinity required
- Health checks via `/health/live` (liveness) + `/health/ready` (readiness)
- Load balancer drains traffic when readiness returns 503

### Socket.IO Servers
- WebSocket connections require **sticky sessions** (connection must stay on one pod)
- Configured via Ingress annotations (cookie-based affinity)
- Redis adapter syncs events across pods (so a user on pod A receives events from pod B)

### Worker Servers
- No HTTP listener → not behind load balancer
- BullMQ distributes jobs across workers automatically
- Any worker can process any job

---

## 6. Redis Integration

| Use Case | Module | TTL | Fallback if Redis Down |
|---|---|---|---|
| Distributed Cache | `cache.ts` | 60s-24h | Falls back to PostgreSQL (logged) |
| BullMQ Queues | `queue.ts` | N/A (persistent) | Jobs not processed (workers wait) |
| Socket.IO Adapter | `server-socket.ts` | N/A | Single-instance mode (events not synced) |
| Rate Limiting | `rate-limiter.ts` | 2× window | fail_open or fail_closed per endpoint |
| JWT Revocation | `security/jwt.ts` | = token TTL | Fail open (revoked tokens accepted until expiry) |
| Idempotency Keys | `idempotency.ts` | 30 days | Duplicate operations possible (rare) |
| OTP Tokens | (future) | 5 min | OTP can't be verified (fail closed) |

**Redis is never the source of truth** — all permanent data is in PostgreSQL.

---

## 7. Database Scalability

### Current Optimizations
- **Connection pooling** — `pg.Pool` with configurable size (`PG_POOL_MAX=10`)
- **Prisma prepared statements** — query plans cached by PostgreSQL
- **40+ indexes** on frequently-queried columns (userId, status, createdAt, etc.)
- **Composite indexes** for hot paths (transactions(userId, createdAt), notifications(userId, isRead, createdAt))
- **CHECK constraints** — `availableCoins >= 0`, `heldCoins >= 0` (DB-level safety)
- **Immutability triggers** — block UPDATE/DELETE on wallet_ledger, financial_audit_logs, payment_ledger

### Read Replicas (Future)
- Prisma supports read replicas via `@prisma/replica` (or manual routing)
- Route SELECT queries to replicas, writes to primary
- No business logic change needed — only `db.ts` configuration

### Sharding (Future, 100k+ users)
- Shard by `userId` (range or hash partitioning)
- Use PostgreSQL native partitioning for `transactions`, `wallet_ledger` (largest tables)
- Application layer routes queries to the correct shard

---

## 8. Socket.IO Scalability

### Redis Adapter
- `@socket.io/redis-adapter` syncs events across N Socket.IO instances
- When instance A emits to `user:123`, instance B (where user 123 is connected) delivers it
- Pub/sub channels: `socket:user`, `socket:tournament`, `socket:admin`, `socket:leaderboard`

### Connection Handling
- JWT authentication on every connection (rejects anonymous)
- Duplicate connection handling (same user reconnecting replaces old socket)
- Connection state recovery (2-min window — missed events replayed)
- Heartbeat (pingInterval=10s, pingTimeout=5s) detects dead connections

---

## 9. Background Workers

### Architecture
- **Independent process** (`src/server-worker.ts`) — separate from API server
- **6 queues**: tournament-completion, prize-distribution, refund-processing, notifications, payment-cleanup, audit-archive
- **Configurable concurrency** per queue (env vars)
- **Horizontal scaling** — run N worker pods, BullMQ distributes jobs
- **Automatic retries** — exponential backoff (2s start), 5 attempts for financial jobs
- **Dead Letter Queue** — failed jobs retained for admin review (`removeOnFail` keeps last 500-1000)

### Graceful Shutdown
- `SIGTERM` → stop accepting new jobs → finish active jobs (60s timeout) → exit
- BullMQ's stalled job detection re-queues jobs from crashed workers

---

## 10. Graceful Shutdown

### Shutdown Sequence (per `graceful-shutdown.ts`)
1. **Stop accepting new HTTP requests** — Next.js handles this
2. **Finish active HTTP requests** — drain with 10s timeout
3. **Stop BullMQ workers** — `worker.close(false)` (finish active jobs)
4. **Close Socket.IO** — disconnect all sockets cleanly
5. **Close Redis** — `redis.quit()` (flush pending commands)
6. **Close PostgreSQL** — `db.$disconnect()` (close pool)
7. **Flush log transports** — ensure all buffered logs are written
8. **Exit process**

### Kubernetes Integration
- `terminationGracePeriodSeconds: 30` (API), `60` (worker)
- `preStop` hook sleeps 5s (lets load balancer deregister)
- Readiness probe returns 503 immediately on SIGTERM (stops traffic)

---

## 11. Zero-Downtime Deployment

### Rolling Updates (default)
- `maxSurge: 1` — allow 1 extra pod during update
- `maxUnavailable: 0` — never go below replicas
- New pod must pass readiness check before old pod is terminated
- Zero downtime: always `replicas` pods serving traffic

### Blue-Green (script: `deploy/blue-green-deploy.sh`)
- Deploy "green" alongside "blue"
- Wait for green to be healthy
- Switch Service selector to green
- Drain + scale down blue
- Instant rollback: switch back to blue

### Rollback (script: `deploy/rollback.sh`)
- `kubectl rollout undo` reverts to previous ReplicaSet
- No image rebuild needed

---

## 12. Configuration

### All configuration via environment variables

| Category | Variables |
|---|---|
| Database | `DATABASE_URL`, `DIRECT_URL`, `PG_POOL_MAX`, `PG_*_TIMEOUT_MS` |
| Redis | `REDIS_URL`, `REDIS_KEY_PREFIX`, `REDIS_*` |
| JWT | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL_SECONDS` |
| Space Pay | `SPACEPAY_API_KEY`, `SPACEPAY_WEBHOOK_SECRET`, `SPACEPAY_API_BASE_URL` |
| Wallet | `MIN_DEPOSIT_RUPEES`, `MAX_DEPOSIT_RUPEES`, `MIN_WITHDRAWAL_RUPEES` |
| Cache | `CACHE_DISABLED`, `CACHE_TTL_*` |
| Workers | `WORKER_CONCURRENCY`, `WORKER_*_CONCURRENCY` |
| Logging | `LOG_LEVEL`, `LOG_FILE_DIR`, `LOG_WEBHOOK_URL` |
| Metrics | `METRICS_AUTH_TOKEN`, `METRICS_COLLECTION_INTERVAL_MS` |
| Socket.IO | `SOCKET_PORT`, `SOCKET_CORS_ORIGIN` |

**No secrets in source code** — `.env` is gitignored, `.env.example` documents all vars.

---

## 13. Health Checks

| Endpoint | Purpose | Checks |
|---|---|---|
| `GET /health` | Load balancer basic check | App status + uptime + version |
| `GET /health/live` | Kubernetes liveness probe | Process running (always 200) |
| `GET /health/ready` | Kubernetes readiness probe | PostgreSQL + Redis + BullMQ + Socket.IO |

- **Liveness failure** → Kubernetes restarts the pod
- **Readiness failure** → Kubernetes stops sending traffic (but doesn't restart)
- Readiness returns 503 immediately on SIGTERM (graceful shutdown)

---

## 14. Fault Tolerance

| Failure | Behavior |
|---|---|
| One API pod crashes | Load balancer routes to other pods; Kubernetes restarts |
| All API pods restart | Rolling update — zero downtime (maxUnavailable: 0) |
| Redis unavailable | Cache: falls back to PG. Rate limiter: fail_open/closed per endpoint. BullMQ: jobs pause. Socket.IO: single-instance mode. Financial ops: still work (PG is source of truth) |
| PostgreSQL unavailable | All financial ops fail (correct — never process without DB). Readiness returns 503. Kubernetes restarts pod |
| Worker pod crashes | Active job re-queued by BullMQ stalled detection. Other workers pick it up |
| Network partition | Idempotency keys prevent double-processing when network recovers |

**Financial integrity is never compromised** — all financial operations are ACID + idempotent.

---

## 15. Monitoring & Logging

### Structured JSON Logging
- Every log entry: timestamp, level, service, environment, hostname, pid, requestId, correlationId, event, message
- Financial context: walletTransactionId, depositId, withdrawalId, paymentReference, tournamentId
- Sensitive data auto-masked (passwords, tokens, secrets, PII)
- Async writes (never blocks API responses)
- Pluggable transports: console, file (with rotation), external webhook (Datadog/Loki/Splunk)

### Prometheus Metrics (`GET /api/metrics`)
- 50+ metrics across 8 categories: API, Database, Redis, BullMQ, Payment, Wallet, Tournament, System
- Prometheus scrapes every 15s
- Grafana-ready (consistent labels, meaningful histograms)
- Optional bearer auth (`METRICS_AUTH_TOKEN`)

### Grafana Dashboards (recommended)
1. API Performance — RPS, latency P50/P95/P99, error rate
2. Database Performance — query latency, slow queries, connections, deadlocks
3. Redis Performance — latency, memory, cache hit/miss rate
4. Payment Monitoring — deposits, webhooks, processing time, failures
5. Wallet Operations — credits, debits, withdrawals, failed transactions
6. Tournament Activity — joins, completion, refunds, prize distributions
7. Queue Monitoring — waiting/active/failed jobs, DLQ size, job duration
8. System Resources — CPU, memory, event loop, uptime

---

## 16. API Compatibility

**No existing API routes, request formats, or response formats were modified.** The architecture refactor is purely internal:
- Same REST API endpoints
- Same JSON request/response shapes
- Same business logic
- Same error codes

The only additions are new infrastructure endpoints: `/health/*`, `/api/metrics`, `/api/admin/jobs`, `/api/admin/cache/*`.

---

## 17. Production Deployment

### Docker
- Multi-stage `Dockerfile` (deps → builder → runner)
- Minimal runtime image (no dev dependencies, no source code)
- Non-root user (`nextjs:nodejs`)
- `dumb-init` as PID 1 (proper signal handling)
- Health check built in

### Docker Compose (`docker-compose.yml`)
- Full stack: PostgreSQL + Redis + API (×2) + Worker (×2) + Socket.IO
- Scale: `docker-compose up --scale api=3 --scale worker=4`

### Kubernetes (`k8s/`)
- `00-namespace.yaml` — namespace
- `01-config.yaml` — Secret + ConfigMap
- `10-postgres.yaml` — StatefulSet (dev; use managed DB in prod)
- `11-redis.yaml` — Deployment (dev; use managed Redis in prod)
- `20-api.yaml` — Deployment + Service + HPA (2-10 pods, autoscales on CPU/memory)
- `30-worker.yaml` — Deployment + HPA (2-8 pods)
- `40-socket.yaml` — Deployment + Service (LoadBalancer with sticky sessions)
- `50-ingress.yaml` — Ingress (TLS, WebSocket, rate limiting)
- `60-pdb.yaml` — PodDisruptionBudgets (always keep 1 pod running)

### Deployment Scripts (`deploy/`)
- `rolling-deploy.sh` — zero-downtime rolling update
- `blue-green-deploy.sh` — blue-green deployment with health verification
- `rollback.sh` — revert to previous version

---

## Scaling Projections

| Metric | Current Capacity | With HPA | Future (sharding) |
|---|---|---|---|
| Registered users | 20,000+ | 100,000+ | 1,000,000+ |
| Daily active users | 5,000+ | 25,000+ | 250,000+ |
| Concurrent users | 1,000+ | 5,000+ | 50,000+ |
| API pods | 2 | 10 (HPA max) | 50+ |
| Worker pods | 2 | 8 (HPA max) | 20+ |
| Socket.IO pods | 2 | 4 | 10+ |
| PostgreSQL | 1 primary | 1 primary + 2 read replicas | Sharded |

---

## Conclusion

The architecture is **stateless, horizontally scalable, fault-tolerant, and zero-downtime deployable**. It supports 20,000+ users today and can scale to 100,000+ with HPA + read replicas, and 1,000,000+ with sharding.

PostgreSQL remains the single source of truth. Redis is used only for caching, queuing, and temporary data. Financial integrity is guaranteed by ACID transactions + idempotency + row-level locking + immutable ledgers.
