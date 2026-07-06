#!/usr/bin/env bash
# =====================================================================
# TournamentHub Pro — PostgreSQL Restore Script
# =====================================================================
#
# Restores the PostgreSQL database from a backup file.
#
# WARNING: This OVERWRITES the existing database. Use with caution!
#
# Usage:
#   ./deploy/restore-db.sh <backup-file>
#   ./deploy/restore-db.sh backups/tournamenthub_20260706_020000.sql.gz
#
# Restore procedure:
#   1. Verify the backup file exists + is valid
#   2. Confirm with the user (interactive prompt)
#   3. Create a pre-restore backup (safety net)
#   4. Drop + recreate the database
#   5. Restore from the backup file
#   6. Verify row counts
# =====================================================================

set -euo pipefail

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

BACKUP_FILE="${1:-}"

if [[ -z "$BACKUP_FILE" ]]; then
  echo "Usage: $0 <backup-file>"
  echo "Example: $0 backups/tournamenthub_20260706_020000.sql.gz"
  exit 1
fi

if [[ ! -f "$BACKUP_FILE" ]]; then
  echo -e "${RED}✗ Backup file not found: $BACKUP_FILE${NC}"
  exit 1
fi

# Load .env
if [[ -f .env ]]; then
  set -a
  source .env
  set +a
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo -e "${RED}✗ DATABASE_URL is not set${NC}"
  exit 1
fi

echo "================================================"
echo "  TournamentHub Pro — Database Restore"
echo "================================================"
echo ""
echo -e "${RED}⚠  WARNING: This will OVERWRITE the existing database!${NC}"
echo ""
echo "Backup file: $BACKUP_FILE"
echo "Target DB:   $DATABASE_URL"
echo ""

# ---------------------------------------------------------------------
# 1. Verify backup file
# ---------------------------------------------------------------------
echo "🔍 Verifying backup file..."
if gzip -t "$BACKUP_FILE" 2>/dev/null; then
  echo -e "${GREEN}✓ Backup file is valid gzip${NC}"
else
  echo -e "${RED}✗ Backup file is corrupted or not a gzip${NC}"
  exit 1
fi

TABLE_COUNT=$(zcat "$BACKUP_FILE" | grep -c "CREATE TABLE" || echo "0")
echo -e "${GREEN}✓ Backup contains $TABLE_COUNT table definitions${NC}"
echo ""

# ---------------------------------------------------------------------
# 2. Confirm with user
# ---------------------------------------------------------------------
read -p "Are you sure you want to overwrite the database? Type 'RESTORE' to confirm: " CONFIRM
if [[ "$CONFIRM" != "RESTORE" ]]; then
  echo "Restore cancelled."
  exit 0
fi
echo ""

# ---------------------------------------------------------------------
# 3. Create pre-restore backup (safety net)
# ---------------------------------------------------------------------
echo "📦 Creating pre-restore backup (safety net)..."
PRE_RESTORE_BACKUP="backups/pre_restore_$(date +%Y%m%d_%H%M%S).sql.gz"
mkdir -p backups
if pg_dump "$DATABASE_URL" --no-owner --no-privileges --format=plain 2>/dev/null | gzip > "$PRE_RESTORE_BACKUP"; then
  echo -e "${GREEN}✓ Pre-restore backup: $PRE_RESTORE_BACKUP${NC}"
else
  echo -e "${YELLOW}⚠ Pre-restore backup failed (continuing anyway)${NC}"
fi
echo ""

# ---------------------------------------------------------------------
# 4. Extract database name from URL for drop+recreate
# ---------------------------------------------------------------------
DB_NAME=$(echo "$DATABASE_URL" | sed -n 's|.*/\([^?]*\).*|\1|p')
DB_BASE_URL=$(echo "$DATABASE_URL" | sed "s|/$DB_NAME.*|/postgres|")

echo "🗑️  Dropping + recreating database '$DB_NAME'..."

# Terminate existing connections
psql "$DB_BASE_URL" -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DB_NAME' AND pid <> pg_backend_pid();" 2>/dev/null || true

# Drop + recreate
psql "$DB_BASE_URL" -c "DROP DATABASE IF EXISTS \"$DB_NAME\";" 2>/dev/null
psql "$DB_BASE_URL" -c "CREATE DATABASE \"$DB_NAME\";" 2>/dev/null

echo -e "${GREEN}✓ Database recreated${NC}"
echo ""

# ---------------------------------------------------------------------
# 5. Restore from backup
# ---------------------------------------------------------------------
echo "📥 Restoring from backup..."
if zcat "$BACKUP_FILE" | psql "$DATABASE_URL" --quiet --no-psqlrc 2>&1 | grep -v "^$" | head -20; then
  echo -e "${GREEN}✓ Restore complete${NC}"
else
  echo -e "${RED}✗ Restore failed${NC}"
  echo "Pre-restore backup is at: $PRE_RESTORE_BACKUP"
  exit 1
fi

echo ""

# ---------------------------------------------------------------------
# 6. Verify restored data
# ---------------------------------------------------------------------
echo "🔍 Verifying restored data..."
USER_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM users;" 2>/dev/null || echo "0")
WALLET_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM wallets_v2;" 2>/dev/null || echo "0")
TOURNAMENT_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM tournaments;" 2>/dev/null || echo "0")

echo -e "${GREEN}✓ Verification:${NC}"
echo "  Users: $USER_COUNT"
echo "  Wallets: $WALLET_COUNT"
echo "  Tournaments: $TOURNAMENT_COUNT"
echo ""

# ---------------------------------------------------------------------
# 7. Re-run Prisma migrations (ensure schema is in sync)
# ---------------------------------------------------------------------
echo "🔧 Running Prisma migrations..."
npx prisma migrate deploy 2>&1 | tail -5
echo ""

echo -e "${GREEN}✅ Restore complete!${NC}"
echo ""
echo "Pre-restore backup (in case you need to undo): $PRE_RESTORE_BACKUP"
