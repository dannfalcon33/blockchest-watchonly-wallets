import "server-only";
import { Prisma, SyncStatus, SyncTrigger } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { logOperationalEvent } from "@/lib/utils/logger";
import { sanitizeProviderError } from "@/services/blockchain/http";
import {
  BlockchainRegistry,
  createDefaultBlockchainRegistry,
} from "@/services/blockchain/registry";
import {
  MarketDataService,
  getSharedMarketDataService,
} from "@/services/market/market-data.service";
import { calculateAssetValueUsd } from "@/services/portfolio/valuation";

const RUNNING_LOCK_WINDOW_MS = 5 * 60 * 1000; // 5 min stale lock recovery
const SCHEDULED_IDEMPOTENCY_WINDOW_MS = 60 * 1000; // Prevent duplicate scheduled snapshots within 60s

export interface RunPortfolioSyncOptions {
  userId: string;
  trigger?: SyncTrigger;
  force?: boolean;
  bypassBlockchainCache?: boolean;
  blockchainRegistry?: BlockchainRegistry;
  marketDataService?: MarketDataService;
}

export interface PortfolioSyncOutcome {
  skipped: boolean;
  reason?: "sync_in_progress" | "idempotent_recent_run" | "no_active_wallets";
  syncRunId: string | null;
  status: SyncStatus | null;
  walletsProcessed: number;
  networksSucceeded: number;
  networksFailed: number;
  totalValueUsd: string | null;
  pricedAssetsCount: number;
  unpricedAssetsCount: number;
  isComplete: boolean;
  durationMs: number;
  errorSummary: string | null;
  capturedAt: string;
}

