// =====================================================================
// GET /api/admin/jobs — BullMQ queue metrics + DLQ visibility
// =====================================================================
//
// Returns per-queue job counts + recent failed jobs (Dead Letter Queue).
//
// Response:
//   {
//     "queues": [
//       {
//         "name": "prize-distribution",
//         "counts": {
//           "waiting": 3,
//           "active": 1,
//           "completed": 42,
//           "failed": 2,
//           "delayed": 0,
//           "paused": 0
//         },
//         "failedJobs": [
//           {
//             "id": "...",
//             "name": "distribute-prizes",
//             "failedReason": "...",
//             "attemptsMade": 5,
//             "timestamp": "2026-...",
//             "data": {...}
//           }
//         ]
//       }
//     ]
//   }
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAdmin } from "@/lib/route-auth";
import { getQueue, QUEUE_NAMES } from "@/lib/queue";
import { enforceRateLimit } from "@/lib/rate-limit-helpers";
import { RateLimitEndpoint } from "@/lib/rate-limit-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await extractAuth(req);
  const adminCheck = requireAdmin(auth);
  if (adminCheck) return adminCheck;

  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.ADMIN_API,
  });
  if (!rl.allowed) return rl.response!;

  const queueNames = Object.values(QUEUE_NAMES);
  const queues = queueNames.map((name) => getQueue(name)).filter(Boolean);

  const results = await Promise.all(
    queues.map(async (queue) => {
      if (!queue) return null;

      try {
        const [counts, failedJobs] = await Promise.all([
          queue.getJobCounts(
            "waiting",
            "active",
            "completed",
            "failed",
            "delayed",
            "paused",
          ),
          queue.getFailed(0, 10), // last 10 failed jobs (DLQ)
        ]);

        return {
          name: queue.name,
          counts: {
            waiting: counts.waiting ?? 0,
            active: counts.active ?? 0,
            completed: counts.completed ?? 0,
            failed: counts.failed ?? 0,
            delayed: counts.delayed ?? 0,
            paused: counts.paused ?? 0,
          },
          failedJobs: failedJobs.map((job) => ({
            id: job.id,
            name: job.name,
            failedReason: job.failedReason,
            attemptsMade: job.attemptsMade,
            timestamp: new Date(job.timestamp).toISOString(),
            processedAt: job.processedOn ? new Date(job.processedOn).toISOString() : null,
            finishedAt: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
            data: job.data,
          })),
        };
      } catch (err: any) {
        return {
          name: queue.name,
          error: err.message,
        };
      }
    }),
  );

  return NextResponse.json({
    queues: results.filter(Boolean),
    timestamp: new Date().toISOString(),
  });
}

// ---------------------------------------------------------------------
// POST /api/admin/jobs — retry a failed job
// ---------------------------------------------------------------------
// Body: { "queue": "prize-distribution", "jobId": "...", "action": "retry" | "remove" }
// =====================================================================

export async function POST(req: Request) {
  const auth = await extractAuth(req);
  const adminCheck = requireAdmin(auth);
  if (adminCheck) return adminCheck;

  const rl = await enforceRateLimit(req, {
    endpoint: RateLimitEndpoint.ADMIN_API,
  });
  if (!rl.allowed) return rl.response!;

  let body: { queue?: string; jobId?: string; action?: "retry" | "remove" };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "Request body must be valid JSON" },
      { status: 400 },
    );
  }

  const { queue: queueName, jobId, action } = body;
  if (!queueName || !jobId || !action) {
    return NextResponse.json(
      { error: "missing_params", message: "queue, jobId, and action required" },
      { status: 400 },
    );
  }

  const queue = getQueue(queueName as any);
  if (!queue) {
    return NextResponse.json(
      { error: "queue_unavailable", message: "Queue not found (Redis may be down)" },
      { status: 503 },
    );
  }

  const job = await queue.getJob(jobId);
  if (!job) {
    return NextResponse.json(
      { error: "job_not_found", message: `Job ${jobId} not found in ${queueName}` },
      { status: 404 },
    );
  }

  if (action === "retry") {
    await job.retry();
    return NextResponse.json({ success: true, message: `Job ${jobId} retried` });
  } else if (action === "remove") {
    await job.remove();
    return NextResponse.json({ success: true, message: `Job ${jobId} removed` });
  } else {
    return NextResponse.json(
      { error: "invalid_action", message: "Action must be 'retry' or 'remove'" },
      { status: 400 },
    );
  }
}
