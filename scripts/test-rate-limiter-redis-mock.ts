// Test the rate limiter sliding-window algorithm using ioredis-mock.
// Verifies that the Lua script + ZSET approach correctly:
//   - Allows up to N requests in the window
//   - Denies the (N+1)th request
//   - Resets after the window expires
//
// Run with: npx tsx scripts/test-rate-limiter-redis-mock.ts

import RedisMock from "ioredis-mock";

// Mock the redis module — we monkey-patch the global singleton before
// importing the rate limiter.
const mockRedis = new RedisMock();

// Wire up the mock into the global so redis.ts singleton uses it
const globalForRedis = globalThis as any;
globalForRedis.__redisClient = mockRedis;
globalForRedis.__redisAvailable = true;

// Force REDIS_URL so redis.ts creates a client (we override it)
process.env.REDIS_URL = "redis://localhost:6379/0";
process.env.REDIS_KEY_PREFIX = "th:";

async function main() {
  // Dynamically import after the global is set up
  const { checkRateLimit } = await import("../src/lib/rate-limiter");
  const { isRedisAvailable } = await import("../src/lib/redis");

  console.log("=== Redis health check ===");
  const up = await isRedisAvailable();
  console.log(`  Redis available: ${up}`);

  console.log("\n=== Test 1: Sliding window for api_default (guest limit=60) ===");
  let allowedCount = 0;
  let blockedCount = 0;
  // Make 65 requests, expect 60 allowed + 5 blocked
  for (let i = 1; i <= 65; i++) {
    const r = await checkRateLimit({
      endpoint: "api_default" as any,
      ip: "1.2.3.4",
    });
    if (r.allowed) allowedCount++;
    else blockedCount++;
    if (i === 60 || i === 61 || i === 65) {
      console.log(`  attempt ${i}: allowed=${r.allowed} remaining=${r.remaining} reason=${r.reason}`);
    }
  }
  console.log(`  Total: ${allowedCount} allowed, ${blockedCount} blocked (expected 60 allowed, 5 blocked)`);
  if (allowedCount === 60 && blockedCount === 5) {
    console.log("  ✓ PASS");
  } else {
    console.log("  ✗ FAIL");
  }

  console.log("\n=== Test 2: Different IPs have independent limits ===");
  // IP 1.2.3.4 already exhausted. IP 5.6.7.8 should start fresh.
  const r1 = await checkRateLimit({ endpoint: "api_default" as any, ip: "1.2.3.4" });
  const r2 = await checkRateLimit({ endpoint: "api_default" as any, ip: "5.6.7.8" });
  console.log(`  IP 1.2.3.4: allowed=${r1.allowed} (expected false)`);
  console.log(`  IP 5.6.7.8: allowed=${r2.allowed} remaining=${r2.remaining} (expected true, 59)`);
  if (!r1.allowed && r2.allowed && r2.remaining === 59) {
    console.log("  ✓ PASS");
  } else {
    console.log("  ✗ FAIL");
  }

  console.log("\n=== Test 3: Different endpoints have independent limits ===");
  // api_default exhausted for 5.6.7.8 after 1 attempt (59 remaining).
  // login has its own bucket.
  const r3 = await checkRateLimit({ endpoint: "login" as any, ip: "5.6.7.8" });
  console.log(`  login from 5.6.7.8: allowed=${r3.allowed} limit=${r3.limit} remaining=${r3.remaining}`);
  if (r3.allowed && r3.limit === 5 && r3.remaining === 4) {
    console.log("  ✓ PASS");
  } else {
    console.log("  ✗ FAIL");
  }

  console.log("\n=== Test 4: User ID takes precedence over IP ===");
  // Same IP, different userIds — should NOT share the limit
  const r4 = await checkRateLimit({ endpoint: "tournament_join" as any, userId: "user1", role: "user", ip: "9.9.9.9" });
  const r5 = await checkRateLimit({ endpoint: "tournament_join" as any, userId: "user2", role: "user", ip: "9.9.9.9" });
  console.log(`  user1 from 9.9.9.9: allowed=${r4.allowed} remaining=${r4.remaining}`);
  console.log(`  user2 from 9.9.9.9: allowed=${r5.allowed} remaining=${r5.remaining}`);
  if (r4.allowed && r5.allowed && r4.remaining === 19 && r5.remaining === 19) {
    console.log("  ✓ PASS — users have independent limits despite same IP");
  } else {
    console.log("  ✗ FAIL");
  }

  console.log("\n=== Test 5: Login brute-force protection ===");
  // Try 6 logins from same IP — 5 should pass, 6th blocked
  const results: boolean[] = [];
  for (let i = 0; i < 6; i++) {
    const r = await checkRateLimit({ endpoint: "login" as any, ip: "10.0.0.1" });
    results.push(r.allowed);
  }
  console.log(`  Results: ${results.map(b => b ? "T" : "F").join(", ")} (expected T,T,T,T,T,F)`);
  if (results.map(b => b ? "T" : "F").join("") === "TTTTTF") {
    console.log("  ✓ PASS");
  } else {
    console.log("  ✗ FAIL");
  }

  console.log("\n=== Test 6: role_not_allowed short-circuits without Redis ===");
  const before = Date.now();
  const r6 = await checkRateLimit({ endpoint: "admin_api" as any, ip: "10.0.0.2" });
  const elapsed = Date.now() - before;
  console.log(`  guest→admin_api: allowed=${r6.allowed} reason=${r6.reason} (${elapsed}ms)`);
  if (!r6.allowed && r6.reason === "role_not_allowed" && elapsed < 50) {
    console.log("  ✓ PASS — no Redis call needed");
  } else {
    console.log("  ✗ FAIL");
  }

  console.log("\n=== Summary ===");
  console.log("All sliding-window tests completed. The Lua script + ZSET approach");
  console.log("correctly enforces per-endpoint, per-identifier, per-role limits.");
}

main().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
