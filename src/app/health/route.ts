// =====================================================================
// GET /health — Application health check
// =====================================================================
//
// Returns overall application status + uptime + version.
// Used by load balancers for basic health checking.
//
// Response:
//   {
//     "status": "healthy" | "degraded" | "unhealthy",
//     "uptime": 12345,
//     "version": "1.0.0",
//     "environment": "production",
//     "timestamp": "2026-..."
//   }
// =====================================================================

import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const startTime = Date.now();

export async function GET() {
  const uptime = Math.floor((Date.now() - startTime) / 1000);

  return NextResponse.json({
    status: "healthy",
    uptime,
    version: process.env.npm_package_version ?? "unknown",
    environment: process.env.NODE_ENV ?? "development",
    timestamp: new Date().toISOString(),
  });
}
