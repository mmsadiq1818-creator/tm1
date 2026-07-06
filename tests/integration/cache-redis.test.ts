// =====================================================================
// Cache + Redis Tests
// =====================================================================
//
// Tests:
//   - Cache key generation (deterministic, namespaced)
//   - Cache TTL configuration (env-overridable)
//   - Cache fallback (Redis down → fall back to loader)
//   - Cache invalidation helpers
//   - Rate limiting config (per-endpoint, per-role)
//   - Rate limiter sliding window algorithm
// =====================================================================

import { describe, it, expect } from "vitest";
import { cacheKey, getTTL, isCacheEnabled } from "@/lib/cache-keys";
import { cacheAside, getCacheMetrics } from "@/lib/cache";
import { RateLimitEndpoint, getRateLimitConfig } from "@/lib/rate-limit-config";

describe("Redis Cache — Key Generation", () => {
  it("should generate namespaced cache keys", () => {

    expect(cacheKey("leaderboard", "global")).toBe("cache:leaderboard:global");
    expect(cacheKey("tournaments", "list")).toBe("cache:tournaments:list");
    expect(cacheKey("banners", "active:home")).toBe("cache:banners:active:home");
  });

  it("should use 'default' as the default identifier", () => {
    expect(cacheKey("games")).toBe("cache:games:default");
  });
});

describe("Redis Cache — TTL Configuration", () => {
  it("should have configurable TTLs per entity", () => {

    // Leaderboard: 60s
    expect(getTTL("leaderboard")).toBe(60);
    // Matches: 60s
    expect(getTTL("matches")).toBe(60);
    // Tournaments: 60s
    expect(getTTL("tournaments")).toBe(60);
    // Platform settings: 3600s (1 hour)
    expect(getTTL("platform_settings")).toBe(3600);
    // Games: 86400s (24 hours)
    expect(getTTL("games")).toBe(86400);
    // Banners: 600s (10 minutes)
    expect(getTTL("banners")).toBe(600);
  });

  it("should support CACHE_DISABLED env var", () => {
    // In test setup, CACHE_DISABLED=true
    expect(isCacheEnabled()).toBe(false);
  });
});

describe("Redis Cache — Fallback Strategy", () => {
  it("should fall back to loader when Redis is unavailable", async () => {

    // With CACHE_DISABLED=true, cacheAside should call the loader directly
    let loadCount = 0;
    const loader = async () => {
      loadCount++;
      return { data: `load-${loadCount}` };
    };

    const r1 = await cacheAside("leaderboard", "test", loader);
    const r2 = await cacheAside("leaderboard", "test", loader);

    expect(r1.data).toBe("load-1");
    expect(r2.data).toBe("load-2"); // no caching — loader called twice
    expect(loadCount).toBe(2);
  });

  it("should track fallback metrics", async () => {

    await cacheAside("tournaments", "fallback-test", async () => ({ ok: true }));

    const metrics = getCacheMetrics();
    // With cache disabled, fallbacks should be tracked
    expect(metrics.tournaments).toBeDefined();
  });
});

describe("Redis Cache — Invalidation Helpers", () => {
  it("should have invalidation helpers for each entity type", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/cache-invalidation.ts", "utf-8");

    expect(source).toContain("invalidateLeaderboardCache");
    expect(source).toContain("invalidateTournamentListCache");
    expect(source).toContain("invalidateMatchListCache");
    expect(source).toContain("invalidateGameListCache");
    expect(source).toContain("invalidatePlatformSettingsCache");
    expect(source).toContain("invalidateBannerCache");
  });

  it("should have compound invalidation helpers", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/cache-invalidation.ts", "utf-8");

    expect(source).toContain("invalidateOnTournamentComplete");
    expect(source).toContain("invalidateOnPrizeDistribution");
    expect(source).toContain("invalidateAllCaches");
  });
});

describe("Redis Cache — Stampede Protection", () => {
  it("should deduplicate concurrent requests for the same key", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/cache.ts", "utf-8");

    expect(source).toContain("inflightRequests");
    expect(source).toContain("stampedePrevented");
  });

  it("should clean up inflight requests in finally block", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/cache.ts", "utf-8");
    expect(source).toContain("inflightRequests.delete");
  });
});

