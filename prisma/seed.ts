import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { NetworkCode, PrismaClient, ThemePreset } from "../src/generated/prisma/client";
import { isArgon2idHash } from "../src/lib/auth/password";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BASE_NETWORKS = [
  {
    code: NetworkCode.BTC,
    name: "Bitcoin",
    nativeSymbol: "BTC",
    nativeName: "Bitcoin",
    nativeDecimals: 8,
  },
  {
    code: NetworkCode.ETH,
    name: "Ethereum",
    nativeSymbol: "ETH",
    nativeName: "Ether",
    nativeDecimals: 18,
  },
  {
    code: NetworkCode.SOL,
    name: "Solana",
    nativeSymbol: "SOL",
    nativeName: "Solana",
    nativeDecimals: 9,
  },
  {
    code: NetworkCode.BNB,
    name: "BNB Chain",
    nativeSymbol: "BNB",
    nativeName: "BNB",
    nativeDecimals: 18,
  },
] as const;

async function main() {
  const connectionString =
    process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("Missing DATABASE_URL / DIRECT_URL for seeding.");
  }

  const pool = new Pool({ connectionString });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    // 1. Seed supported networks and their native assets idempotently
    for (const net of BASE_NETWORKS) {
      const network = await prisma.network.upsert({
        where: { code: net.code },
        update: {
          name: net.name,
          nativeSymbol: net.nativeSymbol,
          nativeName: net.nativeName,
          nativeDecimals: net.nativeDecimals,
        },
        create: net,
      });

      await prisma.asset.upsert({
        where: {
          networkId_assetKey: {
            networkId: network.id,
            assetKey: `native:${net.code}`,
          },
        },
        update: {
          symbol: net.nativeSymbol,
          name: net.nativeName,
          decimals: net.nativeDecimals,
          isNative: true,
        },
        create: {
          networkId: network.id,
          assetKey: `native:${net.code}`,
          symbol: net.nativeSymbol,
          name: net.nativeName,
          decimals: net.nativeDecimals,
          isNative: true,
        },
      });
    }
    console.log("Seeded 4 base networks (BTC, ETH, SOL, BNB) and native assets.");

    // 2. Idempotent single master account creation (never overwrites existing account)
    const existingMaster = await prisma.user.findUnique({
      where: { singletonKey: "MASTER" },
      select: { id: true, username: true, email: true },
    });

    if (existingMaster) {
      await prisma.userSettings.upsert({
        where: { userId: existingMaster.id },
        update: {},
        create: {
          userId: existingMaster.id,
          theme: ThemePreset.CRIMSON_PROTOCOL,
          baseCurrency: "USD",
        },
      });
      console.log(
        `Master account already exists (${existingMaster.username} / ${existingMaster.email}). Skipping overwrite (use npm run auth:reset-password for controlled rotation).`,
      );
      return;
    }

    const adminUsername = process.env.BLOCKCHEST_ADMIN_USERNAME?.trim();
    const adminEmail = process.env.BLOCKCHEST_ADMIN_EMAIL?.trim().toLowerCase();
    const adminPasswordHash = process.env.BLOCKCHEST_ADMIN_PASSWORD_HASH?.trim();

    if (!adminUsername || !adminEmail || !adminPasswordHash) {
      console.log(
        "No master account exists yet and BLOCKCHEST_ADMIN_USERNAME / BLOCKCHEST_ADMIN_EMAIL / BLOCKCHEST_ADMIN_PASSWORD_HASH are not set.",
      );
      console.log(
        "Generate an Argon2id hash locally with `npm run auth:hash-password`, set those env vars, and re-run `npm run db:seed`.",
      );
      return;
    }

    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(adminUsername)) {
      throw new Error(
        "BLOCKCHEST_ADMIN_USERNAME must be 3-32 characters (letters, numbers, ., _, -).",
      );
    }

    if (!isArgon2idHash(adminPasswordHash)) {
      throw new Error(
        "BLOCKCHEST_ADMIN_PASSWORD_HASH must be a valid Argon2id hash ($argon2id$...). Plaintext passwords are rejected.",
      );
    }

    const master = await prisma.user.create({
      data: {
        singletonKey: "MASTER",
        username: adminUsername,
        email: adminEmail,
        passwordHash: adminPasswordHash,
        settings: {
          create: {
            theme: ThemePreset.CRIMSON_PROTOCOL,
            baseCurrency: "USD",
          },
        },
      },
      select: { id: true, username: true, email: true },
    });

    console.log(`Created single master account: ${master.username} (${master.email})`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
