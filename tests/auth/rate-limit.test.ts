import { describe, expect, it } from "vitest";
import {
  buildLoginRateLimitKey,
  computeProgressiveLockoutSeconds,
} from "@/lib/auth/rate-limit";

describe("Login progressive rate limiting", () => {
  it("allows the first 4 failed attempts without lockout", () => {
    expect(computeProgressiveLockoutSeconds(1)).toBe(0);
    expect(computeProgressiveLockoutSeconds(4)).toBe(0);
  });

  it("applies exponential backoff starting on attempt 5 and caps at 30 minutes", () => {
    expect(computeProgressiveLockoutSeconds(5)).toBe(30);
    expect(computeProgressiveLockoutSeconds(6)).toBe(60);
    expect(computeProgressiveLockoutSeconds(7)).toBe(120);
    expect(computeProgressiveLockoutSeconds(8)).toBe(240);
    expect(computeProgressiveLockoutSeconds(20)).toBe(1800);
  });

  it("hashes IP address so raw IPs are never stored as keys", () => {
    const ip = "203.0.113.42";
    const key = buildLoginRateLimitKey(ip);
    expect(key.startsWith("login:")).toBe(true);
    expect(key).not.toContain(ip);
  });
});
