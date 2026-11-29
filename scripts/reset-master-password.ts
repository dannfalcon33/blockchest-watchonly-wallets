import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { isArgon2idHash } from "../src/lib/auth/password";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

async function main() {
  const args = process.argv.slice(2);
  const confirmed = args.includes("--confirm");
  const newHash = process.env.NEW_MASTER_PASSWORD_HASH?.trim();

  if (!confirmed) {
    console.error(
      "Usage: NEW_MASTER_PASSWORD_HASH='<argon2id-hash>' npm run auth:reset-password -- --confirm",
    );
    console.error("Generate the hash locally first with `npm run auth:hash-password`.");
    process.exit(1);
  }

  if (!newHash || !isArgon2idHash(newHash)) {
    console.error(
      "Error: NEW_MASTER_PASSWORD_HASH must be set to a valid Argon2id hash ($argon2id$...).",
    );
    process.exit(1);
  }

  const connectionString =
    process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("Missing DATABASE_URL / DIRECT_URL.");
  }

  const pool = new Pool({ connectionString });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const result = await prisma.$transaction(async (tx) => {
      const master = await tx.user.findUnique({
        where: { singletonKey: "MASTER" },
        select: { id: true, email: true, sessionVersion: true },
      });

      if (!master) {
        throw new Error("Master account does not exist. Run `npm run db:seed` first.");
      }

      const updated = await tx.user.update({
        where: { id: master.id },
        data: {
          passwordHash: newHash,
          sessionVersion: { increment: 1 },
        },
        select: { email: true, sessionVersion: true },
      });

      const revoked = await tx.authSession.updateMany({
        where: { userId: master.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      return { updated, revokedCount: revoked.count };
    });

    console.log(
      `Master password rotated for ${result.updated.email}. Session version is now ${result.updated.sessionVersion}. Revoked ${result.revokedCount} active session(s).`,
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Password rotation failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
