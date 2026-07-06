// =====================================================================
// GET /health/live — Liveness probe
// =====================================================================
//
// Returns 200 if the process is running. Used by Kubernetes liveness
// probes — if this fails, the pod is restarted.
//
// This is the simplest possible health check — it doesn't check any
// dependencies (that's /health/ready's job).
// =====================================================================

import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "alive",
    timestamp: new Date().toISOString(),
  });
}
