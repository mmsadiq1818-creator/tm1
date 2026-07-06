// =====================================================================
// TournamentHub Pro — HTTP Metrics Middleware
// =====================================================================
//
// Wraps API route handlers to automatically record HTTP metrics:
//   - http_requests_total (counter, labeled by method/path/status)
//   - http_request_duration_seconds (histogram with P50/P95/P99 buckets)
//   - http_requests_in_flight (gauge)
//   - api_errors_total (counter for 5xx responses)
//
// Usage:
//   import { withMetrics } from "@/lib/metrics-middleware";
//   export const GET = withMetrics(GET_handler, "/api/wallet");
//
// The path label is normalized to avoid high-cardinality issues (e.g.
// /api/wallet/deposit/abc123 → /api/wallet/deposit/:id).
// =====================================================================

import {
  httpRequestTotal,
  httpRequestDuration,
  httpRequestsInFlight,
  apiErrorTotal,
} from "./metrics";

// ---------------------------------------------------------------------
// Path normalization — prevent high-cardinality labels
// ---------------------------------------------------------------------
//
// Without normalization, every unique tournamentId / depositId would
// create a new label value, blowing up Prometheus memory. We replace
// UUID/CUID-like segments with :id.
// ---------------------------------------------------------------------

const ID_PATTERN = /[a-f0-9]{8,}|c[a-z0-9]{20,}|[A-Z0-9]{10,}/g;

function normalizePath(path: string): string {
  return path
    .replace(ID_PATTERN, ":id")
    // Collapse consecutive :id segments
    .replace(/(:id\/)+/g, ":id/");
}

// ---------------------------------------------------------------------
// Metrics wrapper
// ---------------------------------------------------------------------

type RouteHandler = (req: Request, ...args: any[]) => Promise<Response> | Response;

export function withMetrics(
  handler: RouteHandler,
  routePath?: string, // explicit path override (for dynamic routes)
): RouteHandler {
  return async (req: Request, ...args: any[]) => {
    const url = new URL(req.url);
    const method = req.method;
    // Use the explicit route path if provided, otherwise normalize the actual path
    const path = routePath ?? normalizePath(url.pathname);

    httpRequestsInFlight.inc();
    const startTime = performance.now();

    try {
      const response = await handler(req, ...args);

      const duration = (performance.now() - startTime) / 1000; // seconds
      const status = String(response.status);

      httpRequestTotal.inc({ method, path, status });
      httpRequestDuration.observe({ method, path, status }, duration);

      // Track 5xx as errors
      if (response.status >= 500) {
        apiErrorTotal.inc({ method, path });
      }

      return response;
    } catch (err: any) {
      const duration = (performance.now() - startTime) / 1000;
      const status = "500";

      httpRequestTotal.inc({ method, path, status });
      httpRequestDuration.observe({ method, path, status }, duration);
      apiErrorTotal.inc({ method, path });

      throw err;
    } finally {
      httpRequestsInFlight.dec();
    }
  };
}

// Import performance from perf_hooks (Node.js)
import { performance } from "perf_hooks";
