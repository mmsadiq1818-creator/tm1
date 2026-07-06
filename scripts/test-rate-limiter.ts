// Test the rate limiter logic with no Redis (fallback path)
import { checkRateLimit } from "../src/lib/rate-limiter";

async function main() {
  process.env.REDIS_URL = "";
  
  console.log("=== Test 1: fail_open endpoint (api_default) ===");
  for (let i = 0; i < 3; i++) {
    const r = await checkRateLimit({
      endpoint: "api_default" as any,
      ip: "1.2.3.4",
    });
    console.log(`  attempt ${i+1}: allowed=${r.allowed} reason=${r.reason}`);
  }
  
  console.log("\n=== Test 2: fail_closed endpoint (login) ===");
  for (let i = 0; i < 3; i++) {
    const r = await checkRateLimit({
      endpoint: "login" as any,
      ip: "1.2.3.4",
    });
    console.log(`  attempt ${i+1}: allowed=${r.allowed} reason=${r.reason}`);
  }
  
  console.log("\n=== Test 3: role-based access ===");
  const tests = [
    { endpoint: "admin_api", userId: undefined, role: undefined, label: "guest→admin_api" },
    { endpoint: "admin_api", userId: "u1", role: "user", label: "user→admin_api" },
    { endpoint: "admin_api", userId: "a1", role: "admin", label: "admin→admin_api" },
    { endpoint: "payment_create", userId: undefined, role: undefined, label: "guest→payment_create" },
    { endpoint: "payment_create", userId: "u1", role: "user", label: "user→payment_create" },
    { endpoint: "tournament_join", userId: "u1", role: "user", label: "user→tournament_join" },
  ];
  for (const t of tests) {
    const r = await checkRateLimit({
      endpoint: t.endpoint as any,
      userId: t.userId,
      role: t.role,
      ip: "1.2.3.4",
    });
    console.log(`  ${t.label}: allowed=${r.allowed} limit=${r.limit} reason=${r.reason}`);
  }
}

main().catch(console.error);
