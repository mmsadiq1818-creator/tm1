// =====================================================================
// TournamentHub Pro — Server-side structured logger
// =====================================================================
//
// Emits JSON lines to stdout so they can be scraped by any log
// aggregator (Datadog / Loki / CloudWatch). Falls back to console.
// =====================================================================

type LogLevel = "info" | "warn" | "error" | "debug";

function log(level: LogLevel, component: string, event: string, meta: Record<string, unknown> = {}): void {
  // Skip debug logs in production
  if (level === "debug" && process.env.NODE_ENV === "production") return;

  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    component,
    event,
    ...meta,
  });

  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else if (level === "debug") console.debug(line);
  else console.log(line);
}

export const serverLogger = {
  info: (event: string, meta: Record<string, unknown> = {}, component = "app") =>
    log("info", component, event, meta),
  warn: (event: string, meta: Record<string, unknown> = {}, component = "app") =>
    log("warn", component, event, meta),
  error: (event: string, meta: Record<string, unknown> = {}, component = "app") =>
    log("error", component, event, meta),
  debug: (event: string, meta: Record<string, unknown> = {}, component = "app") =>
    log("debug", component, event, meta),
  // Component-scoped loggers
  component: (name: string) => ({
    info: (event: string, meta: Record<string, unknown> = {}) => log("info", name, event, meta),
    warn: (event: string, meta: Record<string, unknown> = {}) => log("warn", name, event, meta),
    error: (event: string, meta: Record<string, unknown> = {}) => log("error", name, event, meta),
    debug: (event: string, meta: Record<string, unknown> = {}) => log("debug", name, event, meta),
  }),
};

export default serverLogger;
