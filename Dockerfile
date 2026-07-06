# =====================================================================
# TournamentHub Pro — Production Dockerfile (multi-stage)
# =====================================================================
#
# Builds a minimal production image for the Next.js API server.
# Separate images are built for the worker + Socket.IO processes
# (they share the same base but have different start commands).
#
# Multi-stage build:
#   1. deps — install production dependencies
#   2. builder — build the Next.js standalone output
#   3. runner — minimal runtime image (no dev deps, no source)
#
# Usage:
#   docker build -t tournamenthub-api:latest .
#   docker run -p 3000:3000 --env-file .env tournamenthub-api:latest
#
# For the worker process:
#   docker run --env-file .env tournamenthub-api:latest npm run worker:prod
#
# For the Socket.IO process:
#   docker run --env-file .env tournamenthub-api:latest npm run socket:server:prod
# =====================================================================

# ---------------------------------------------------------------------
# Stage 1: deps — install production dependencies
# ---------------------------------------------------------------------
FROM node:20-slim AS deps

WORKDIR /app

# Install only the files needed for dependency installation
COPY package.json package-lock.json* ./

# Install ALL dependencies (including dev) — we need them for the build
RUN npm ci

# ---------------------------------------------------------------------
# Stage 2: builder — build the Next.js standalone output
# ---------------------------------------------------------------------
FROM node:20-slim AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma client (needs the schema)
RUN npx prisma generate

# Build Next.js (produces .next/standalone + .next/static)
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------------------------------------------------------------------
# Stage 3: runner — minimal runtime image
# ---------------------------------------------------------------------
FROM node:20-slim AS runner

WORKDIR /app

# Install only the minimal runtime dependencies
# - dumb-init: proper PID 1 signal handling (zombie reaping + SIGTERM forwarding)
# - openssl: needed by Prisma
RUN apt-get update && apt-get install -y --no-install-recommends \
  dumb-init \
  openssl \
  && rm -rf /var/lib/apt/lists/*

# Create a non-root user for security
RUN groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 --gid nodejs nextjs

# Copy the standalone build output
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Copy Prisma client + schema (needed at runtime for migrations)
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# Copy package.json (for npm scripts like worker:prod)
COPY --chown=nextjs:nodejs package.json ./

# Copy tsx for running the worker + socket servers
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/tsx ./node_modules/tsx
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.bin/tsx ./node_modules/.bin/tsx

# Copy the server source files (for worker + socket processes)
COPY --chown=nextjs:nodejs src ./src

# Switch to non-root user
USER nextjs

# Expose the API port
EXPOSE 3000

# Environment defaults
ENV NODE_ENV=production
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1

# Health check (Kubernetes uses its own probes, but this helps Docker Swarm)
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health/live || exit 1

# Use dumb-init as PID 1 for proper signal handling
# This ensures SIGTERM is forwarded to the Node.js process for graceful shutdown
ENTRYPOINT ["dumb-init", "--"]

# Default: start the Next.js API server
CMD ["node", "server.js"]
