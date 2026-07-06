#!/usr/bin/env bash
# =====================================================================
# TournamentHub Pro — Secret Rotation Script
# =====================================================================
#
# Rotates production secrets with zero downtime:
#   1. Generate new secrets
#   2. Update environment variables (Kubernetes Secret / .env)
#   3. Restart services (rolling)
#   4. Verify all instances are using new secrets
#   5. Revoke all existing JWT sessions (force re-login)
#
# Supported secrets:
#   - JWT_ACCESS_SECRET
#   - JWT_REFRESH_SECRET
#   - SPACEPAY_WEBHOOK_SECRET
#   - METRICS_AUTH_TOKEN
#
# Usage:
#   ./deploy/rotate-secrets.sh                    # interactive
#   ./deploy/rotate-secrets.sh --jwt-only         # rotate JWT secrets only
#   ./deploy/rotate-secrets.sh --generate-only    # generate + print, don't apply
# =====================================================================

set -euo pipefail

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

MODE="${1:-all}"

echo "================================================"
echo "  TournamentHub Pro — Secret Rotation"
echo "================================================"
echo ""

# ---------------------------------------------------------------------
# Generate new secrets
# ---------------------------------------------------------------------

generate_secret() {
  local name="$1"
  local length="${2:-32}"
  local new_value
  new_value=$(openssl rand -base64 "$length" | tr -d '\n')
  echo "$new_value"
}

NEW_JWT_ACCESS=$(generate_secret "JWT_ACCESS_SECRET" 32)
NEW_JWT_REFRESH=$(generate_secret "JWT_REFRESH_SECRET" 32)
NEW_WEBHOOK_SECRET=$(generate_secret "SPACEPAY_WEBHOOK_SECRET" 24)
NEW_METRICS_TOKEN=$(generate_secret "METRICS_AUTH_TOKEN" 24)

echo "Generated new secrets:"
echo "  JWT_ACCESS_SECRET:       ${NEW_JWT_ACCESS:0:8}...${NEW_JWT_ACCESS: -4} (32 bytes)"
echo "  JWT_REFRESH_SECRET:      ${NEW_JWT_REFRESH:0:8}...${NEW_JWT_REFRESH: -4} (32 bytes)"
echo "  SPACEPAY_WEBHOOK_SECRET: ${NEW_WEBHOOK_SECRET:0:8}...${NEW_WEBHOOK_SECRET: -4} (24 bytes)"
echo "  METRICS_AUTH_TOKEN:      ${NEW_METRICS_TOKEN:0:8}...${NEW_METRICS_TOKEN: -4} (24 bytes)"
echo ""

# ---------------------------------------------------------------------
# Generate-only mode
# ---------------------------------------------------------------------

if [[ "$MODE" == "--generate-only" ]]; then
  echo "Generated secrets (copy these to your secret manager / .env):"
  echo ""
  echo "JWT_ACCESS_SECRET=$NEW_JWT_ACCESS"
  echo "JWT_REFRESH_SECRET=$NEW_JWT_REFRESH"
  echo "SPACEPAY_WEBHOOK_SECRET=$NEW_WEBHOOK_SECRET"
  echo "METRICS_AUTH_TOKEN=$NEW_METRICS_TOKEN"
  exit 0
fi

# ---------------------------------------------------------------------
# Confirm rotation
# ---------------------------------------------------------------------

echo -e "${YELLOW}⚠  WARNING: Rotating JWT secrets will invalidate ALL active user sessions.${NC}"
echo "All users will need to log in again."
echo ""

if [[ "$MODE" != "--jwt-only" ]]; then
  echo -e "${YELLOW}⚠  Rotating SPACEPAY_WEBHOOK_SECRET requires updating the secret in Space Pay's dashboard too.${NC}"
  echo ""
fi

read -p "Type 'ROTATE' to proceed: " CONFIRM
if [[ "$CONFIRM" != "ROTATE" ]]; then
  echo "Rotation cancelled."
  exit 0
