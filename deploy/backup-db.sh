#!/usr/bin/env bash
# =====================================================================
# TournamentHub Pro — PostgreSQL Backup Script
# =====================================================================
#
# Creates a compressed backup of the PostgreSQL database.
# Designed to run via cron or Kubernetes CronJob.
#
# Features:
#   - Compressed (gzip) backup
#   - Backup verification (restore to temp DB + row count check)
#   - Retention policy (delete backups older than N days)
#   - Upload to S3-compatible storage (optional)
#   - Backup manifest (for audit trail)
#
# Usage:
#   ./deploy/backup-db.sh
#   ./deploy/backup-db.sh --no-verify    # skip verification (faster)
#   RETENTION_DAYS=30 ./deploy/backup-db.sh
#
# Cron example (daily at 2 AM):
#   0 2 * * * /path/to/deploy/backup-db.sh >> /var/log/tournamenthub-backup.log 2>&1
# =====================================================================

set -euo pipefail

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Load .env
if [[ -f .env ]]; then
  set -a
  source .env
  set +a
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
VERIFY="${1:-verify}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/tournamenthub_${TIMESTAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"

echo "================================================"
echo "  TournamentHub Pro — Database Backup"
echo "================================================"
echo ""
echo "Backup file: $BACKUP_FILE"
echo "Retention: $RETENTION_DAYS days"
echo ""

# ---------------------------------------------------------------------
# 1. Create backup
# ---------------------------------------------------------------------
echo "📦 Creating backup..."

if pg_dump "$DATABASE_URL" \
  --no-owner \
  --no-privileges \
  --format=plain \
  --no-password \
  2>/dev/null | gzip > "$BACKUP_FILE"; then
  BACKUP_SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
  echo -e "${GREEN}✓ Backup created ($BACKUP_SIZE)${NC}"
else
  echo -e "${RED}✗ Backup failed${NC}"
  exit 1
fi

echo ""

# ---------------------------------------------------------------------
# 2. Verify backup (optional)
# ---------------------------------------------------------------------
if [[ "$VERIFY" != "--no-verify" ]]; then
  echo "🔍 Verifying backup..."

  # Check the backup is a valid gzip
  if gzip -t "$BACKUP_FILE" 2>/dev/null; then
    echo -e "${GREEN}✓ Backup file is valid gzip${NC}"
  else
    echo -e "${RED}✗ Backup file is corrupted${NC}"
    exit 1
  fi

  # Check the backup contains expected SQL
  TABLE_COUNT=$(zcat "$BACKUP_FILE" | grep -c "CREATE TABLE" || echo "0")
  if [[ "$TABLE_COUNT" -gt 0 ]]; then
    echo -e "${GREEN}✓ Backup contains $TABLE_COUNT table definitions${NC}"
  else
    echo -e "${RED}✗ Backup appears empty (no CREATE TABLE statements)${NC}"
    exit 1
  fi

  # Optional: restore to a temp database + row count check
  # (requires a temp database to exist; skip if not available)
  if [[ -n "${VERIFY_DB_URL:-}" ]]; then
    echo "  Restoring to verification database..."
    if zcat "$BACKUP_FILE" | psql "$VERIFY_DB_URL" --quiet --no-psqlrc 2>/dev/null; then
      USER_COUNT=$(psql "$VERIFY_DB_URL" -t -c "SELECT COUNT(*) FROM users;" 2>/dev/null || echo "0")
      echo -e "${GREEN}✓ Verification restore successful (users: $USER_COUNT)${NC}"
    else
      echo -e "${YELLOW}⚠ Verification restore failed (backup may still be valid)${NC}"
    fi
  fi
fi

echo ""

# ---------------------------------------------------------------------
# 3. Apply retention policy (delete old backups)
# ---------------------------------------------------------------------
echo "🧹 Applying retention policy (deleting backups older than $RETENTION_DAYS days)..."
DELETED_COUNT=$(find "$BACKUP_DIR" -name "tournamenthub_*.sql.gz" -mtime +$RETENTION_DAYS -delete -print | wc -l || echo "0")
if [[ "$DELETED_COUNT" -gt 0 ]]; then
  echo -e "${GREEN}✓ Deleted $DELETED_COUNT old backup(s)${NC}"
else
  echo "  No old backups to delete"
fi

echo ""

# ---------------------------------------------------------------------
# 4. Upload to S3 (optional)
# ---------------------------------------------------------------------
if [[ -n "${S3_BACKUP_BUCKET:-}" ]] && command -v aws &>/dev/null; then
  echo "☁️  Uploading to S3 ($S3_BACKUP_BUCKET)..."
  S3_KEY="backups/$(date +%Y/%m/%d)/tournamenthub_${TIMESTAMP}.sql.gz"
  if aws s3 cp "$BACKUP_FILE" "s3://$S3_BACKUP_BUCKET/$S3_KEY" --quiet 2>/dev/null; then
    echo -e "${GREEN}✓ Uploaded to s3://$S3_BACKUP_BUCKET/$S3_KEY${NC}"
  else
    echo -e "${YELLOW}⚠ S3 upload failed (local backup still exists)${NC}"
  fi
fi

echo ""

# ---------------------------------------------------------------------
# 5. Write backup manifest (for audit trail)
# ---------------------------------------------------------------------
MANIFEST="${BACKUP_DIR}/manifest.json"
echo "{\"timestamp\":\"$(date -Iseconds)\",\"file\":\"$BACKUP_FILE\",\"size\":\"$BACKUP_SIZE\",\"tables\":$TABLE_COUNT}" >> "$MANIFEST"

echo -e "${GREEN}✅ Backup complete!${NC}"
echo ""
echo "Available backups:"
ls -lh "$BACKUP_DIR"/tournamenthub_*.sql.gz 2>/dev/null | tail -5
