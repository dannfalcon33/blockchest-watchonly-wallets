import { describe, expect, it } from "vitest";
import { hashPassword, isArgon2idHash, verifyPassword } from "@/lib/auth/password";

describe("Argon2id password hashing", () => {
  it("hashes with Argon2id and verifies matching password", async () => {
    const sample = "BlockChest#TestMaster2026!";
    const hash = await hashPassword(sample);

    expect(isArgon2idHash(hash)).toBe(true);
    expect(hash).toContain("$argon2id$");
    expect(hash).not.toContain(sample);

    await expect(verifyPassword(hash, sample)).resolves.toBe(true);
    await expect(verifyPassword(hash, "WrongPassword#2026!")).resolves.toBe(false);
  });

  it("produces distinct salted hashes for identical passwords", async () => {
    const sample = "BlockChest#UniqueSalt2026!";
    const hashA = await hashPassword(sample);
    const hashB = await hashPassword(sample);

    expect(hashA).not.toBe(hashB);
    await expect(verifyPassword(hashA, sample)).resolves.toBe(true);
    await expect(verifyPassword(hashB, sample)).resolves.toBe(true);
  });

  it("rejects short passwords and non-Argon2id stored strings", async () => {
    await expect(hashPassword("short")).rejects.toThrow(/at least 12 characters/i);
    expect(isArgon2idHash("plaintext")).toBe(false);
    expect(isArgon2idHash("$2b$10$notargon2hash")).toBe(false);
    await expect(verifyPassword("plaintext", "plaintext")).resolves.toBe(false);
  });
});