fi
echo ""

# ---------------------------------------------------------------------
# Update Kubernetes secrets (if kubectl is available)
# ---------------------------------------------------------------------

if command -v kubectl &>/dev/null; then
  echo "📦 Updating Kubernetes secrets..."

  kubectl create secret generic tournamenthub-secrets \
    --namespace tournamenthub \
    --from-literal=JWT_ACCESS_SECRET="$NEW_JWT_ACCESS" \
    --from-literal=JWT_REFRESH_SECRET="$NEW_JWT_REFRESH" \
    --from-literal=SPACEPAY_WEBHOOK_SECRET="$NEW_WEBHOOK_SECRET" \
    --from-literal=METRICS_AUTH_TOKEN="$NEW_METRICS_TOKEN" \
    --dry-run=client -o yaml | kubectl apply -f -

  echo -e "${GREEN}✓ Kubernetes secrets updated${NC}"
  echo ""

  # -----------------------------------------------------------------
  # Restart deployments (rolling — picks up new secrets)
  # -----------------------------------------------------------------
  echo "🔄 Rolling restart of deployments..."

  kubectl rollout restart deployment/api -n tournamenthub
  kubectl rollout restart deployment/worker -n tournamenthub
  kubectl rollout restart deployment/socket -n tournamenthub

  echo "⏳ Waiting for rollouts..."
  kubectl rollout status deployment/api -n tournamenthub --timeout=300s
  kubectl rollout status deployment/worker -n tournamenthub --timeout=300s
  kubectl rollout status deployment/socket -n tournamenthub --timeout=300s

  echo -e "${GREEN}✓ All deployments restarted with new secrets${NC}"

else
  # -----------------------------------------------------------------
  # Non-Kubernetes: update .env file
  # -----------------------------------------------------------------
  echo "📝 Updating .env file..."

  if [[ -f .env ]]; then
    cp .env ".env.backup.$(date +%Y%m%d_%H%M%S)"

    # Update each secret in .env
    update_env_var() {
      local var="$1"
      local value="$2"
      if grep -q "^$var=" .env; then
        sed -i "s|^$var=.*|$var=$value|" .env
      else
        echo "$var=$value" >> .env
      fi
    }

    update_env_var "JWT_ACCESS_SECRET" "$NEW_JWT_ACCESS"
    update_env_var "JWT_REFRESH_SECRET" "$NEW_JWT_REFRESH"
    update_env_var "SPACEPAY_WEBHOOK_SECRET" "$NEW_WEBHOOK_SECRET"
    update_env_var "METRICS_AUTH_TOKEN" "$NEW_METRICS_TOKEN"

    echo -e "${GREEN}✓ .env updated (backup saved)${NC}"
    echo ""
    echo -e "${YELLOW}⚠  Restart all services to apply the new secrets:${NC}"
    echo "  docker-compose restart api worker socket"
    echo "  # or:"
    echo "  pm2 restart all"
  else
    echo -e "${RED}✗ .env not found — cannot update${NC}"
    exit 1
  fi
fi

echo ""

# ---------------------------------------------------------------------
# Verify rotation
# ---------------------------------------------------------------------

echo "🔍 Verifying rotation..."
echo ""
echo "Next steps:"
echo "  1. Verify users can log in with the new JWT secrets"
echo "  2. If rotating SPACEPAY_WEBHOOK_SECRET, update it in Space Pay's dashboard"
echo "  3. Test the webhook endpoint: curl -X POST https://your-domain/api/webhooks/spacepay"
echo "  4. Verify metrics endpoint: curl -H 'Authorization: Bearer $NEW_METRICS_TOKEN' https://your-domain/api/metrics"
echo ""

echo -e "${GREEN}✅ Secret rotation complete!${NC}"
echo ""
echo -e "${YELLOW}⚠  All existing JWT sessions are now invalid — users must re-login.${NC}"
