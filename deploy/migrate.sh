#!/usr/bin/env bash
# =====================================================================
# TournamentHub Pro — Database Migration Script
# =====================================================================
#
# Safely runs Prisma migrations in production:
#   1. Pre-migration validation (DB connectivity, schema validity)
#   2. Run migrations (prisma migrate deploy)
#   3. Post-migration validation (status check)
#   4. Generate Prisma client
#
# Safety:
#   - Uses `migrate deploy` (NOT `migrate dev`) — production-safe
#   - Never drops data automatically
#   - If migration fails, reports the error + rollback instructions
#
# Usage:
#   ./deploy/migrate.sh
#   ./deploy/migrate.sh --status    # check migration status only
# =====================================================================

set -euo pipefail

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Load .env if it exists
if [[ -f .env ]]; then
  set -a
  source .env
  set +a
fi

MODE="${1:-migrate}"

echo "================================================"
echo "  TournamentHub Pro — Database Migration"
echo "================================================"
echo ""

# ---------------------------------------------------------------------
# 1. Validate prerequisites
# ---------------------------------------------------------------------
echo "📋 Validating prerequisites..."

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo -e "${RED}✗ DATABASE_URL is not set${NC}"
  exit 1
fi

if [[ -z "${DIRECT_URL:-}" ]]; then
  echo -e "${YELLOW}⚠ DIRECT_URL is not set — using DATABASE_URL for migrations${NC}"
  export DIRECT_URL="$DATABASE_URL"
fi

if [[ ! -f "prisma/schema.prisma" ]]; then
  echo -e "${RED}✗ prisma/schema.prisma not found${NC}"
  exit 1
fi

echo -e "${GREEN}✓ Prerequisites OK${NC}"
echo ""

# ---------------------------------------------------------------------
# 2. Validate schema
# ---------------------------------------------------------------------
echo "🔍 Validating Prisma schema..."
if npx prisma validate 2>&1 | tail -1; then
  echo -e "${GREEN}✓ Schema is valid${NC}"
else
  echo -e "${RED}✗ Schema validation failed${NC}"
  exit 1
fi
echo ""

# ---------------------------------------------------------------------
# 3. Check current migration status
# ---------------------------------------------------------------------
echo "📊 Current migration status:"
npx prisma migrate status 2>&1 || true
echo ""

# ---------------------------------------------------------------------
# 4. Status-only mode
# ---------------------------------------------------------------------
if [[ "$MODE" == "--status" ]]; then
  echo -e "${GREEN}✓ Status check complete${NC}"
  exit 0
fi

# ---------------------------------------------------------------------
# 5. Run migrations (production-safe: `deploy`, not `dev`)
# ---------------------------------------------------------------------
echo "🚀 Running migrations (prisma migrate deploy)..."
echo ""

if npx prisma migrate deploy 2>&1; then
  echo ""
  echo -e "${GREEN}✓ Migrations applied successfully${NC}"
else
  echo ""
  echo -e "${RED}✗ Migration failed!${NC}"
  echo ""
  echo "Rollback instructions:"
  echo "  1. Identify the failed migration in prisma/migrations/"
  echo "  2. Run the rollback SQL: psql \"\$DIRECT_URL\" -f prisma/migrations/<migration>/rollback.sql"
  echo "  3. Mark the migration as rolled back in the _prisma_migrations table:"
  echo "     DELETE FROM _prisma_migrations WHERE migration_name = '<migration>';"
  exit 1
fi

echo ""

# ---------------------------------------------------------------------
# 6. Generate Prisma client (in case schema changed)
# ---------------------------------------------------------------------
echo "🔧 Generating Prisma client..."
if npx prisma generate 2>&1 | tail -1; then
  echo -e "${GREEN}✓ Prisma client generated${NC}"
else
  echo -e "${YELLOW}⚠ Prisma client generation failed (may not be needed)${NC}"
fi
echo ""

# ---------------------------------------------------------------------
# 7. Post-migration status check
# ---------------------------------------------------------------------
echo "📊 Post-migration status:"
npx prisma migrate status 2>&1 || true
echo ""

echo -e "${GREEN}✅ Migration complete!${NC}"
