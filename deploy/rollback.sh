#!/usr/bin/env bash
# =====================================================================
# TournamentHub Pro — Rollback Script
# =====================================================================
#
# Rolls back to the previous deployment version.
#
# Usage:
#   ./deploy/rollback.sh [api|worker|socket|all]
# =====================================================================

set -euo pipefail

TARGET="${1:-all}"
NAMESPACE="tournamenthub"

rollback() {
  local deploy="$1"
  echo "⏪ Rolling back ${deploy}..."
  kubectl rollout undo deployment/"${deploy}" -n "${NAMESPACE}"
  kubectl rollout status deployment/"${deploy}" -n "${NAMESPACE}" --timeout=300s
  echo "✅ ${deploy} rolled back"
}

case "${TARGET}" in
  api|worker|socket)
    rollback "${TARGET}"
    ;;
  all)
    rollback api
    rollback worker
    rollback socket
    ;;
  *)
    echo "Usage: $0 [api|worker|socket|all]"
    exit 1
    ;;
esac

echo ""
echo "📋 Current rollout history:"
kubectl rollout history deployment/api -n "${NAMESPACE}" | tail -5
