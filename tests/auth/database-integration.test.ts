import dotenv from "dotenv";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { hashPassword, isArgon2idHash, verifyPassword } from "@/lib/auth/password";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const connectionString = process.env.DATABASE_URL;
const describeWithDb = connectionString ? describe : describe.skip;

describeWithDb("Neon PostgreSQL integration & single-master constraints", () => {
  let pool: Pool;
  let prisma: PrismaClient;

  beforeAll(() => {
    pool = new Pool({ connectionString });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

  it("connects to Neon PostgreSQL and reads seeded base networks", async () => {
    const ping = await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok`;
    expect(ping[0]?.ok).toBe(1);

    const networks = await prisma.network.findMany({
      orderBy: { code: "asc" },
      select: { code: true, nativeSymbol: true, isActive: true },
    });

    expect(networks.map((n) => n.code)).toEqual(["BTC", "ETH", "SOL", "BNB"]);
    expect(networks.every((n) => n.isActive)).toBe(true);
  });

  it("enforces single master user constraint at the PostgreSQL level and stores Argon2id hash", async () => {
    const existingMaster = await prisma.user.findUnique({
      where: { singletonKey: "MASTER" },
      select: { id: true, passwordHash: true },
    });

    let createdTempUserId: string | null = null;
    try {
      if (!existingMaster) {
        const tempHash = await hashPassword("TempIntegrationPass#2026!");
        const created = await prisma.user.create({
          data: {
            singletonKey: "MASTER",
            username: "TempIntegrationUser",
            email: "temp-integration-check@blockchest.local",
            passwordHash: tempHash,
          },
          select: { id: true, passwordHash: true },
        });
        createdTempUserId = created.id;
        expect(isArgon2idHash(created.passwordHash)).toBe(true);
        await expect(
          verifyPassword(created.passwordHash, "TempIntegrationPass#2026!"),
        ).resolves.toBe(true);
      } else {
        expect(isArgon2idHash(existingMaster.passwordHash)).toBe(true);
      }

      // Attempting to insert a second user MUST fail due to unique singletonKey="MASTER"
      const secondHash = await hashPassword("SecondUserAttempt#2026!");
      await expect(
        prisma.user.create({
          data: {
            username: "SecondUnauthorizedUser",
            email: "unauthorized-second-user@blockchest.local",
            passwordHash: secondHash,
          },
        }),
      ).rejects.toThrow();
    } finally {
      if (createdTempUserId) {
        await prisma.user.delete({ where: { id: createdTempUserId } });
      }
    }
  });
});
