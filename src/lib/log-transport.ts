// =====================================================================
// TournamentHub Pro — Log Transports
// =====================================================================
//
// Pluggable transports for log output:
//   1. ConsoleTransport — stdout/stderr (for container environments)
//   2. FileTransport — file with automatic rotation + retention
//   3. WebhookTransport — POST to external log aggregator (Datadog,
//      Loki, Splunk, ELK) — provider-agnostic
//
// All transports are async (non-blocking). The logger writes to a
// queue, and a background flush loop sends to transports in batches.
// =====================================================================

import { writeFileSync, appendFileSync, existsSync, mkdirSync, renameSync, statSync, unlinkSync } from "fs";
import { join } from "path";
import { serverLogger as legacyLogger } from "./logger";

// ---------------------------------------------------------------------
// Transport interface
// ---------------------------------------------------------------------

export interface LogTransport {
  name: string;
  write(level: string, formattedLine: string, entry: LogEntry): void | Promise<void>;
  flush?(): Promise<void>;
  close?(): Promise<void>;
}

export interface LogEntry {
  timestamp: string;
  level: string;
  service: string;
  environment: string;
  hostname: string;
  pid: number;
  event: string;
  message: string;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------
// Console Transport
// ---------------------------------------------------------------------
//
// Writes to stdout (INFO and below) or stderr (WARN and above).
// This is the default for container environments (Docker, Kubernetes)
// where the log aggregator scrapes stdout.
// ---------------------------------------------------------------------

export class ConsoleTransport implements LogTransport {
  name = "console";

  write(level: string, formattedLine: string): void {
    const upperLevel = level.toUpperCase();
    if (upperLevel === "ERROR" || upperLevel === "FATAL") {
      process.stderr.write(formattedLine + "\n");
    } else {
      process.stdout.write(formattedLine + "\n");
    }
  }
}

// ---------------------------------------------------------------------
// File Transport (with rotation)
// ---------------------------------------------------------------------
//
// Writes logs to a file, rotating when the file reaches maxFileSize.
// Keeps the last maxFiles rotated files, then deletes older ones.
//
// Rotation: when current file exceeds maxFileSize, it's renamed to
// <name>.1.log, the previous .1.log becomes .2.log, etc.
//
// NOTE: For production with high log volume, use a log shipper
// (Filebeat, Promtail) to forward to your log aggregator instead
// of relying on Node.js file rotation.
// ---------------------------------------------------------------------

export class FileTransport implements LogTransport {
  name = "file";
  private filePath: string;
  private maxFileSize: number; // bytes
  private maxFiles: number;
  private writeQueue: string[] = [];
  private flushInProgress = false;

  constructor(options: {
    logDir: string;
    filename: string;
    maxFileSize?: number; // default 10 MB
    maxFiles?: number; // default 5
  }) {
    this.filePath = join(options.logDir, options.filename);
    this.maxFileSize = options.maxFileSize ?? 10 * 1024 * 1024; // 10 MB
    this.maxFiles = options.maxFiles ?? 5;

    // Ensure log directory exists
    if (!existsSync(options.logDir)) {
      mkdirSync(options.logDir, { recursive: true });
    }
  }

  write(level: string, formattedLine: string): void {
    this.writeQueue.push(formattedLine);
    // Flush asynchronously (don't block the caller)
    void this.flush();
  }

  async flush(): Promise<void> {
    if (this.flushInProgress || this.writeQueue.length === 0) return;
    this.flushInProgress = true;

    try {
      const lines = this.writeQueue.splice(0);
      const data = lines.join("\n") + "\n";

      // Check if rotation needed
      if (existsSync(this.filePath)) {
        const stats = statSync(this.filePath);
        if (stats.size + data.length > this.maxFileSize) {
          this.rotate();
        }
      }

      appendFileSync(this.filePath, data, { encoding: "utf-8" });
    } catch (err: any) {
      // Don't let file write errors crash the app — fall back to console
      process.stderr.write(`[FileTransport] write failed: ${err.message}\n`);
    } finally {
      this.flushInProgress = false;
    }
  }

