# TournamentHub Pro — Disaster Recovery Plan

**Version:** 1.0
**Date:** 2026-07-06

---

## Overview

This document covers recovery procedures for production incidents. **PostgreSQL is the single source of truth** — all permanent data can be recovered from backups. Redis data is transient (cache, queues, rate limits) and can be rebuilt.

---

## Recovery Time Objectives (RTO) + Recovery Point Objectives (RPO)

| Scenario | RTO | RPO |
|---|---|---|
| Single pod failure | 30s (auto-restart) | 0 (no data loss) |
| Database failure | 15 min (restore from backup) | 24h (last nightly backup) |
| Redis failure | 5 min (restart/rebuild) | 0 (Redis is not a source of truth) |
| Full region failure | 1 hour (multi-region deploy) | 24h |
| Data corruption | 30 min (point-in-time restore) | 5 min (if WAL archiving enabled) |

---

## 1. Database Restore

### Scenario: Database corrupted / accidentally dropped / data loss

### Procedure

```bash
# 1. Identify the most recent valid backup
ls -lt backups/tournamenthub_*.sql.gz | head -5

# 2. Run the restore script
./deploy/restore-db.sh backups/tournamenthub_20260706_020000.sql.gz

# 3. The script will:
#    - Verify the backup file
#    - Ask for confirmation (type RESTORE)
#    - Create a pre-restore backup (safety net)
#    - Drop + recreate the database
#    - Restore from the backup
#    - Verify row counts
#    - Run Prisma migrations

# 4. Restart services to clear cached connections
docker-compose restart api worker
# or
kubectl rollout restart deployment/api -n tournamenthub
kubectl rollout restart deployment/worker -n tournamenthub

# 5. Verify the application is working
curl https://your-domain/health/ready
```

### Point-in-Time Recovery (if WAL archiving is enabled)

```bash
# Restore to a specific point in time (e.g. before a bad migration)
pg_restore --target-time="2026-07-06 14:30:00+00" \
  --target-action=pause \
  -d "$DATABASE_URL" \
  backups/base_backup.tar
```

---

## 2. Redis Recovery

### Scenario: Redis crashed / data corrupted / memory exhausted

### Procedure

Redis is NOT a source of truth — all data can be rebuilt. No financial data is lost.

```bash
# 1. Restart Redis (simplest — data is rebuilt from PostgreSQL)
docker-compose restart redis
# or
kubectl delete pod redis-0 -n tournamenthub  # StatefulSet will recreate

# 2. If restart doesn't work, flush + restart
redis-cli -u "$REDIS_URL" FLUSHALL
docker-compose restart redis

# 3. What gets rebuilt automatically:
#    - Cache: repopulated on first access (cache-aside pattern)
#    - Rate limiter: counters reset (users get fresh limits)
#    - BullMQ: jobs are in Redis only — if lost, they're lost
#      (but they're idempotent, so re-running is safe)
#    - Socket.IO adapter: reconnects automatically
#    - JWT revocation blacklist: lost (revoked tokens valid until expiry —
#      max 15 min for access tokens)

# 4. Verify recovery
redis-cli -u "$REDIS_URL" ping
# Should return PONG

curl https://your-domain/health/ready
# Redis check should show "up"
```

### If Redis is permanently lost

```bash
# 1. Provision a new Redis instance
# 2. Update REDIS_URL in .env / Kubernetes Secret
# 3. Restart all services
docker-compose restart api worker socket
# or
kubectl rollout restart deployment/api deployment/worker deployment/socket -n tournamenthub
```

---

## 3. Server Replacement

### Scenario: API server / worker / Socket.IO server crashed

### Procedure (Kubernetes — automatic)

```bash
# Kubernetes automatically restarts crashed pods
# Check pod status:
kubectl get pods -n tournamenthub

# If pod is in CrashLoopBackOff:
kubectl describe pod <pod-name> -n tournamenthub
kubectl logs <pod-name> -n tournamenthub --previous

# Force restart:
kubectl delete pod <pod-name> -n tournamenthub
```

### Procedure (Docker Compose)

```bash
# Restart the failed service
docker-compose restart api
# or
docker-compose restart worker
# or
docker-compose restart socket

# If the container won't start, check logs:
docker-compose logs api
```

### Procedure (bare metal / VM)

```bash
# Restart the service
sudo systemctl restart tournamenthub-api
# or
pm2 restart tournamenthub-api

# If the server is unrecoverable:
# 1. Provision a new server
# 2. Clone the repo + install deps
# 3. Copy .env from the old server (or secret manager)
# 4. Run: ./deploy/validate.sh && ./deploy/migrate.sh
# 5. Start: pm2 start ecosystem.config.js (or systemctl start tournamenthub-*)
# 6. Add to load balancer
# 7. Remove old server from load balancer
```

---

## 4. Secret Rotation

### Scenario: Secret leaked / routine rotation / compliance requirement

### Procedure

```bash
# 1. Generate new secrets
./deploy/rotate-secrets.sh --generate-only
# This prints new secrets WITHOUT applying them

# 2. Update secrets in your secret manager / .env / Kubernetes Secret

# 3. Apply the rotation (Kubernetes)
./deploy/rotate-secrets.sh
# This will:
#   - Update the Kubernetes Secret
#   - Rolling-restart all deployments (zero downtime)
#   - All existing JWT sessions are invalidated (users must re-login)

# 4. If rotating SPACEPAY_WEBHOOK_SECRET:
#    - Also update the secret in Space Pay's dashboard
#    - Test the webhook: curl -X POST https://your-domain/api/webhooks/spacepay

# 5. Verify
curl https://your-domain/health/ready
```