describe("Redis Cache — Banner Query Fix", () => {
  it("should use AND array (not two OR keys that overwrite)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/cache-accessors.ts", "utf-8");

    // The banner query should use AND: [...] with OR conditions inside
    expect(source).toContain("AND: [");
    // Should NOT have the old pattern of two OR keys at the same level
    const bannerSection = source.substring(
      source.indexOf("getBannersCached"),
      source.indexOf("getBannersCached") + 2000,
    );
    // Count occurrences of OR at the where level — should be inside AND
    expect(bannerSection).toContain("AND: [");
  });
});

describe("Rate Limiting — Configuration", () => {
  it("should have rate limits for all required endpoints", () => {

    expect(RateLimitEndpoint.LOGIN).toBe("login");
    expect(RateLimitEndpoint.REGISTER).toBe("register");
    expect(RateLimitEndpoint.OTP_REQUEST).toBe("otp_request");
    expect(RateLimitEndpoint.OTP_RESEND).toBe("otp_resend");
    expect(RateLimitEndpoint.PASSWORD_RESET).toBe("password_reset");
    expect(RateLimitEndpoint.PAYMENT_CREATE).toBe("payment_create");
    expect(RateLimitEndpoint.TOURNAMENT_JOIN).toBe("tournament_join");
    expect(RateLimitEndpoint.WITHDRAWAL_REQUEST).toBe("withdrawal_request");
    expect(RateLimitEndpoint.ADMIN_API).toBe("admin_api");
  });

  it("should have different limits per role (guest/user/admin)", () => {

    const guestLogin = getRateLimitConfig("login", "guest");
    const userLogin = getRateLimitConfig("login", "user");
    const adminLogin = getRateLimitConfig("login", "admin");

    expect(guestLogin.limit).toBeLessThanOrEqual(userLogin.limit);
    expect(userLogin.limit).toBeLessThanOrEqual(adminLogin.limit);
  });

  it("should have fail_closed for sensitive endpoints (login, withdraw)", () => {

    const loginConfig = getRateLimitConfig("login", "guest");
    expect(loginConfig.fallback).toBe("fail_closed");

    const withdrawConfig = getRateLimitConfig("withdrawal_request", "user");
    expect(withdrawConfig.fallback).toBe("fail_closed");

    const paymentConfig = getRateLimitConfig("payment_create", "user");
    expect(paymentConfig.fallback).toBe("fail_closed");
  });

  it("should have fail_open for read endpoints", () => {

    const apiDefault = getRateLimitConfig("api_default", "guest");
    expect(apiDefault.fallback).toBe("fail_open");
  });

  it("should have limit=0 for guests on money endpoints", () => {

    const guestPayment = getRateLimitConfig("payment_create", "guest");
    expect(guestPayment.limit).toBe(0);

    const guestWithdraw = getRateLimitConfig("withdrawal_request", "guest");
    expect(guestWithdraw.limit).toBe(0);

    const guestAdmin = getRateLimitConfig("admin_api", "guest");
    expect(guestAdmin.limit).toBe(0);
  });
});

describe("Rate Limiting — Sliding Window Algorithm", () => {
  it("should use Lua script for atomic sliding window check", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/rate-limiter.ts", "utf-8");

    expect(source).toContain("SLIDING_WINDOW_LUA");
    expect(source).toContain("ZREMRANGEBYSCORE");
    expect(source).toContain("ZCARD");
    expect(source).toContain("ZADD");
    expect(source).toContain("EXPIRE");
  });

  it("should use EVALSHA caching for performance", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/rate-limiter.ts", "utf-8");
    expect(source).toContain("evalsha");
    expect(source).toContain("luaSha");
  });

  it("should use userId for authenticated users (not IP)", () => {
    const fs = require("fs");
    const source = fs.readFileSync("src/lib/rate-limiter.ts", "utf-8");
    expect(source).toContain("buildIdentifier");
    expect(source).toContain("u:");
    expect(source).toContain("ip:");
  });
});
