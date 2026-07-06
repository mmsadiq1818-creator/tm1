// Quick test of the cache module without Redis — verifies the fallback
// path works correctly (caching disabled → loader called directly).

process.env.CACHE_DISABLED = "true";
process.env.REDIS_URL = "";

import { cacheAside, getCacheMetrics } from "../src/lib/cache";

async function main() {
  console.log("=== Test 1: Cache disabled — loader called directly ===");
  let loadCount = 0;
  const result1 = await cacheAside("leaderboard", "test", async () => {
    loadCount++;
    return [{ userId: "u1", rank: 1, score: 100 }];
  });
  const result2 = await cacheAside("leaderboard", "test", async () => {
    loadCount++;
    return [{ userId: "u1", rank: 1, score: 100 }];
  });
  console.log(`  Result 1: ${JSON.stringify(result1)}`);
  console.log(`  Result 2: ${JSON.stringify(result2)}`);
  console.log(`  Load count: ${loadCount} (expected 2 — no caching when disabled)`);

  console.log("\n=== Test 2: Metrics are tracked ===");
  const metrics = getCacheMetrics();
  console.log(`  Metrics: ${JSON.stringify(metrics, null, 2)}`);

  console.log("\n=== Test 3: Cache-aside with no Redis (fallback) ===");
  // Re-enable cache but with no Redis — should fall back to loader
  process.env.CACHE_DISABLED = "false";
  // Reset metrics
  const { resetCacheMetrics } = await import("../src/lib/cache");
  resetCacheMetrics();

  let pgLoadCount = 0;
  const loader = async () => {
    pgLoadCount++;
    return { data: `load-${pgLoadCount}` };
  };

  // First call — miss, loads from PG
  const r1 = await cacheAside("tournaments", "list", loader);
  // Second call — also misses (no Redis to cache), loads from PG again
  const r2 = await cacheAside("tournaments", "list", loader);

  console.log(`  First call: ${r1.data}`);
  console.log(`  Second call: ${r2.data}`);
  console.log(`  PG load count: ${pgLoadCount} (expected 2 — no Redis = no cache)`);
  console.log(`  Metrics: ${JSON.stringify(getCacheMetrics(), null, 2)}`);

  console.log("\n=== All tests completed ===");
}

main().catch(console.error);