### Secrets to rotate

| Secret | Rotation Frequency | Impact |
|---|---|---|
| `JWT_ACCESS_SECRET` | Quarterly | All sessions invalidated |
| `JWT_REFRESH_SECRET` | Quarterly | All refresh tokens invalidated |
| `SPACEPAY_WEBHOOK_SECRET` | On leak / annually | Webhook verification (update Space Pay dashboard too) |
| `SPACEPAY_API_KEY` | On leak / annually | Space Pay API access |
| `DATABASE_URL` password | On leak / annually | DB connections (brief restart) |
| `REDIS_URL` password | On leak / annually | Redis connections (brief restart) |
| `METRICS_AUTH_TOKEN` | On leak / quarterly | Metrics endpoint access |

---

## 5. Full Region Failure

### Scenario: Entire region/datacenter is down

### Procedure (multi-region deployment)

```bash
# 1. Switch DNS to the secondary region
#    (Route 53 health checks can automate this)

# 2. Promote the secondary PostgreSQL to primary
#    (if using read replicas with replication)

# 3. Update all service URLs to point to the secondary region

# 4. Verify the secondary region is serving traffic
curl https://your-domain/health/ready

# 5. When the primary region recovers:
#    - Don't switch back immediately (avoid split-brain)
#    - Set up replication FROM secondary TO primary
#    - Once in sync, switch DNS back to primary
```

### If no secondary region

```bash
# 1. Provision new infrastructure in a new region
# 2. Restore database from backup:
./deploy/restore-db.sh backups/tournamenthub_latest.sql.gz

# 3. Deploy the application:
kubectl apply -f k8s/

# 4. Update DNS to point to the new region

# 5. RPO: up to 24 hours (last nightly backup)
#    RTO: 1-4 hours (provisioning + restore + deploy)
```

---

## 6. Data Corruption Recovery

### Scenario: Bad migration / application bug corrupted data

### Procedure

```bash
# 1. STOP the application (prevent further corruption)
kubectl scale deployment/api --replicas=0 -n tournamenthub
kubectl scale deployment/worker --replicas=0 -n tournamenthub

# 2. Take a backup of the current (corrupted) state
./deploy/backup-db.sh
# This captures the corrupted state for forensic analysis

# 3. Identify the last known good backup
ls -lt backups/tournamenthub_*.sql.gz

# 4. Restore from the good backup
./deploy/restore-db.sh backups/tournamenthub_YYYYMMDD_HHMMSS.sql.gz

# 5. Run the wallet consistency verifier
# (identifies any financial inconsistencies)
kubectl exec -it deployment/api -n tournamenthub -- \
  node -e "require('./dist/lib/wallet-consistency').verifyAllWallets().then(console.log)"

# 6. If inconsistencies found, manually fix them using the wallet service:
#    - creditTournamentRefund for missing refunds
#    - adminAdjustWallet for balance corrections
#    All fixes are recorded in the immutable audit log

# 7. Restart the application
kubectl scale deployment/api --replicas=2 -n tournamenthub
kubectl scale deployment/worker --replicas=2 -n tournamenthub

# 8. Monitor for issues
kubectl logs -f deployment/api -n tournamenthub
```

---

## 7. Incident Response Checklist

### During the incident

- [ ] Acknowledge the alert (PagerDuty / Slack)
- [ ] Assess severity (SEV1 = data loss, SEV2 = service down, SEV3 = degraded)
- [ ] Page additional responders if SEV1
- [ ] Start an incident channel in Slack
- [ ] Post initial status to status.tournamenthub.com
- [ ] Identify the failing component (check /health/ready)
- [ ] Apply the recovery procedure from this document
- [ ] Verify recovery (/health/ready returns 200)
- [ ] Monitor for 30 minutes post-recovery

### Post-incident

- [ ] Write a postmortem (within 48 hours)
- [ ] Identify root cause
- [ ] Create action items to prevent recurrence
- [ ] Update this document with any new procedures learned
- [ ] Review alert thresholds (did alerts fire early enough?)

---

## 8. Backup Verification

### Automated (recommended)

```bash
# Set up VERIFY_DB_URL to a test database
# The backup script will restore + row-count check:
VERIFY_DB_URL=postgresql://test:test@localhost:5432/verify_db \
  ./deploy/backup-db.sh
```

### Manual

```bash
# 1. Restore backup to a test database
createdb verify_backup
zcat backups/tournamenthub_YYYYMMDD_HHMMSS.sql.gz | psql verify_backup

# 2. Run wallet consistency verifier
psql verify_backup -c "SELECT COUNT(*) FROM wallets_v2 WHERE availableCoins < 0;"
# Should return 0

# 3. Check row counts match production
psql verify_backup -c "SELECT COUNT(*) FROM users;"
psql verify_backup -c "SELECT COUNT(*) FROM transactions;"
psql verify_backup -c "SELECT COUNT(*) FROM wallet_ledger;"

# 4. Clean up
dropdb verify_backup
```

---

## 9. Contact Information

| Role | Contact |
|---|---|
| On-call engineer | PagerDuty: tournamenthub-oncall |
| Database admin | #db-emergency Slack channel |
| Security team | security@tournamenthub.com |
| Space Pay support | support@spacepay.com |

---

## 10. Lessons Learned

After each incident, add the lesson here:

| Date | Incident | Lesson |
|---|---|---|
| YYYY-MM-DD | [Brief description] | [What to do differently next time] |
