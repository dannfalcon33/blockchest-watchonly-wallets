import { describe, expect, it } from "vitest";
import { loginSchema } from "@/lib/validators/auth";

describe("Auth input validation", () => {
  it("accepts valid email or username identifier and password", () => {
    const emailRes = loginSchema.safeParse({
      identifier: "  master@blockchest.falconit.xyz ",
      password: "ValidMasterPassword#1",
    });
    expect(emailRes.success).toBe(true);
    if (emailRes.success) {
      expect(emailRes.data.identifier).toBe("master@blockchest.falconit.xyz");
    }

    const userRes = loginSchema.safeParse({
      identifier: "  Hulkermaster33 ",
      password: "ValidMasterPassword#1",
    });
    expect(userRes.success).toBe(true);
    if (userRes.success) {
      expect(userRes.data.identifier).toBe("Hulkermaster33");
    }
  });

  it("rejects too-short identifier or empty password", () => {
    expect(loginSchema.safeParse({ identifier: "ab", password: "abc" }).success).toBe(false);
    expect(loginSchema.safeParse({ identifier: "Hulkermaster33", password: "" }).success).toBe(
      false,
    );
  });
});
