# =====================================================================
# TournamentHub Pro — Systemd Service Files (non-Docker Linux deployments)
# =====================================================================
#
# These service files allow running TournamentHub Pro directly on Linux
# without Docker or PM2. Use them for bare-metal or VM deployments.
#
# Installation:
#   1. Copy these files to /etc/systemd/system/
#   2. Edit the User, Group, and WorkingDirectory to match your setup
#   3. Reload systemd: sudo systemctl daemon-reload
#   4. Enable services: sudo systemctl enable tournamenthub-api tournamenthub-worker tournamenthub-socket
#   5. Start services: sudo systemctl start tournamenthub-api tournamenthub-worker tournamenthub-socket
#   6. Check status: sudo systemctl status tournamenthub-api
#
# Logs: journalctl -u tournamenthub-api -f
# =====================================================================

# ---------------------------------------------------------------------
# tournamenthub-api.service — Next.js API server
# ---------------------------------------------------------------------

cat > /tmp/tournamenthub-api.service << 'SERVICE_EOF'
[Unit]
Description=TournamentHub Pro — API Server (Next.js)
Documentation=https://github.com/tournamenthub/docs
After=network.target postgresql.service redis.service
Wants=postgresql.service redis.service

[Service]
Type=simple
User=tournamenthub
Group=tournamenthub
WorkingDirectory=/opt/tournamenthub

# Environment
EnvironmentFile=/opt/tournamenthub/.env
Environment=NODE_ENV=production

# Start command — Next.js standalone server
ExecStart=/usr/bin/node /opt/tournamenthub/.next/standalone/server.js

# Graceful shutdown — SIGTERM, wait 30s, then SIGKILL
KillSignal=SIGTERM
TimeoutStopSec=30s
Restart=on-failure
RestartSec=5s

# Resource limits
MemoryMax=512M
CPUQuota=50%

# Security hardening
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/opt/tournamenthub/logs
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
RestrictNamespaces=true
LockPersonality=true
RestrictRealtime=true
RestrictSUIDSGID=true
RemoveIPC=true
CapabilityBoundingSet=
AmbientCapabilities=

# Logging
StandardOutput=journal
StandardError=journal
SyslogIdentifier=tournamenthub-api

[Install]
WantedBy=multi-user.target
SERVICE_EOF

# ---------------------------------------------------------------------
# tournamenthub-worker.service — BullMQ Worker
# ---------------------------------------------------------------------

cat > /tmp/tournamenthub-worker.service << 'SERVICE_EOF'
[Unit]
Description=TournamentHub Pro — Background Worker (BullMQ)
Documentation=https://github.com/tournamenthub/docs
After=network.target postgresql.service redis.service
Wants=postgresql.service redis.service

[Service]
Type=simple
User=tournamenthub
Group=tournamenthub
WorkingDirectory=/opt/tournamenthub

EnvironmentFile=/opt/tournamenthub/.env
Environment=NODE_ENV=production

# Start command — BullMQ worker process
ExecStart=/usr/bin/node --import tsx /opt/tournamenthub/src/server-worker.ts

# Graceful shutdown — 60s to finish active jobs
KillSignal=SIGTERM
TimeoutStopSec=60s
Restart=on-failure
RestartSec=5s

# Resource limits
MemoryMax=400M
CPUQuota=50%

# Security hardening (same as API)
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/opt/tournamenthub/logs
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
RestrictNamespaces=true
LockPersonality=true
RestrictRealtime=true
RestrictSUIDSGID=true
RemoveIPC=true
CapabilityBoundingSet=
AmbientCapabilities=

StandardOutput=journal
StandardError=journal
SyslogIdentifier=tournamenthub-worker

[Install]
WantedBy=multi-user.target
SERVICE_EOF

# ---------------------------------------------------------------------
# tournamenthub-socket.service — Socket.IO Server
# ---------------------------------------------------------------------

cat > /tmp/tournamenthub-socket.service << 'SERVICE_EOF'
[Unit]
Description=TournamentHub Pro — Socket.IO Server (Real-time)
Documentation=https://github.com/tournamenthub/docs
After=network.target redis.service
Wants=redis.service

[Service]
Type=simple
User=tournamenthub
Group=tournamenthub
WorkingDirectory=/opt/tournamenthub

EnvironmentFile=/opt/tournamenthub/.env
Environment=NODE_ENV=production
Environment=SOCKET_PORT=3001

# Start command — Socket.IO server
ExecStart=/usr/bin/node --import tsx /opt/tournamenthub/src/server-socket.ts

# Graceful shutdown — 15s to disconnect clients
KillSignal=SIGTERM
TimeoutStopSec=15s
Restart=on-failure
RestartSec=5s

# Resource limits
MemoryMax=300M
CPUQuota=25%

# Security hardening (same as API)
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/opt/tournamenthub/logs
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
RestrictNamespaces=true
LockPersonality=true
RestrictRealtime=true
RestrictSUIDSGID=true
RemoveIPC=true
CapabilityBoundingSet=
AmbientCapabilities=

StandardOutput=journal
StandardError=journal
SyslogIdentifier=tournamenthub-socket

[Install]
WantedBy=multi-user.target
SERVICE_EOF

echo "Systemd service files written to /tmp/"
echo "Copy to /etc/systemd/system/ and run:"
echo "  sudo systemctl daemon-reload"
echo "  sudo systemctl enable --now tournamenthub-api tournamenthub-worker tournamenthub-socket"
