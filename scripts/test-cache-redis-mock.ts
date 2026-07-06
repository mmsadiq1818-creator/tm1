// Test the cache-aside flow with ioredis-mock — verifies hits, misses,
// and stampede protection work correctly.

import RedisMock from "ioredis-mock";

const mockRedis = new RedisMock();
const globalForRedis = globalThis as any;
globalForRedis.__redisClient = mockRedis;
globalForRedis.__redisAvailable = true;

process.env.REDIS_URL = "redis://localhost:6379/0";
process.env.REDIS_KEY_PREFIX = "th:";
process.env.CACHE_DISABLED = "false";

async function main() {
  const { cacheAside, getCacheMetrics, resetCacheMetrics, invalidateCache } = await import("../src/lib/cache");
  const { isRedisAvailable } = await import("../src/lib/redis");

  console.log("=== Redis health check ===");
  const up = await isRedisAvailable();
  console.log(`  Redis available: ${up}`);

  resetCacheMetrics();

  console.log("\n=== Test 1: Cache miss → load → set → cache hit ===");
  let loadCount = 0;
  const loader = async () => {
    loadCount++;
    return { value: `load-${loadCount}`, timestamp: Date.now() };
  };

  // First call — miss, loads from PG, caches result
  const r1 = await cacheAside("leaderboard", "global:top50", loader);
  console.log(`  First call: value=${r1.value} (loadCount=${loadCount})`);

  // Second call — hit, returns cached
  const r2 = await cacheAside("leaderboard", "global:top50", loader);
  console.log(`  Second call: value=${r2.value} (loadCount=${loadCount})`);

  const metrics1 = getCacheMetrics();
  console.log(`  Metrics: hits=${metrics1.leaderboard?.hits}, misses=${metrics1.leaderboard?.misses}, sets=${metrics1.leaderboard?.sets}`);

  if (loadCount === 1 && r1.value === r2.value) {
    console.log("  ✓ PASS — second call was a cache hit");
  } else {
    console.log("  ✗ FAIL");
  }

  console.log("\n=== Test 2: Different keys are cached separately ===");
  loadCount = 0;
  const r3 = await cacheAside("leaderboard", "global:top10", loader);
  const r4 = await cacheAside("leaderboard", "global:top50", loader);
  console.log(`  top10: value=${r3.value} (loadCount=${loadCount})`);
  console.log(`  top50: value=${r4.value} (loadCount=${loadCount})`);
  if (loadCount === 1) {
    console.log("  ✓ PASS — top50 was a cache hit, top10 was a miss");
  } else {
    console.log("  ✗ FAIL");
  }

  console.log("\n=== Test 3: Invalidation forces a reload ===");
  loadCount = 0;
  // Reset by using a fresh key
  await cacheAside("tournaments", "list:all", loader);
  const beforeInvalidation = await cacheAside("tournaments", "list:all", loader);
  await invalidateCache("tournaments", "list:all");
  const afterInvalidation = await cacheAside("tournaments", "list:all", loader);
  console.log(`  Before invalidation loadCount: ${loadCount}`);
  console.log(`  After invalidation loadCount: ${loadCount}`);
  if (loadCount === 2) {
    console.log("  ✓ PASS — invalidation forced a reload");
  } else {
    console.log("  ✗ FAIL");
  }

  console.log("\n=== Test 4: Stampede protection ===");
  loadCount = 0;
  resetCacheMetrics();
  // Fire 5 concurrent requests for the same uncached key
  const promises = Array.from({ length: 5 }, () =>
    cacheAside("matches", "stampede-test", async () => {
      loadCount++;
      // Simulate slow PG query
      await new Promise((r) => setTimeout(r, 100));
      return { value: `load-${loadCount}` };
    }),
  );
  const results = await Promise.all(promises);
  const metrics4 = getCacheMetrics();
  console.log(`  Load count: ${loadCount} (expected 1 — stampede prevented)`);
  console.log(`  Stampede prevented: ${metrics4.matches?.stampedePrevented} (expected 4)`);
  console.log(`  All results equal: ${results.every((r) => r.value === results[0].value)}`);
  if (loadCount === 1 && metrics4.matches?.stampedePrevented === 4) {
    console.log("  ✓ PASS — only 1 PG load for 5 concurrent requests");
  } else {
    console.log("  ✗ FAIL");
  }

  console.log("\n=== Final metrics ===");
  console.log(JSON.stringify(getCacheMetrics(), null, 2));
}

main().catch(console.error);