  private rotate(): void {
    try {
      // Shift existing rotated files: .4 → delete, .3 → .4, .2 → .3, .1 → .2
      for (let i = this.maxFiles - 1; i >= 1; i--) {
        const oldPath = `${this.filePath}.${i}`;
        const newPath = `${this.filePath}.${i + 1}`;
        if (existsSync(oldPath)) {
          if (i + 1 >= this.maxFiles) {
            unlinkSync(oldPath); // delete oldest
          } else {
            renameSync(oldPath, newPath);
          }
        }
      }
      // Rename current file to .1
      if (existsSync(this.filePath)) {
        renameSync(this.filePath, `${this.filePath}.1`);
      }
    } catch (err: any) {
      process.stderr.write(`[FileTransport] rotation failed: ${err.message}\n`);
    }
  }

  async close(): Promise<void> {
    await this.flush();
  }
}

// ---------------------------------------------------------------------
// Webhook Transport (external log aggregator)
// ---------------------------------------------------------------------
//
// Sends logs to an external HTTP endpoint (Datadog logs API, Loki
// push API, Splunk HEC, custom ELK endpoint). Provider-agnostic —
// just POSTs JSON lines.
//
// Batches logs and flushes every 5 seconds (or when batch reaches
// maxBatchSize) to reduce HTTP overhead.
// ---------------------------------------------------------------------

export class WebhookTransport implements LogTransport {
  name = "webhook";
  private endpoint: string;
  private apiKey?: string;
  private batch: string[] = [];
  private maxBatchSize: number;
  private flushIntervalMs: number;
  private flushTimer: NodeJS.Timeout | null = null;
  private flushInProgress = false;

  constructor(options: {
    endpoint: string;
    apiKey?: string;
    maxBatchSize?: number; // default 100
    flushIntervalMs?: number; // default 5000
  }) {
    this.endpoint = options.endpoint;
    this.apiKey = options.apiKey;
    this.maxBatchSize = options.maxBatchSize ?? 100;
    this.flushIntervalMs = options.flushIntervalMs ?? 5000;

    // Start periodic flush
    this.flushTimer = setInterval(() => {
      void this.flush().catch(() => {});
    }, this.flushIntervalMs);
  }

  write(level: string, formattedLine: string): void {
    this.batch.push(formattedLine);
    if (this.batch.length >= this.maxBatchSize) {
      void this.flush().catch(() => {});
    }
  }

  async flush(): Promise<void> {
    if (this.flushInProgress || this.batch.length === 0) return;
    this.flushInProgress = true;

    const batchToSend = this.batch.splice(0);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (this.apiKey) {
        headers["Authorization"] = `Bearer ${this.apiKey}`;
      }

      const response = await fetch(this.endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(batchToSend.map((line) => JSON.parse(line))),
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        // Don't crash on aggregator errors — just log to console
        process.stderr.write(
          `[WebhookTransport] aggregator returned ${response.status}\n`,
        );
      }
    } catch (err: any) {
      // Network error — don't crash, just log
      process.stderr.write(`[WebhookTransport] flush failed: ${err.message}\n`);
    } finally {
      this.flushInProgress = false;
    }
  }

  async close(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flush();
  }
}

// ---------------------------------------------------------------------
// Transport registry
// ---------------------------------------------------------------------

const transports: LogTransport[] = [];

export function addTransport(transport: LogTransport): void {
  transports.push(transport);
  legacyLogger.info("log_transport_added", { name: transport.name });
}

export function getTransports(): LogTransport[] {
  return transports;
}

export async function flushAllTransports(): Promise<void> {
  await Promise.all(
    transports.map((t) => t.flush?.().catch(() => {})),
  );
}

export async function closeAllTransports(): Promise<void> {
  await Promise.all(
    transports.map((t) => t.close?.().catch(() => {})),
  );
}
