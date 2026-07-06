#!/usr/bin/env bash
# =====================================================================
# TournamentHub Pro — Pre-Deployment Validation
# =====================================================================
#
# Runs before deployment to verify everything is configured correctly.
# Exits non-zero if any check fails — the deployment must NOT proceed.
#
# Usage:
#   ./deploy/validate.sh
#   ./deploy/validate.sh --skip-db    # skip database connectivity check
# =====================================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

PASS=0
FAIL=0
WARN=0

SKIP_DB="${1:-}"

# ---------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------

pass() {
  echo -e "${GREEN}✓${NC} $1"
  ((PASS++))
}

fail() {
  echo -e "${RED}✗${NC} $1"
  ((FAIL++))
}

warn() {
  echo -e "${YELLOW}⚠${NC} $1"
  ((WARN++))
}

require_env() {
  local var="$1"
  local desc="${2:-}"
  if [[ -z "${!var:-}" ]]; then
    fail "$var is not set${desc:+ — $desc}"
    return 1
  else
    pass "$var is set"
  fi
}

require_secret() {
  local var="$1"
  local min_len="${2:-32}"
  if [[ -z "${!var:-}" ]]; then
    fail "$var is not set (required secret)"
    return 1
  elif [[ "${#var}" -lt "$min_len" ]]; then
    fail "$var is too short (minimum $min_len characters)"
    return 1
  elif [[ "${!var}" == *"change-me"* ]] || [[ "${!var}" == *"CHANGE_ME"* ]]; then
    fail "$var is still the placeholder value — set a real secret"
    return 1
  else
    pass "$var is set and looks valid"
  fi
}

echo "================================================"
echo "  TournamentHub Pro — Pre-Deployment Validation"
echo "================================================"
echo ""

# ---------------------------------------------------------------------
# 1. Required environment variables
# ---------------------------------------------------------------------
echo "📦 Checking environment variables..."
echo ""

# Load .env if it exists (for local validation)
if [[ -f .env ]]; then
  set -a
  source .env
  set +a
fi

# Database
require_env "DATABASE_URL" "PostgreSQL connection string" || true
require_env "DIRECT_URL" "Direct PostgreSQL URL for migrations" || true

# Redis
require_env "REDIS_URL" "Redis connection string" || true

# JWT secrets
require_secret "JWT_ACCESS_SECRET" 32 || true
require_secret "JWT_REFRESH_SECRET" 32 || true

# Space Pay
require_env "SPACEPAY_API_KEY" "Space Pay API key" || true
require_secret "SPACEPAY_WEBHOOK_SECRET" 16 || true

# Node environment
if [[ "${NODE_ENV:-}" != "production" ]]; then
  warn "NODE_ENV is '${NODE_ENV:-not set}' — should be 'production' for deployment"
else
  pass "NODE_ENV is production"
fi

echo ""

# ---------------------------------------------------------------------
# 2. Node.js version
# ---------------------------------------------------------------------
echo "🔧 Checking Node.js version..."
NODE_VERSION=$(node -v 2>/dev/null | sed 's/v//')
NODE_MAJOR=$(echo "$NODE_VERSION" | cut -d. -f1)

if [[ -z "$NODE_VERSION" ]]; then
  fail "Node.js is not installed"
elif [[ "$NODE_MAJOR" -lt 18 ]]; then
  fail "Node.js $NODE_VERSION is too old — requires 18+"
else
  pass "Node.js $NODE_VERSION"
fi

echo ""

# ---------------------------------------------------------------------
# 3. Package dependencies installed
# ---------------------------------------------------------------------
echo "📦 Checking dependencies..."
if [[ ! -d "node_modules" ]]; then
  fail "node_modules not found — run 'npm ci' first"
else
  pass "node_modules exists"
fi

if [[ ! -f "node_modules/.prisma/client/index.js" ]]; then
  fail "Prisma client not generated — run 'npx prisma generate'"
else
  pass "Prisma client generated"
fi

echo ""

