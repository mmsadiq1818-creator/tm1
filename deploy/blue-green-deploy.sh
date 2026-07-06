#!/usr/bin/env bash
# =====================================================================
# TournamentHub Pro — Blue-Green Deployment Script
# =====================================================================
#
# Performs a blue-green deployment: spins up the "green" deployment
# alongside "blue", waits for green to be healthy, then switches
# traffic. If green fails health checks, blue stays active.
#
# Usage:
#   ./deploy/blue-green-deploy.sh <image-tag>
# =====================================================================

set -euo pipefail

IMAGE_TAG="${1:-}"
if [[ -z "$IMAGE_TAG" ]]; then
  echo "Usage: $0 <image-tag>"
  exit 1
fi

REGISTRY="${REGISTRY:-ghcr.io/tournamenthub}"
IMAGE="${REGISTRY}/tournamenthub-api:${IMAGE_TAG}"
NAMESPACE="tournamenthub"

# Determine current active color (blue or green)
CURRENT=$(kubectl get service api -n "${NAMESPACE}" -o jsonpath='{.spec.selector.color}' 2>/dev/null || echo "blue")
if [[ "${CURRENT}" == "green" ]]; then
  NEXT="blue"
else
  NEXT="green"
fi

echo "🔵 Current: ${CURRENT}"
echo "🟢 Next:    ${NEXT}"
echo "📦 Image:   ${IMAGE}"
echo ""

# ---------------------------------------------------------------------
# 1. Deploy the "next" color
# ---------------------------------------------------------------------
echo "🚀 Deploying ${NEXT}..."
cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-${NEXT}
  namespace: ${NAMESPACE}
  labels:
    app: api-${NEXT}
    color: ${NEXT}
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api-${NEXT}
      color: ${NEXT}
  strategy:
    type: RollingUpdate
  template:
    metadata:
      labels:
        app: api-${NEXT}
        color: ${NEXT}
    spec:
      containers:
        - name: api
          image: ${IMAGE}
          ports:
            - containerPort: 3000
          envFrom:
            - configMapRef:
                name: tournamenthub-config
            - secretRef:
                name: tournamenthub-secrets
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3000
            initialDelaySeconds: 15
            periodSeconds: 10
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 10
      terminationGracePeriodSeconds: 30
EOF

# ---------------------------------------------------------------------
# 2. Wait for "next" to be ready
# ---------------------------------------------------------------------
echo ""
echo "⏳ Waiting for ${NEXT} to be ready..."
kubectl rollout status deployment/api-${NEXT} -n "${NAMESPACE}" --timeout=300s

# ---------------------------------------------------------------------
# 3. Verify health before switching
# ---------------------------------------------------------------------
echo "🩺 Verifying ${NEXT} health..."
HEALTHY_PODS=$(kubectl get pods -n "${NAMESPACE}" -l color="${NEXT}" --field-selector=status.phase=Running -o jsonpath='{.items[*].status.containerStatuses[0].ready}' | grep -c true || echo "0")
TOTAL_PODS=$(kubectl get deployment api-${NEXT} -n "${NAMESPACE}" -o jsonpath='{.spec.replicas}')

if [[ "${HEALTHY_PODS}" -lt "${TOTAL_PODS}" ]]; then
  echo "❌ ${NEXT} has ${HEALTHY_PODS}/${TOTAL_PODS} healthy pods — aborting"
  echo "Rolling back: deleting api-${NEXT}"
  kubectl delete deployment api-${NEXT} -n "${NAMESPACE}"
  exit 1
fi

echo "✅ ${NEXT} is healthy (${HEALTHY_PODS}/${TOTAL_PODS} pods ready)"

# ---------------------------------------------------------------------
# 4. Switch traffic to "next"
# ---------------------------------------------------------------------
echo ""
echo "🔄 Switching traffic to ${NEXT}..."
kubectl patch service api -n "${NAMESPACE}" -p "{\"spec\":{\"selector\":{\"color\":\"${NEXT}\",\"app\":\"api-${NEXT}\"}}}"

# ---------------------------------------------------------------------
# 5. Wait for traffic to drain from old color, then scale it down
# ---------------------------------------------------------------------
echo "⏳ Waiting 30s for connections to drain from ${CURRENT}..."
sleep 30

echo "📉 Scaling down ${CURRENT}..."
kubectl scale deployment "api-${CURRENT}" -n "${NAMESPACE}" --replicas=0

echo ""
echo "✅ Blue-green deployment complete!"
echo "Active: ${NEXT}"
echo ""
kubectl get pods -n "${NAMESPACE}" -l color="${NEXT}" -o wide
