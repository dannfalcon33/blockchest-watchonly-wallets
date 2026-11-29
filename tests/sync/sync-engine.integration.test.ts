import dotenv from "dotenv";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SyncTrigger } from "@/generated/prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db/prisma";
import { WalletBalanceCache } from "@/services/blockchain/cache";
import { BlockchainRegistry } from "@/services/blockchain/registry";
import { MarketDataService } from "@/services/market/market-data.service";
import { getPortfolioOverview } from "@/services/portfolio/portfolio.service";
import { runPortfolioSync } from "@/services/sync/sync.service";
import { createUserWallet } from "@/services/wallets/wallet.service";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ path: ".env", quiet: true });

const describeWithDb = process.env.DATABASE_URL ? describe : describe.skip;

describeWithDb("SyncEngine & PortfolioService Neon integration (snapshots + idempotency)", () => {
  let masterUserId: string;
  let createdTempUser = false;
  let testWalletId: string | null = null;
  const createdSyncRunIds: string[] = [];

  beforeAll(async () => {
    const existing = await prisma.user.findUnique({
      where: { singletonKey: "MASTER" },
      select: { id: true },
    });

    if (existing) {
      masterUserId = existing.id;
    } else {
      const pwHash = await hashPassword("SyncTestTempMaster#2026!");
      const created = await prisma.user.create({
        data: {
          singletonKey: "MASTER",
          username: "SyncTestTempMaster",
          email: "sync-test-temp@blockchest.local",
          passwordHash: pwHash,
        },
        select: { id: true },
      });
      masterUserId = created.id;
      createdTempUser = true;
    }

    const wallet = await createUserWallet(masterUserId, {
      label: "ITEST Sync BTC Wallet",
      network: "BTC",
      address: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
      category: "COLD_STORAGE",
      notes: "Phase 06 integration test wallet",
    });
    testWalletId = wallet.id;
  });

  afterAll(async () => {
    if (createdSyncRunIds.length > 0) {
      await prisma.portfolioSnapshot.deleteMany({
        where: { syncRunId: { in: createdSyncRunIds } },
      });
      await prisma.walletBalanceSnapshot.deleteMany({
        where: { syncRunId: { in: createdSyncRunIds } },
      });
      await prisma.syncRun.deleteMany({
        where: { id: { in: createdSyncRunIds } },
      });
    }
    if (testWalletId) {
      await prisma.walletBalanceSnapshot.deleteMany({ where: { walletId: testWalletId } });
      await prisma.wallet.deleteMany({ where: { id: testWalletId } });
    }
    if (createdTempUser) {
      await prisma.user.deleteMany({ where: { id: masterUserId } });
    }
  });

  it("persists SyncRun, WalletBalanceSnapshot (quantity + price separately), PortfolioSnapshot, enforces scheduled idempotency, and reads real overview from Neon", async () => {
    const fetchedAt = new Date("2026-11-28T18:10:00.000Z");

    const mockRegistry = new BlockchainRegistry({
      cache: new WalletBalanceCache(),
      adapters: {
        BTC: {
          network: "BTC",
          providerName: "mempool-fixture",
          fetchWalletBalances: vi.fn().mockResolvedValue({
            provider: "mempool-fixture",
            fetchedAt,
            metadata: { tokenDiscoveryMode: "native-only" },
            assets: [
              {
                walletId: testWalletId!,
                walletAddress: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
                network: "BTC",
                assetId: "native:BTC",
                symbol: "BTC",
                name: "Bitcoin",
                contractAddress: null,
                decimals: 8,
                balance: "1.25",
                balanceUsd: null,
                priceUsd: null,
                fetchedAt,
              },
            ],
          }),
        },
      },
    });

    const mockMarket = new MarketDataService({
      persistToDb: false,
      provider: {
        name: "coingecko-fixture",
        fetchQuotes: vi.fn().mockResolvedValue(
          new Map([
            [
              "bitcoin",
              {
                externalId: "bitcoin",
                priceUsd: "60000",
                change24hPct: "1.2",
                high24hUsd: "61000",
                low24hUsd: "59000",
                quotedAt: fetchedAt,
                source: "coingecko-fixture",
              },
            ],
          ]),
        ),
        fetchHistory: vi.fn(),
      },
    });

    // 1. Run sync
    const first = await runPortfolioSync({
      userId: masterUserId,
      trigger: SyncTrigger.SCHEDULED,
      force: true,
      blockchainRegistry: mockRegistry,
      marketDataService: mockMarket,
    });

    expect(first.skipped).toBe(false);
    expect(first.syncRunId).not.toBeNull();
    if (first.syncRunId) createdSyncRunIds.push(first.syncRunId);
    expect(first.status).toBe("SUCCESS");

    // Verify quantity and priceUsd are stored separately in WalletBalanceSnapshot
    const persistedBalance = await prisma.walletBalanceSnapshot.findFirst({
      where: { syncRunId: first.syncRunId!, walletId: testWalletId! },
      select: { quantity: true, priceUsd: true, valueUsd: true },
    });
    expect(persistedBalance?.quantity.toFixed(2)).toBe("1.25");
    expect(persistedBalance?.priceUsd?.toFixed(2)).toBe("60000.00");
    expect(persistedBalance?.valueUsd?.toFixed(2)).toBe("75000.00");

    // 2. Scheduled retry within 60s must be idempotent (no duplicate snapshot)
    const second = await runPortfolioSync({
      userId: masterUserId,
      trigger: SyncTrigger.SCHEDULED,
      force: false,
      blockchainRegistry: mockRegistry,
      marketDataService: mockMarket,
    });
    expect(second.skipped).toBe(true);
    expect(second.reason).toBe("idempotent_recent_run");

    // 3. PortfolioService reads persisted overview strictly from Neon
    const overview = await getPortfolioOverview(masterUserId);
    expect(overview.hasSyncedData).toBe(true);
    expect(overview.coverage.totalSnapshots).toBeGreaterThanOrEqual(1);
    expect(overview.holdings.some((h) => h.symbol === "BTC")).toBe(true);
  });
});