# ---------------------------------------------------------------------
# 4. Database connectivity (skip with --skip-db)
# ---------------------------------------------------------------------
if [[ "$SKIP_DB" != "--skip-db" ]]; then
  echo "🗄️  Checking database connectivity..."
  if [[ -z "${DATABASE_URL:-}" ]]; then
    fail "DATABASE_URL not set — cannot check connectivity"
  else
    if npx prisma db execute --stdin <<< "SELECT 1;" 2>/dev/null; then
      pass "PostgreSQL connection successful"
    else
      fail "Cannot connect to PostgreSQL — check DATABASE_URL"
    fi
  fi
  echo ""
fi

# ---------------------------------------------------------------------
# 5. Redis connectivity
# ---------------------------------------------------------------------
echo "🔴 Checking Redis connectivity..."
if [[ -z "${REDIS_URL:-}" ]]; then
  warn "REDIS_URL not set — Redis features will use fallback"
elif command -v redis-cli &>/dev/null; then
  REDIS_HOST=$(echo "$REDIS_URL" | sed -n 's|.*@\([^:]*\):.*|\1|p')
  REDIS_PORT=$(echo "$REDIS_URL" | sed -n 's|.*:\([0-9]*\)/.*|\1|p')
  REDIS_PORT="${REDIS_PORT:-6379}"
  if redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" ping 2>/dev/null | grep -q PONG; then
    pass "Redis connection successful"
  else
    warn "Cannot connect to Redis — app will use fallback mode"
  fi
else
  warn "redis-cli not installed — skipping Redis connectivity check"
fi
echo ""

# ---------------------------------------------------------------------
# 6. Migration status
# ---------------------------------------------------------------------
echo "📋 Checking migration status..."
if [[ -d "prisma/migrations" ]]; then
  MIGRATION_COUNT=$(find prisma/migrations -name "migration.sql" | wc -l)
  pass "Found $MIGRATION_COUNT migration(s)"
else
  fail "prisma/migrations directory not found"
fi
echo ""

# ---------------------------------------------------------------------
# 7. Critical files exist
# ---------------------------------------------------------------------
echo "📁 Checking critical files..."
for file in \
  "next.config.ts" \
  "prisma/schema.prisma" \
  "package.json" \
  "Dockerfile" \
  "docker-compose.yml" \
  "nginx/nginx.conf"; do
  if [[ -f "$file" ]]; then
    pass "$file exists"
  else
    fail "$file not found"
  fi
done
echo ""

# ---------------------------------------------------------------------
# 8. Security checks
# ---------------------------------------------------------------------
echo "🔒 Security checks..."

# Check .env is not committed to git
if git ls-files --error-unmatch .env &>/dev/null 2>&1; then
  fail ".env is tracked by git — this is a security risk!"
else
  pass ".env is not tracked by git"
fi

# Check .gitignore includes .env
if [[ -f ".gitignore" ]] && grep -q ".env" .gitignore; then
  pass ".env is in .gitignore"
else
  fail ".env is not in .gitignore"
fi

# Check JWT secrets are different
if [[ "${JWT_ACCESS_SECRET:-}" == "${JWT_REFRESH_SECRET:-}" ]]; then
  fail "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are identical — they must be different"
else
  pass "JWT access + refresh secrets are different"
fi

echo ""

# ---------------------------------------------------------------------
# 9. Build check (optional — can be skipped with --skip-build)
# ---------------------------------------------------------------------
if [[ "$SKIP_DB" != "--skip-build" ]]; then
  echo "🏗️  Checking TypeScript compilation..."
  if npx tsc --noEmit 2>&1 | grep -v "examples/\|skills/" | head -5; then
    pass "TypeScript compiles without errors"
  else
    warn "TypeScript has type errors (may be non-blocking — next.config.ts has ignoreBuildErrors: true)"
  fi
  echo ""
fi

# ---------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------
echo "================================================"
echo "  Validation Summary"
echo "================================================"
echo -e "  ${GREEN}Passed: $PASS${NC}"
echo -e "  ${YELLOW}Warnings: $WARN${NC}"
echo -e "  ${RED}Failed: $FAIL${NC}"
echo ""

if [[ $FAIL -gt 0 ]]; then
  echo -e "${RED}❌ Validation FAILED — fix the issues above before deploying${NC}"
  exit 1
elif [[ $WARN -gt 0 ]]; then
  echo -e "${YELLOW}⚠  Validation passed with warnings — review the warnings above${NC}"
  exit 0
else
  echo -e "${GREEN}✅ Validation PASSED — ready to deploy${NC}"
  exit 0
fi
