// =====================================================================
// GET /api/metrics — Prometheus metrics endpoint
// =====================================================================
//
// Returns all metrics in Prometheus text format. Scraped by Prometheus
// at the configured interval (default 15s).
//
// Security:
//   - This endpoint exposes ONLY aggregate metrics (counts, durations,
//     gauges). It NEVER exposes user balances, tokens, or PII.
//   - In production, protect this endpoint with IP allowlisting or
//     bearer token auth (METRICS_AUTH_TOKEN env var).
// =====================================================================

import { NextResponse } from "next/server";
import crypto from "crypto";
import registry from "@/lib/metrics";
import { startMetricsCollector } from "@/lib/metrics-collector";
import { serverLogger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Start the metrics collector on first import (idempotent)
startMetricsCollector();

export async function GET(req: Request) {
  // CRITICAL FIX: Require METRICS_AUTH_TOKEN in production
  // Use constant-time comparison to prevent timing attacks
  const authToken = process.env.METRICS_AUTH_TOKEN;
  if (process.env.NODE_ENV === "production" && !authToken) {
    return NextResponse.json({ error: "metrics_auth_not_configured" }, { status: 500 });
  }
  if (authToken) {
    const authHeader = req.headers.get("authorization");
    const providedToken = authHeader?.replace(/^Bearer\s+/i, "") ?? "";
    try {
      const a = Buffer.from(authToken);
      const b = Buffer.from(providedToken);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 });
      }
    } catch {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  try {
    const metrics = await registry.metrics();
    const contentType = registry.contentType;

    return new Response(metrics, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err: any) {
    serverLogger.error("metrics_endpoint_error", { message: err.message });
    return NextResponse.json(
      { error: "metrics_error", message: "Failed to collect metrics" },
      { status: 500 },
    );
  }
}
