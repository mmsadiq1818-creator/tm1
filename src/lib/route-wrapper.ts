// =====================================================================
// TournamentHub Pro — Route handler wrapper with log context
// =====================================================================
//
// Wraps Next.js route handlers to automatically set up the log context
// (Request ID, Correlation ID, user ID, IP, HTTP method, path) from
// the incoming request.
//
// Usage:
//   import { withLogContext, type RouteHandler } from "@/lib/route-wrapper";
//
//   export const GET = withLogContext(async (req, ctx) => {
//     ctx.log.info("wallet_fetched", { userId: ctx.userId });
//     return NextResponse.json({ balance: 500 });
//   });
//
// The wrapper:
//   1. Extracts Request ID + Correlation ID from headers (or generates)
//   2. Extracts auth (userId, role) from JWT
//   3. Extracts IP + HTTP method + path
//   4. Sets up AsyncLocalStorage log context
//   5. Logs request start + end (with response time)
//   6. Catches unhandled errors and logs them as ERROR
// =====================================================================

import { NextResponse, type NextRequest } from "next/server";
import { withLogContextAsync, generateRequestId, type LogContext } from "./log-context";
import { structuredLog as log } from "./structured-logger";
import { extractAuth, extractIp, type AuthContext } from "./route-auth";

// ---------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------

export interface RouteHandlerContext extends LogContext {
  auth: AuthContext;
  log: typeof log;
}

type RouteHandler<Params = Record<string, string>> = (
  req: Request,
  ctx: RouteHandlerContext,
  params: Params,
) => Promise<Response> | Response;

// ---------------------------------------------------------------------
// Wrapper for GET / POST / PUT / DELETE without dynamic params
// ---------------------------------------------------------------------

export function withLogContext(handler: RouteHandler): (req: Request) => Promise<Response> {
  return async (req: Request) => {
    const url = new URL(req.url);
    const requestId = req.headers.get("x-request-id") ?? generateRequestId();
    const correlationId = req.headers.get("x-correlation-id") ?? requestId;
    const auth = await extractAuth(req);
    const ipAddress = extractIp(req);

    const context: LogContext = {
      requestId,
      correlationId,
      userId: auth.userId ?? undefined,
      adminId: auth.role === "admin" || auth.role === "superadmin" ? auth.userId ?? undefined : undefined,
      ipAddress: ipAddress ?? undefined,
      httpMethod: req.method,
      requestPath: url.pathname,
    };

    const startTime = Date.now();

    return withLogContextAsync(context, async () => {
      log.info("request_started", {
        method: req.method,
        path: url.pathname,
      });

      try {
        const response = await handler(req, { ...context, auth, log }, {} as Record<string, string>);

        const responseTime = Date.now() - startTime;
        log.info("request_completed", {
          method: req.method,
          path: url.pathname,
          status: response.status,
          responseTimeMs: responseTime,
        });

        // Add Request-ID to the response so clients can reference it
        response.headers.set("X-Request-Id", requestId);
        response.headers.set("X-Correlation-Id", correlationId);

        return response;
      } catch (err: any) {
        const responseTime = Date.now() - startTime;
        log.error("request_failed", {
          method: req.method,
          path: url.pathname,
          responseTimeMs: responseTime,
          error: err.message,
          stack: process.env.NODE_ENV !== "production" ? err.stack : undefined,
        });

        return NextResponse.json(
          {
            error: "INTERNAL_ERROR",
            message: "An internal error occurred.",
            requestId,
          },
          { status: 500, headers: { "X-Request-Id": requestId, "X-Correlation-Id": correlationId } },
        );
      }
    });
  };
}

// ---------------------------------------------------------------------
// Wrapper for dynamic route handlers (with params)
// ---------------------------------------------------------------------

export function withLogContextParams<Params extends Record<string, string>>(
  handler: RouteHandler<Params>,
): (req: Request, params: { params: Promise<Params> }) => Promise<Response> {
  return async (req: Request, paramsObj: { params: Promise<Params> }) => {
    const params = await paramsObj.params;
    const url = new URL(req.url);
    const requestId = req.headers.get("x-request-id") ?? generateRequestId();
    const correlationId = req.headers.get("x-correlation-id") ?? requestId;
    const auth = await extractAuth(req);
    const ipAddress = extractIp(req);

    const context: LogContext = {
      requestId,
      correlationId,
      userId: auth.userId ?? undefined,
      adminId: auth.role === "admin" || auth.role === "superadmin" ? auth.userId ?? undefined : undefined,
      ipAddress: ipAddress ?? undefined,
      httpMethod: req.method,
      requestPath: url.pathname,
    };

    const startTime = Date.now();

    return withLogContextAsync(context, async () => {
      log.info("request_started", {
        method: req.method,
        path: url.pathname,
        params,
      });

      try {
        const response = await handler(req, { ...context, auth, log }, params);

        const responseTime = Date.now() - startTime;
        log.info("request_completed", {
          method: req.method,
          path: url.pathname,
          status: response.status,
          responseTimeMs: responseTime,
        });

        response.headers.set("X-Request-Id", requestId);
        response.headers.set("X-Correlation-Id", correlationId);

        return response;
      } catch (err: any) {
        const responseTime = Date.now() - startTime;
        log.error("request_failed", {
          method: req.method,
          path: url.pathname,
          responseTimeMs: responseTime,
          error: err.message,
          stack: process.env.NODE_ENV !== "production" ? err.stack : undefined,
        });

        return NextResponse.json(
          {
            error: "INTERNAL_ERROR",
            message: "An internal error occurred.",
            requestId,
          },
          { status: 500, headers: { "X-Request-Id": requestId, "X-Correlation-Id": correlationId } },
        );
      }
    });
  };
}
