#!/usr/bin/env bash
# =====================================================================
# TournamentHub Pro — Rolling Deployment Script
# =====================================================================
#
# Performs a zero-downtime rolling deployment to Kubernetes.
#
# Usage:
#   ./deploy/rolling-deploy.sh <image-tag>
#   ./deploy/rolling-deploy.sh v1.2.3
#
# Prerequisites:
#   - kubectl configured with cluster access
#   - Docker image built + pushed to registry
#   - k8s/ manifests applied at least once
# =====================================================================

set -euo pipefail

IMAGE_TAG="${1:-}"
if [[ -z "$IMAGE_TAG" ]]; then
  echo "Usage: $0 <image-tag>"
  echo "Example: $0 v1.2.3"
  exit 1
fi

REGISTRY="${REGISTRY:-ghcr.io/tournamenthub}"
IMAGE="${REGISTRY}/tournamenthub-api:${IMAGE_TAG}"

echo "🚀 Rolling deployment: ${IMAGE}"
echo ""

# ---------------------------------------------------------------------
# 1. Update the image in all deployments
# ---------------------------------------------------------------------
echo "📦 Updating API deployment..."
kubectl set image deployment/api api="${IMAGE}" -n tournamenthub

echo "📦 Updating worker deployment..."
kubectl set image deployment/worker worker="${IMAGE}" -n tournamenthub

echo "📦 Updating socket deployment..."
kubectl set image deployment/socket socket="${IMAGE}" -n tournamenthub

# ---------------------------------------------------------------------
# 2. Wait for rollouts to complete
# ---------------------------------------------------------------------
echo ""
echo "⏳ Waiting for API rollout..."
kubectl rollout status deployment/api -n tournamenthub --timeout=300s

echo "⏳ Waiting for worker rollout..."
kubectl rollout status deployment/worker -n tournamenthub --timeout=300s

echo "⏳ Waiting for socket rollout..."
kubectl rollout status deployment/socket -n tournamenthub --timeout=300s

echo ""
echo "✅ Rolling deployment complete!"
echo ""
echo "Current pods:"
kubectl get pods -n tournamenthub -o wide
