// =====================================================================
// TournamentHub Pro — PM2 Ecosystem (non-Docker deployments)
// =====================================================================
//
// PM2 process manager configuration for Linux deployments without
// Docker. Runs 3 processes:
//   1. Next.js API server (cluster mode — uses all CPU cores)
//   2. BullMQ worker (single process — scales via multiple instances)
//   3. Socket.IO server (single process — scales via Redis adapter)
//
// Usage:
//   pm2 start ecosystem.config.js
//   pm2 start ecosystem.config.js --only api
//   pm2 restart all
//   pm2 logs
//   pm2 monit
//   pm2 save          # save process list for auto-restart on reboot
//   pm2 startup       # generate systemd service for PM2
//
// In production with Docker/Kubernetes, use the Dockerfile + k8s/
// manifests instead of PM2.
// =====================================================================

module.exports = {
  apps: [
    // -----------------------------------------------------------------
    // API server — Next.js (cluster mode)
    // -----------------------------------------------------------------
    {
      name: "tournamenthub-api",
      script: "node_modules/.bin/next",
      args: "start -p 3000",
      cwd: __dirname,
      instances: "max", // one per CPU core
      exec_mode: "cluster",
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      // Graceful shutdown — PM2 sends SIGTERM, waits, then SIGKILL
      kill_timeout: 30000, // 30s to finish active requests
      listen_timeout: 10000, // 10s to start listening
      // Log management
      error_file: "./logs/api-error.log",
      out_file: "./logs/api-out.log",
      log_file: "./logs/api-combined.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      merge_logs: true,
      // Restart policy
      min_uptime: "10s",
      max_restarts: 10,
      restart_delay: 5000,
      // Source map support for better stack traces
      source_map_support: true,
    },

    // -----------------------------------------------------------------
    // BullMQ worker — background jobs (single process per instance)
    // -----------------------------------------------------------------
    // To scale: run multiple PM2 instances or multiple server instances.
    // BullMQ distributes jobs across workers automatically.
    // -----------------------------------------------------------------
    {
      name: "tournamenthub-worker",
      script: "src/server-worker.ts",
      interpreter: "node",
      interpreter_args: "--import tsx",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork", // fork mode — BullMQ handles concurrency internally
      autorestart: true,
      watch: false,
      max_memory_restart: "400M",
      env: {
        NODE_ENV: "production",
      },
      kill_timeout: 60000, // 60s to finish active jobs
      listen_timeout: 10000,
      error_file: "./logs/worker-error.log",
      out_file: "./logs/worker-out.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      merge_logs: true,
      min_uptime: "10s",
      max_restarts: 10,
      restart_delay: 5000,
    },

    // -----------------------------------------------------------------
    // Socket.IO server — real-time notifications
    // -----------------------------------------------------------------
    // Single process per instance. To scale: run multiple instances +
    // use the Redis adapter (already configured) for pub/sub sync.
    // -----------------------------------------------------------------
    {
      name: "tournamenthub-socket",
      script: "src/server-socket.ts",
      interpreter: "node",
      interpreter_args: "--import tsx",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "production",
        SOCKET_PORT: 3001,
      },
      kill_timeout: 15000,
      listen_timeout: 10000,
      error_file: "./logs/socket-error.log",
      out_file: "./logs/socket-out.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      merge_logs: true,
      min_uptime: "10s",
      max_restarts: 10,
      restart_delay: 5000,
    },
  ],
};
