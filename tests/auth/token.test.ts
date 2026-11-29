import { beforeAll, describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "@/lib/auth/token";
import { resetCachedEnvForTests } from "@/lib/env";

describe("Session JWT signing & verification", () => {
  beforeAll(() => {
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/test";
    process.env.AUTH_SECRET = "test-secret-key-at-least-32-characters-long-123456";
    process.env.APP_URL = "http://localhost:3000";
    resetCachedEnvForTests();
  });

  it("signs and verifies a valid master session token", async () => {
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    const token = await signSessionToken({
      sessionId: "sess_123",
      userId: "usr_master",
      sessionVersion: 2,
      expiresAt,
    });

    const payload = await verifySessionToken(token);
    expect(payload).not.toBeNull();
    expect(payload?.sid).toBe("sess_123");
    expect(payload?.sub).toBe("usr_master");
    expect(payload?.sv).toBe(2);
  });

  it("rejects tampered tokens", async () => {
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    const token = await signSessionToken({
      sessionId: "sess_456",
      userId: "usr_master",
      sessionVersion: 1,
      expiresAt,
    });

    const tampered = `${token.slice(0, -4)}AAAA`;
    await expect(verifySessionToken(tampered)).resolves.toBeNull();
  });

  it("rejects expired tokens", async () => {
    const expiredAt = new Date(Date.now() - 5_000);
    const token = await signSessionToken({
      sessionId: "sess_expired",
      userId: "usr_master",
      sessionVersion: 1,
      expiresAt: expiredAt,
    });

    await expect(verifySessionToken(token)).resolves.toBeNull();
  });
});
