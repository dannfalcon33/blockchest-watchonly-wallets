import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import { GET as cronGet, POST as cronPost } from "@/app/api/cron/sync/route";
import { proxy } from "@/proxy";

function walkSourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "generated") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkSourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) results.push(full);
  }
  return results;
}

describe("Phase 07 Security Hardening & Authorization Guardrails", () => {
  const originalCronSecret = process.env.CRON_SECRET;

  afterEach(() => {
    if (originalCronSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalCronSecret;
    }
  });

  it("blocks unauthenticated requests across all protected pages and APIs via proxy", async () => {
    for (const pagePath of ["/", "/dashboard", "/wallets", "/assets", "/analytics", "/settings"]) {
      const req = new NextRequest(`https://blockchest.falconit.xyz${pagePath}`);
      const res = await proxy(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("https://blockchest.falconit.xyz/login");
    }

    for (const apiPath of [
      "/api/auth/session",
      "/api/health",
      "/api/settings/preferences",
      "/api/wallets",
      "/api/wallets/balances",
      "/api/market/overview",
      "/api/market/history",
      "/api/portfolio/overview",
      "/api/sync",
    ]) {
      const req = new NextRequest(`https://blockchest.falconit.xyz${apiPath}`);
      const res = await proxy(req);
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("rejects unauthorized /api/cron/sync requests without a valid CRON_SECRET bearer token", async () => {
    process.env.CRON_SECRET = "super-strong-cron-secret-value-2026";

    const noAuthReq = new NextRequest("https://blockchest.falconit.xyz/api/cron/sync", {
      method: "POST",
    });
    expect((await cronPost(noAuthReq)).status).toBe(401);

    const wrongAuthReq = new NextRequest("https://blockchest.falconit.xyz/api/cron/sync", {
      method: "GET",
      headers: { Authorization: "Bearer wrong-secret-value-2026" },
    });
    expect((await cronGet(wrongAuthReq)).status).toBe(401);

    // Unset CRON_SECRET must fail closed (401)
    delete process.env.CRON_SECRET;
    const unsetSecretReq = new NextRequest("https://blockchest.falconit.xyz/api/cron/sync", {
      method: "POST",
      headers: { Authorization: "Bearer anything" },
    });
    expect((await cronPost(unsetSecretReq)).status).toBe(401);
  });

  it("contains zero NEXT_PUBLIC_ secret leaks, zero GSAP imports, zero leftover mocks, and no public signup routes", () => {
    const srcRoot = path.resolve(process.cwd(), "src");
    const files = walkSourceFiles(srcRoot);
    expect(files.length).toBeGreaterThan(20);

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).not.toMatch(/NEXT_PUBLIC_(DATABASE|AUTH|SECRET|KEY|CRON|NEON)/i);
      expect(content).not.toMatch(/from\s+["']gsap["']/);
      expect(content).not.toMatch(/@\/mocks\//);
    }

    // Ensure no public signup/register/temp-recovery routes exist
    expect(fs.existsSync(path.join(srcRoot, "app", "(auth)", "register"))).toBe(false);
    expect(fs.existsSync(path.join(srcRoot, "app", "(auth)", "signup"))).toBe(false);
    expect(fs.existsSync(path.join(srcRoot, "app", "api", "auth", "register"))).toBe(false);
    expect(fs.existsSync(path.join(srcRoot, "app", "api", "auth", "temp-recovery"))).toBe(false);
    expect(fs.existsSync(path.join(srcRoot, "mocks"))).toBe(false);
  });
});
