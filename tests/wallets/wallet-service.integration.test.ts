import dotenv from "dotenv";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/password";
import {
  WalletServiceError,
  createUserWallet,
  deleteUserWallet,
  getUserWalletById,
  listUserWallets,
  updateUserWallet,
} from "@/services/wallets/wallet.service";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ path: ".env", quiet: true });

const describeWithDb = process.env.DATABASE_URL ? describe : describe.skip;

describeWithDb("WalletService Neon integration & backend authorization", () => {
  let masterUserId: string;
  let createdTempUser = false;
  const createdWalletIds: string[] = [];

  beforeAll(async () => {
    const existing = await prisma.user.findUnique({
      where: { singletonKey: "MASTER" },
      select: { id: true },
    });

    if (existing) {
      masterUserId = existing.id;
    } else {
      const pwHash = await hashPassword("WalletTestTempMaster#2026!");
      const created = await prisma.user.create({
        data: {
          singletonKey: "MASTER",
          username: "WalletTestTempMaster",
          email: "wallet-test-temp@blockchest.local",
          passwordHash: pwHash,
        },
        select: { id: true },
      });
      masterUserId = created.id;
      createdTempUser = true;
    }
  });

  afterAll(async () => {
    for (const walletId of createdWalletIds) {
      await prisma.walletBalanceSnapshot.deleteMany({ where: { walletId } });
      await prisma.wallet.deleteMany({ where: { id: walletId } });
    }
    if (createdTempUser) {
      await prisma.user.deleteMany({ where: { id: masterUserId } });
    }
  });

  it("registers multiple wallets per network, enforces case-insensitive deduplication, edits, archives, restores, and enforces ownership", async () => {
    // 1. Register two distinct ETH wallets (tests multi-wallet per network)
    const eth1 = await createUserWallet(masterUserId, {
      label: "ITEST ETH Vault 1",
      network: "ETH",
      address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
      category: "COLD_STORAGE",
      notes: "Integration test wallet 1",
    });
    createdWalletIds.push(eth1.id);

    const eth2 = await createUserWallet(masterUserId, {
      label: "ITEST ETH Trading 2",
      network: "ETH",
      address: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
      category: "TRADING",
      notes: null,
    });
    createdWalletIds.push(eth2.id);

    expect(eth1.normalizedAddress).toBe("0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48");
    expect(eth2.network).toBe("ETH");

    // 2. Duplicate address (different casing) on same network must fail with 409
    await expect(
      createUserWallet(masterUserId, {
        label: "Duplicate Attempt",
        network: "ETH",
        address: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        category: "SAVINGS",
        notes: null,
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: "DUPLICATE_WALLET" });

    // 3. Backend authorization: foreign userId CANNOT read, update, or delete this wallet
    const foreignUserId = "unauthorized_other_user_id";
    expect(await getUserWalletById(foreignUserId, eth1.id)).toBeNull();
    expect(await listUserWallets(foreignUserId)).toEqual([]);
    await expect(
      updateUserWallet(foreignUserId, eth1.id, { label: "Hijacked" }),
    ).rejects.toThrow(WalletServiceError);
    await expect(deleteUserWallet(foreignUserId, eth1.id)).rejects.toMatchObject({
      statusCode: 404,
      code: "WALLET_NOT_FOUND",
    });

    // 4. Owner can edit, archive, and restore
    const edited = await updateUserWallet(masterUserId, eth1.id, {
      label: "ITEST ETH Vault Renamed",
      category: "VAULT",
      archived: true,
    });
    expect(edited.label).toBe("ITEST ETH Vault Renamed");
    expect(edited.category).toBe("VAULT");
    expect(edited.archivedAt).not.toBeNull();
    expect(edited.isActive).toBe(false);

    // Re-adding an archived address advises restoring instead of creating a duplicate
    await expect(
      createUserWallet(masterUserId, {
        label: "Re-add Archived",
        network: "ETH",
        address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
        category: "COLD_STORAGE",
        notes: null,
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: "DUPLICATE_ARCHIVED_WALLET" });

    const restored = await updateUserWallet(masterUserId, eth1.id, { archived: false });
    expect(restored.archivedAt).toBeNull();
    expect(restored.isActive).toBe(true);

    // 5. Deleting wallets with 0 snapshots succeeds cleanly
    await deleteUserWallet(masterUserId, eth1.id);
    await deleteUserWallet(masterUserId, eth2.id);
    expect(await getUserWalletById(masterUserId, eth1.id)).toBeNull();
  });
});