export async function runPortfolioSync(
  options: RunPortfolioSyncOptions,
): Promise<PortfolioSyncOutcome> {
  const startedAt = new Date();
  const trigger = options.trigger ?? SyncTrigger.MANUAL;

  // 1. Concurrency guard: prevent overlapping runs for the same user
  const activeRun = await prisma.syncRun.findFirst({
    where: {
      userId: options.userId,
      status: SyncStatus.RUNNING,
      startedAt: { gt: new Date(startedAt.getTime() - RUNNING_LOCK_WINDOW_MS) },
    },
    select: { id: true },
  });

  if (activeRun) {
    return {
      skipped: true,
      reason: "sync_in_progress",
      syncRunId: activeRun.id,
      status: SyncStatus.RUNNING,
      walletsProcessed: 0,
      networksSucceeded: 0,
      networksFailed: 0,
      totalValueUsd: null,
      pricedAssetsCount: 0,
      unpricedAssetsCount: 0,
      isComplete: false,
      durationMs: 0,
      errorSummary: null,
      capturedAt: startedAt.toISOString(),
    };
  }

  // 2. Idempotency guard for scheduled retries
  if (!options.force && trigger === SyncTrigger.SCHEDULED) {
    const recentSuccess = await prisma.syncRun.findFirst({
      where: {
        userId: options.userId,
        status: { in: [SyncStatus.SUCCESS, SyncStatus.PARTIAL] },
        finishedAt: { gt: new Date(startedAt.getTime() - SCHEDULED_IDEMPOTENCY_WINDOW_MS) },
      },
      orderBy: { finishedAt: "desc" },
      select: {
        id: true,
        status: true,
        walletsProcessed: true,
        networksSucceeded: true,
        networksFailed: true,
        portfolioSnapshots: {
          take: 1,
          orderBy: { capturedAt: "desc" },
          select: {
            totalValueUsd: true,
            pricedAssetsCount: true,
            unpricedAssetsCount: true,
            isComplete: true,
            capturedAt: true,
          },
        },
      },
    });

    if (recentSuccess) {
      const snap = recentSuccess.portfolioSnapshots[0];
      return {
        skipped: true,
        reason: "idempotent_recent_run",
        syncRunId: recentSuccess.id,
        status: recentSuccess.status,
        walletsProcessed: recentSuccess.walletsProcessed,
        networksSucceeded: recentSuccess.networksSucceeded,
        networksFailed: recentSuccess.networksFailed,
        totalValueUsd: snap ? snap.totalValueUsd.toFixed(2) : null,
        pricedAssetsCount: snap?.pricedAssetsCount ?? 0,
        unpricedAssetsCount: snap?.unpricedAssetsCount ?? 0,
        isComplete: snap?.isComplete ?? false,
        durationMs: 0,
        errorSummary: null,
        capturedAt: (snap?.capturedAt ?? startedAt).toISOString(),
      };
    }
  }

  // 3. Load active (non-archived) wallets
  const activeWallets = await prisma.wallet.findMany({
    where: {
      userId: options.userId,
      isActive: true,
      archivedAt: null,
    },
    select: {
      id: true,
      networkId: true,
      address: true,
      normalizedAddress: true,
      network: {
        select: { code: true },
      },
    },
  });

  if (activeWallets.length === 0) {
    return {
      skipped: true,
      reason: "no_active_wallets",
      syncRunId: null,
      status: null,
      walletsProcessed: 0,
      networksSucceeded: 0,
      networksFailed: 0,
      totalValueUsd: null,
      pricedAssetsCount: 0,
      unpricedAssetsCount: 0,
      isComplete: true,
      durationMs: 0,
      errorSummary: null,
      capturedAt: startedAt.toISOString(),
    };
  }

  // 4. Create SyncRun record
  const syncRun = await prisma.syncRun.create({
    data: {
      userId: options.userId,
      status: SyncStatus.RUNNING,
      trigger,
      startedAt,
      walletsProcessed: activeWallets.length,
    },
    select: { id: true },
  });

  const registry = options.blockchainRegistry ?? createDefaultBlockchainRegistry();
  const marketService = options.marketDataService ?? getSharedMarketDataService();

  try {
    // 5. Fetch on-chain balances across all active wallets (fault-isolated)
    const balanceResults = await registry.fetchManyWalletBalances(
      activeWallets.map((w) => ({
        id: w.id,
        network: w.network.code,
        address: w.address,
        normalizedAddress: w.normalizedAddress,
      })),
      { bypassCache: options.bypassBlockchainCache ?? Boolean(options.force) },
    );

    const networkIdByWalletId = new Map(activeWallets.map((w) => [w.id, w.networkId]));

    const succeededResults = balanceResults.filter((r) => r.status === "ok");
    const failedResults = balanceResults.filter((r) => r.status === "error");

    const succeededNetworks = new Set(succeededResults.map((r) => r.network));
    const failedNetworks = new Set(failedResults.map((r) => r.network));

    // 6. Ensure all discovered assets exist in Neon `Asset` table and batch-fetch prices
    const uniqueAssetRequests = new Map<
      string,
      {
        networkId: string;
        network: "BTC" | "ETH" | "SOL" | "BNB";
        assetKey: string;
        symbol: string;
        name: string;
        contractAddress: string | null;
        decimals: number;
        isNative: boolean;
      }
    >();

    for (const walletRes of succeededResults) {
      const networkId = networkIdByWalletId.get(walletRes.walletId)!;
      for (const asset of walletRes.assets) {
        const compositeKey = `${asset.network}:${asset.assetId}`;
        if (!uniqueAssetRequests.has(compositeKey)) {
          uniqueAssetRequests.set(compositeKey, {
            networkId,
            network: asset.network,
            assetKey: asset.assetId,
            symbol: asset.symbol,
            name: asset.name,
            contractAddress: asset.contractAddress ?? null,
            decimals: asset.decimals,
            isNative: asset.assetId.startsWith("native:"),
          });
        }
      }
    }

    const dbAssetIdByComposite = new Map<string, string>();
    for (const [compositeKey, meta] of uniqueAssetRequests.entries()) {
      const upserted = await prisma.asset.upsert({
        where: {
          networkId_assetKey: {
            networkId: meta.networkId,
            assetKey: meta.assetKey,
          },
        },
        update: {
          symbol: meta.symbol,
          name: meta.name,
          decimals: meta.decimals,
        },
        create: {
          networkId: meta.networkId,
          assetKey: meta.assetKey,
          symbol: meta.symbol,
          name: meta.name,
          contractAddress: meta.contractAddress,
          decimals: meta.decimals,
          isNative: meta.isNative,
        },
        select: { id: true },
      });
      dbAssetIdByComposite.set(compositeKey, upserted.id);
    }

    // 7. Batch fetch USD market prices
    const requestedPriceDescriptors = Array.from(uniqueAssetRequests.values()).map((a) => ({
      assetId: a.assetKey,
      network: a.network,
      symbol: a.symbol,
      name: a.name,
    }));

    const marketResponse =
      requestedPriceDescriptors.length > 0
        ? await marketService.getQuotesForAssets(requestedPriceDescriptors, {
            forceRefresh: Boolean(options.force),
          })
        : { quotes: [], provider: "coingecko", hasStaleData: false, checkedAt: startedAt.toISOString() };

    const quoteByAssetKey = new Map(
      marketResponse.quotes.map((q) => [`${q.network}:${q.assetId}`, q]),
    );

    // 8. Calculate valuations and build WalletBalanceSnapshot rows (preserving quantity + price separately)
    let totalValueDec = new Prisma.Decimal(0);
    const pricedAssetKeys = new Set<string>();
    const unpricedAssetKeys = new Set<string>();
    const snapshotRows: Prisma.WalletBalanceSnapshotCreateManyInput[] = [];

    for (const walletRes of succeededResults) {
      for (const asset of walletRes.assets) {
        const compositeKey = `${asset.network}:${asset.assetId}`;
        const dbAssetId = dbAssetIdByComposite.get(compositeKey);
        if (!dbAssetId) continue;

        const quote = quoteByAssetKey.get(compositeKey);
        const priceUsd = quote?.priceUsd ?? null;
        const valueUsd = calculateAssetValueUsd(asset.balance, priceUsd);

        if (valueUsd !== null) {
          totalValueDec = totalValueDec.plus(new Prisma.Decimal(valueUsd));
          pricedAssetKeys.add(compositeKey);
        } else {
          unpricedAssetKeys.add(compositeKey);
        }

        snapshotRows.push({
          walletId: walletRes.walletId,
          assetId: dbAssetId,
          syncRunId: syncRun.id,
          quantity: new Prisma.Decimal(asset.balance),
          priceUsd: priceUsd !== null ? new Prisma.Decimal(priceUsd) : null,
          valueUsd: valueUsd !== null ? new Prisma.Decimal(valueUsd) : null,
          priceTimestamp: quote?.quotedAt ?? null,
          source: walletRes.provider,
          fetchedAt: walletRes.fetchedAt,
        });
      }
    }

    const finishedAt = new Date();
    const durationMs = Math.max(1, finishedAt.getTime() - startedAt.getTime());

    const finalStatus: SyncStatus =
      succeededResults.length === 0
        ? SyncStatus.FAILED
        : failedResults.length > 0 || marketResponse.hasStaleData
          ? SyncStatus.PARTIAL
          : SyncStatus.SUCCESS;

    const isComplete = failedResults.length === 0 && unpricedAssetKeys.size === 0;

    const errorParts: string[] = [];
    for (const fail of failedResults) {
      errorParts.push(`${fail.network} (${fail.provider}): ${fail.error}`);
    }
    if (marketResponse.error) {
      errorParts.push(`Market (${marketResponse.provider}): ${marketResponse.error}`);
    }
    const errorSummary =
      errorParts.length > 0 ? sanitizeProviderError(errorParts.join(" | ")) : null;

    await prisma.$transaction(async (tx) => {
      if (snapshotRows.length > 0) {
        await tx.walletBalanceSnapshot.createMany({
          data: snapshotRows,
        });
      }

      // Only create a consolidated PortfolioSnapshot when at least one wallet succeeded
      if (succeededResults.length > 0) {
        await tx.portfolioSnapshot.create({
          data: {
            userId: options.userId,
            syncRunId: syncRun.id,
            totalValueUsd: totalValueDec.toDecimalPlaces(2),
            pricedAssetsCount: pricedAssetKeys.size,
            unpricedAssetsCount: unpricedAssetKeys.size,
            isComplete,
            capturedAt: finishedAt,
          },
        });
      }

      await tx.syncRun.update({
        where: { id: syncRun.id },
        data: {
          status: finalStatus,
          finishedAt,
          durationMs,
          walletsProcessed: activeWallets.length,
          networksSucceeded: succeededNetworks.size,
          networksFailed: failedNetworks.size,
          errorSummary,
          metadata: {
            marketProvider: marketResponse.provider,
            hasStalePrices: marketResponse.hasStaleData,
            snapshotsWritten: snapshotRows.length,
          },
        },
      });
    });

    logOperationalEvent(
      finalStatus === SyncStatus.FAILED ? "error" : finalStatus === SyncStatus.PARTIAL ? "warn" : "info",
      "portfolio_sync_completed",
      {
        syncRunId: syncRun.id,
        trigger,
        status: finalStatus,
        walletsProcessed: activeWallets.length,
        networksSucceeded: succeededNetworks.size,
        networksFailed: failedNetworks.size,
        durationMs,
        isComplete,
      },
    );

    return {
      skipped: false,
      syncRunId: syncRun.id,
      status: finalStatus,
      walletsProcessed: activeWallets.length,
      networksSucceeded: succeededNetworks.size,
      networksFailed: failedNetworks.size,
      totalValueUsd:
        succeededResults.length > 0 ? totalValueDec.toDecimalPlaces(2).toFixed(2) : null,
      pricedAssetsCount: pricedAssetKeys.size,
      unpricedAssetsCount: unpricedAssetKeys.size,
      isComplete,
      durationMs,
      errorSummary,
      capturedAt: finishedAt.toISOString(),
    };
  } catch (err) {
    const finishedAt = new Date();
    const durationMs = Math.max(1, finishedAt.getTime() - startedAt.getTime());
    const errorSummary = sanitizeProviderError(err, "Portfolio sync failed unexpectedly.");

    await prisma.syncRun.update({
      where: { id: syncRun.id },
      data: {
        status: SyncStatus.FAILED,
        finishedAt,
        durationMs,
        errorSummary,
      },
    });

    throw new Error(errorSummary);
  }
}
