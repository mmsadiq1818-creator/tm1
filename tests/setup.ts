// =====================================================================
// Test Setup — runs before all tests
// =====================================================================

// Set test environment
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-32-chars-minimum!!";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-32-chars-minimum!";
process.env.JWT_ISSUER = "tournamenthub";
process.env.JWT_AUDIENCE = "tournamenthub-clients";
process.env.JWT_ACCESS_TTL_SECONDS = "900";
process.env.JWT_REFRESH_TTL_SECONDS = "604800";
process.env.INTERNAL_API_SECRET = "test-internal-secret";
process.env.TRUSTED_PROXY_HOPS = "1";
process.env.SPACEPAY_WEBHOOK_SECRET = "test-webhook-secret";
process.env.SPACEPAY_API_KEY = "test-api-key";
process.env.MIN_DEPOSIT_RUPEES = "50";
process.env.MAX_DEPOSIT_RUPEES = "100000";
process.env.MIN_WITHDRAWAL_RUPEES = "100";
process.env.MAX_WITHDRAWAL_DAILY_RUPEES = "10000";
process.env.CACHE_DISABLED = "true";
process.env.REDIS_URL = "";

// Suppress console.log in tests (keep console.error)
const origLog = console.log;
console.log = (...args: any[]) => {
  // Only suppress if not a vitest assertion
  if (typeof args[0] === "string" && args[0].includes("[instrumentation]")) return;
  if (typeof args[0] === "string" && args[0].includes("🔌")) return;
  origLog(...args);
};
