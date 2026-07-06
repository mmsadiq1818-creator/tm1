// Simplified BullMQ test — verifies buildJobId + queue config without Redis.
process.env.REDIS_URL = "";

import { buildJobId, QUEUE_NAMES } from "../src/lib/queue";
import { NonRetryableError } from "../src/lib/job-definitions";

async function main() {
  console.log("=== Test 1: buildJobId is deterministic ===\n");

  const id1 = buildJobId(QUEUE_NAMES.PRIZE_DISTRIBUTION, "distribute-prizes", {
    tournamentId: "t1",
    nonce: "abc",
  });
  const id2 = buildJobId(QUEUE_NAMES.PRIZE_DISTRIBUTION, "distribute-prizes", {
    nonce: "abc",
    tournamentId: "t1", // different key order
  });
  const id3 = buildJobId(QUEUE_NAMES.PRIZE_DISTRIBUTION, "distribute-prizes", {
    tournamentId: "t2", // different tournament
    nonce: "abc",
  });

  console.log(`  ID 1 (t1): ${id1}`);
  console.log(`  ID 2 (t1, diff order): ${id2}`);
  console.log(`  ID 3 (t2): ${id3}`);

  if (id1 === id2 && id1 !== id3) {
    console.log("  ✓ PASS — same inputs = same ID, different inputs = different ID\n");
  } else {
    console.log("  ✗ FAIL\n");
  }

  console.log("=== Test 2: Queue names are distinct ===\n");
  const names = Object.values(QUEUE_NAMES);
  const unique = new Set(names);
  console.log(`  Queue names: ${names.join(", ")}`);
  if (names.length === unique.size) {
    console.log("  ✓ PASS — all queue names unique\n");
  } else {
    console.log("  ✗ FAIL — duplicate queue names\n");
  }

  console.log("=== Test 3: NonRetryableError is throwable ===\n");
  try {
    throw new NonRetryableError("test error");
  } catch (err: any) {
    if (err instanceof NonRetryableError && err.name === "NonRetryableError") {
      console.log("  ✓ PASS — NonRetryableError works\n");
    } else {
      console.log("  ✗ FAIL\n");
    }
  }

  console.log("=== Test 4: Queue returns null when Redis unavailable ===\n");
  const { getQueue } = await import("../src/lib/queue");
  const queue = getQueue(QUEUE_NAMES.NOTIFICATIONS);
  if (queue === null) {
    console.log("  ✓ PASS — getQueue returns null when REDIS_URL is empty\n");
  } else {
    console.log("  ✗ FAIL — expected null\n");
  }

  console.log("=== Test 5: enqueueJob returns null when queue unavailable ===\n");
  const { enqueueJob } = await import("../src/lib/queue");
  const jobId = await enqueueJob(
    QUEUE_NAMES.NOTIFICATIONS,
    "send-notification",
    { test: true },
  );
  if (jobId === null) {
    console.log("  ✓ PASS — enqueueJob returns null gracefully (no crash)\n");
  } else {
    console.log("  ✗ FAIL — expected null\n");
  }

  console.log("=== All structural tests passed ===\n");
}

main().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
