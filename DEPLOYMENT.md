# TournamentHub Pro — Deployment Guide

**Version:** 1.0
**Date:** 2026-07-06

---

## Table of Contents

1. [Server Requirements](#1-server-requirements)
2. [Quick Start (Docker Compose)](#2-quick-start-docker-compose)
3. [Environment Setup](#3-environment-setup)
4. [Docker Commands](#4-docker-commands)
5. [Kubernetes Deployment](#5-kubernetes-deployment)
6. [Non-Docker Deployment (PM2 / Systemd)](#6-non-docker-deployment)
7. [Nginx Reverse Proxy](#7-nginx-reverse-proxy)
8. [SSL/TLS Configuration](#8-ssltls-configuration)
9. [Database Migration](#9-database-migration)
10. [Backup Procedures](#10-backup-procedures)
11. [Restore Procedures](#11-restore-procedures)
12. [Upgrade Procedures](#12-upgrade-procedures)
13. [Rollback Procedures](#13-rollback-procedures)
14. [Zero-Downtime Deployment](#14-zero-downtime-deployment)
15. [Monitoring Setup](#15-monitoring-setup)
16. [Troubleshooting](#16-troubleshooting)
17. [Production Validation](#17-production-validation)

---

## 1. Server Requirements

### Minimum (small deployment — 1,000 users)
| Resource | API Server | Worker | Socket.IO | PostgreSQL | Redis |
|---|---|---|---|---|---|
| CPU | 1 vCPU | 1 vCPU | 0.5 vCPU | 2 vCPU | 0.5 vCPU |
| RAM | 512 MB | 384 MB | 256 MB | 2 GB | 512 MB |
| Disk | 10 GB | 10 GB | 5 GB | 50 GB SSD | 5 GB |

### Recommended (production — 20,000 users)
| Resource | API Server (×2) | Worker (×2) | Socket.IO (×2) | PostgreSQL | Redis |
|---|---|---|---|---|---|
| CPU | 2 vCPU each | 2 vCPU each | 1 vCPU each | 4 vCPU | 1 vCPU |
| RAM | 1 GB each | 768 MB each | 512 MB each | 8 GB | 2 GB |
| Disk | 20 GB each | 20 GB each | 10 GB each | 200 GB SSD | 20 GB |

### Software Requirements
- **Docker** 24+ + Docker Compose v2
- **Or** Node.js 20+ + npm (for non-Docker deployments)
- **PostgreSQL** 14+ (managed service recommended for prod)
- **Redis** 7+ (managed service recommended for prod)
- **Nginx** 1.24+ (for SSL termination + load balancing)

---

## 2. Quick Start (Docker Compose)

```bash
# 1. Clone the repository
git clone https://github.com/your-org/tournamenthub.git
cd tournamenthub

# 2. Create .env from template
cp .env.example .env
# Edit .env with your production secrets:
#   - JWT_ACCESS_SECRET (openssl rand -base64 32)
#   - JWT_REFRESH_SECRET (openssl rand -base64 32)
#   - SPACEPAY_API_KEY
#   - SPACEPAY_WEBHOOK_SECRET
#   - DATABASE_URL
#   - REDIS_URL

# 3. Generate SSL certificates (self-signed for testing)
mkdir -p nginx/certs
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/certs/privkey.pem \
  -out nginx/certs/fullchain.pem \
  -subj "/CN=localhost"

# 4. Run pre-deployment validation
./deploy/validate.sh

# 5. Start all services
docker-compose up -d

# 6. Run database migrations
docker-compose exec api npx prisma migrate deploy
docker-compose exec api npx prisma generate

# 7. Verify health
curl https://localhost/health
curl https://localhost/health/ready
```

---

## 3. Environment Setup

### Required Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `DIRECT_URL` | ✅ | Direct PG URL (for migrations, bypass pooler) |
| `REDIS_URL` | ✅ | Redis connection string |
| `JWT_ACCESS_SECRET` | ✅ | 32+ byte secret for access tokens |
| `JWT_REFRESH_SECRET` | ✅ | 32+ byte secret for refresh tokens (different from access) |
| `SPACEPAY_API_KEY` | ✅ | Space Pay API key |
| `SPACEPAY_WEBHOOK_SECRET` | ✅ | Space Pay webhook signing secret |
| `NODE_ENV` | ✅ | `production` |
| `PORT` | Optional | API port (default 3000) |
| `SOCKET_PORT` | Optional | Socket.IO port (default 3001) |

### Generate Strong Secrets
```bash
# JWT secrets (32 bytes = 256 bits)
openssl rand -base64 32

# Webhook secret (24 bytes = 192 bits)
openssl rand -base64 24
```

### Optional Configuration
See `.env.example` for all configurable variables (cache TTLs, rate limits, worker concurrency, etc.).

---

## 4. Docker Commands

### Build the image
```bash
docker build -t tournamenthub-api:latest .
docker tag tournamenthub-api:latest ghcr.io/your-org/tournamenthub-api:v1.0.0
docker push ghcr.io/your-org/tournamenthub-api:v1.0.0
```

### Common Docker Compose commands
```bash
# Start all services
docker-compose up -d

# Scale API + workers
docker-compose up -d --scale api=3 --scale worker=4

# View logs
docker-compose logs -f api
docker-compose logs -f worker
docker-compose logs -f socket

# Execute command in a service
docker-compose exec api npx prisma studio
docker-compose exec api npx prisma migrate status

# Restart a service
docker-compose restart api

# Stop all services
docker-compose down

# Stop + remove volumes (DESTRUCTIVE — loses data)
docker-compose down -v
```

---

## 5. Kubernetes Deployment

### Apply manifests
```bash
# 1. Create namespace + config
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-config.yaml

# 2. Deploy PostgreSQL + Redis (dev; use managed services in prod)
kubectl apply -f k8s/10-postgres.yaml
kubectl apply -f k8s/11-redis.yaml

# 3. Deploy API + workers + Socket.IO
kubectl apply -f k8s/20-api.yaml
kubectl apply -f k8s/30-worker.yaml
kubectl apply -f k8s/40-socket.yaml

# 4. Deploy Ingress + PDBs
kubectl apply -f k8s/50-ingress.yaml
kubectl apply -f k8s/60-pdb.yaml
```

### Update the image
```bash
# Rolling update (zero downtime)
./deploy/rolling-deploy.sh v1.2.3

# Blue-green deployment
./deploy/blue-green-deploy.sh v1.2.3

# Rollback
./deploy/rollback.sh api
```

### View resources
```bash
kubectl get pods -n tournamenthub
kubectl get hpa -n tournamenthub
kubectl logs -f deployment/api -n tournamenthub
kubectl describe pod <pod-name> -n tournamenthub
```

---

## 6. Non-Docker Deployment

### Option A: PM2 (recommended for VMs)

```bash
# 1. Install PM2
npm install -g pm2

# 2. Build the app
npm ci
npx prisma generate
npm run build

# 3. Start all processes (API + worker + socket)
pm2 start ecosystem.config.js

# 4. Save process list + enable auto-restart on reboot
pm2 save
pm2 startup

# 5. View status
pm2 status
pm2 logs
pm2 monit
```

### Option B: Systemd (for bare-metal)

```bash
# 1. Build the app (same as PM2)

# 2. Install service files
sudo bash systemd/install.sh
sudo cp /tmp/tournamenthub-*.service /etc/systemd/system/

# 3. Reload + enable + start
sudo systemctl daemon-reload
sudo systemctl enable --now tournamenthub-api tournamenthub-worker tournamenthub-socket

# 4. Check status
sudo systemctl status tournamenthub-api
journalctl -u tournamenthub-api -f
```

---

## 7. Nginx Reverse Proxy

The Nginx config is at `nginx/nginx.conf`. It provides:
- HTTPS with TLS 1.2+ (HTTP/2)
- HTTP → HTTPS redirect
- Load balancing to multiple API instances
- WebSocket proxy for Socket.IO (sticky sessions via `ip_hash`)
- Gzip compression
- Static asset caching (1 year for `_next/static/`)
- Security headers (defense in depth)
- Rate limiting (20 RPS per IP, 5 RPS for auth endpoints)
- Request size limit (10 MB)

### Start Nginx
```bash
# With Docker Compose (included)
docker-compose up -d nginx

# Standalone
docker run -d --name nginx \
  -p 80:80 -p 443:443 \
  -v $(pwd)/nginx/nginx.conf:/etc/nginx/nginx.conf:ro \
  -v $(pwd)/nginx/certs:/etc/nginx/certs:ro \
  -v $(pwd)/nginx/logs:/var/log/nginx \
  nginx:alpine
```

---

## 8. SSL/TLS Configuration

### Self-signed (development)
```bash
mkdir -p nginx/certs
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/certs/privkey.pem \
  -out nginx/certs/fullchain.pem \
  -subj "/CN=localhost"
```

### Let's Encrypt (production)
```bash
# 1. Get certificates
certbot certonly --webroot -w /var/www/certbot \
  -d api.tournamenthub.com \
  --email admin@tournamenthub.com \
  --agree-tos --no-eff-email

# 2. Copy to nginx certs directory
cp /etc/letsencrypt/live/api.tournamenthub.com/fullchain.pem nginx/certs/
cp /etc/letsencrypt/live/api.tournamenthub.com/privkey.pem nginx/certs/

# 3. Set up auto-renewal (cron)
echo "0 3 * * * certbot renew --quiet --deploy-hook 'docker restart nginx'" | crontab -
```

### TLS Configuration
The Nginx config enforces:
- TLS 1.2 + 1.3 only (TLS 1.0/1.1 disabled)
- Strong ciphers (ECDHE + AES-GCM / ChaCha20-Poly1305)
- HSTS (2 years + includeSubDomains + preload)
- OCSP stapling
- Session caching (10 MB shared)

---

## 9. Database Migration

### Run migrations (production-safe)
```bash
./deploy/migrate.sh
```

This script:
1. Validates prerequisites (DATABASE_URL, schema.prisma)
2. Validates the Prisma schema
3. Shows current migration status
4. Runs `prisma migrate deploy` (NOT `migrate dev`)
5. Generates the Prisma client
6. Verifies post-migration status

### Check migration status
```bash
./deploy/migrate.sh --status
# or
npx prisma migrate status
```

### Rollback a migration
```bash
# 1. Run the migration's rollback.sql
psql "$DIRECT_URL" -f prisma/migrations/<migration-name>/rollback.sql

# 2. Remove the migration from the Prisma migrations table
psql "$DATABASE_URL" -c "DELETE FROM _prisma_migrations WHERE migration_name = '<migration-name>';"
```

---

## 10. Backup Procedures

### Manual backup
```bash
./deploy/backup-db.sh
```

This creates a compressed backup in `backups/` with:
- Timestamped filename (`tournamenthub_YYYYMMDD_HHMMSS.sql.gz`)
- Backup verification (gzip integrity + table count)
- Retention policy (deletes backups older than 30 days)
- Optional S3 upload (set `S3_BACKUP_BUCKET`)

### Automated backups (cron)
```bash
# Daily at 2 AM
echo "0 2 * * * /opt/tournamenthub/deploy/backup-db.sh >> /var/log/tournamenthub-backup.log 2>&1" | crontab -

# Or via Kubernetes CronJob
kubectl apply -f - <<EOF
apiVersion: batch/v1
kind: CronJob
metadata:
  name: db-backup
  namespace: tournamenthub
spec:
  schedule: "0 2 * * *"
  jobTemplate:
    spec:
      template:
        spec:
          containers:
            - name: backup
              image: tournamenthub-api:latest
              command: ["./deploy/backup-db.sh"]
              envFrom:
                - secretRef:
                    name: tournamenthub-secrets
          restartPolicy: OnFailure
EOF
```

---

## 11. Restore Procedures

```bash
./deploy/restore-db.sh backups/tournamenthub_20260706_020000.sql.gz
```

This script:
1. Verifies the backup file (gzip integrity + table count)
2. Prompts for confirmation (type `RESTORE`)
3. Creates a pre-restore backup (safety net)
4. Drops + recreates the database
5. Restores from the backup
6. Verifies row counts
7. Runs Prisma migrations (ensures schema is in sync)

---

## 12. Upgrade Procedures

### Docker Compose
```bash
# 1. Pull the new image
docker-compose pull

# 2. Run migrations (if needed)
docker-compose exec api ./deploy/migrate.sh

# 3. Restart services (rolling — one at a time)
docker-compose up -d --no-deps api
docker-compose up -d --no-deps worker
docker-compose up -d --no-deps socket
```

### Kubernetes
```bash
# Rolling update (zero downtime)
./deploy/rolling-deploy.sh v1.2.3

# Blue-green (with health verification)
./deploy/blue-green-deploy.sh v1.2.3
```

### PM2
```bash
git pull origin main
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
pm2 reload all  # graceful reload (zero downtime in cluster mode)
```

---

## 13. Rollback Procedures

### Kubernetes
```bash
# Rollback to previous version
./deploy/rollback.sh all

# Or rollback individual service
./deploy/rollback.sh api
./deploy/rollback.sh worker
```

### Docker Compose
```bash
# Use the previous image tag
docker-compose down
# Edit docker-compose.yml to use the old image tag
docker-compose up -d
```

### Database rollback
```bash
# 1. Restore from the pre-restore backup
./deploy/restore-db.sh backups/pre_restore_YYYYMMDD_HHMMSS.sql.gz

# 2. Or rollback specific migration
psql "$DIRECT_URL" -f prisma/migrations/<migration>/rollback.sql
```

---

## 14. Zero-Downtime Deployment

### Rolling Updates (default)
- Kubernetes: `maxSurge: 1, maxUnavailable: 0` — never go below replicas
- PM2: `pm2 reload all` — reloads workers one at a time in cluster mode
- Docker Compose: `docker-compose up -d --no-deps api` — recreates containers

### Blue-Green Deployment
```bash
./deploy/blue-green-deploy.sh v1.2.3
```
This script:
1. Deploys the "green" version alongside "blue"
2. Waits for green to pass health checks
3. Switches the Service selector to green
4. Drains traffic from blue
5. Scales down blue
6. Instant rollback: switch back to blue

### Session Persistence
- JWT tokens are stateless — users don't lose sessions during deployment
- WebSocket connections may briefly disconnect + auto-reconnect (Socket.IO handles this)
- Active BullMQ jobs are finished before the old worker exits (graceful shutdown)

---

## 15. Monitoring Setup

### Prometheus
```yaml
# prometheus.yml
scrape_configs:
  - job_name: 'tournamenthub-api'
    kubernetes_sd_configs:
      - role: pod
        namespaces:
          names: ['tournamenthub']
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_scrape]
        action: keep
        regex: true
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_path]
        action: replace
        target_label: __metrics_path__
        regex: (.+)
```

### Grafana Dashboards
Import these dashboard JSON models (create from the metrics at `/api/metrics`):
1. **API Performance** — RPS, latency P50/P95/P99, error rate
2. **Database Performance** — query latency, slow queries, connections
3. **Redis Performance** — latency, memory, cache hit/miss
4. **Payment Monitoring** — deposits, webhooks, processing time
5. **Wallet Operations** — credits, debits, withdrawals
6. **Tournament Activity** — joins, completion, prizes
7. **Queue Monitoring** — waiting/active/failed jobs, DLQ size
8. **System Resources** — CPU, memory, event loop

### Alert Rules
```yaml
# Alertmanager rules
groups:
  - name: tournamenthub
    rules:
      - alert: HighErrorRate
        expr: rate(api_errors_total[5m]) / rate(http_requests_total[5m]) > 0.05
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "API error rate > 5%"

      - alert: DatabaseDown
        expr: db_active_connections == 0
        for: 1m
        labels:
          severity: critical

      - alert: RedisDown
        expr: redis_connected_clients == 0
        for: 1m
        labels:
          severity: critical

      - alert: QueueBacklog
        expr: bullmq_waiting_jobs > 100
        for: 5m
        labels:
          severity: warning
```

---

## 16. Troubleshooting

### API won't start
```bash
# Check logs
docker-compose logs api
# or
kubectl logs deployment/api -n tournamenthub

# Common issues:
# - DATABASE_URL not set → check .env / Secret
# - Prisma client not generated → run npx prisma generate
# - Port already in use → check PORT env var
```

### Database connection failed
```bash
# Test connectivity
psql "$DATABASE_URL" -c "SELECT 1;"

# Check pool usage
psql "$DATABASE_URL" -c "SELECT count(*) FROM pg_stat_activity;"

# Check if migrations are applied
npx prisma migrate status
```

### Redis connection failed
```bash
# Test connectivity
redis-cli -u "$REDIS_URL" ping

# Check Redis info
redis-cli -u "$REDIS_URL" info

# If Redis is down:
# - Cache falls back to PostgreSQL (logged)
# - Rate limiter uses fail_open/closed per endpoint
# - BullMQ jobs pause (workers wait)
# - Socket.IO runs in single-instance mode
```

### Health check failing
```bash
# Check what's failing
curl https://localhost/health/ready

# Response includes per-dependency status:
# {
#   "status": "not_ready",
#   "checks": {
#     "postgres": {"status": "down", "error": "..."},
#     "redis": {"status": "up", "latencyMs": 2},
#     ...
#   }
# }
```

### High memory usage
```bash
# Check pod memory
kubectl top pods -n tournamenthub

# Check Node.js heap
kubectl exec -it <pod> -- node -e "console.log(process.memoryUsage())"

# Solutions:
# - Increase memory limit in k8s/20-api.yaml
# - Scale horizontally (increase HPA maxReplicas)
# - Check for memory leaks (heap snapshots)
```

### BullMQ jobs not processing
```bash
# Check job counts
kubectl exec -it deployment/api -n tournamenthub -- \
  node -e "const {getQueue, QUEUE_NAMES} = require('./dist/lib/queue'); \
    getQueue('notifications').getJobCounts().then(console.log)"

# Check worker logs
kubectl logs deployment/worker -n tournamenthub

# Check if Redis is available
kubectl exec -it deployment/worker -n tournamenthub -- \
  redis-cli -u "$REDIS_URL" ping
```

---

## 17. Production Validation

Before deploying to production, run:

```bash
./deploy/validate.sh
```

This checks:
- ✅ All required environment variables are set
- ✅ JWT secrets are strong (32+ chars, not placeholders)
- ✅ JWT access + refresh secrets are different
- ✅ Node.js 18+ is installed
- ✅ Prisma client is generated
- ✅ PostgreSQL is reachable
- ✅ Redis is reachable
- ✅ Migrations directory exists
- ✅ Critical files exist (next.config.ts, schema.prisma, Dockerfile, etc.)
- ✅ `.env` is not tracked by git
- ✅ `.env` is in `.gitignore`
- ✅ TypeScript compiles without errors

**Deployment must fail if validation fails.**

---

## Additional Resources

- [Architecture Documentation](ARCHITECTURE.md) — system design + scaling
- [Security Audit Report](SECURITY-AUDIT.md) — OWASP Top 10 compliance
- [Disaster Recovery](DISASTER-RECOVERY.md) — recovery procedures
- [Prisma Documentation](https://www.prisma.io/docs) — ORM reference
- [BullMQ Documentation](https://docs.bullmq.io) — background jobs
- [Socket.IO Documentation](https://socket.io/docs/v4/) — real-time
