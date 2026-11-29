import "server-only";
import { SyncStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  computeObservedDelta,
  consolidatePortfolioHoldings,
  type AllocationSliceDto,
  type ConsolidatedHoldingDto,
} from "@/services/portfolio/valuation";
import type { AnalyticsTimeframe, NetworkSymbol } from "@/types/portfolio-ui";

const STALE_SYNC_THRESHOLD_MS = 30 * 60 * 1000; // 30 minutes

export interface PortfolioHistoryPointDto {
  label: string;
  timestamp: string;
  totalValueUsd: number;
  isComplete: boolean;
}

export interface SyncRunSummaryDto {
  id: string;
  status: SyncStatus;
  trigger: string;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  walletsProcessed: number;
  networksSucceeded: number;
  networksFailed: number;
  errorSummary: string | null;
}

export interface PortfolioOverviewDto {
  hasSyncedData: boolean;
  isStale: boolean;
  activeWalletsCount: number;
  networksCovered: number;
  summary: {
    totalValueUsd: string;
    observedDeltaUsd: string | null;
    observedDeltaPct: string | null;
    pricedAssetsCount: number;
    unpricedAssetsCount: number;
    isComplete: boolean;
  } | null;
  holdings: ConsolidatedHoldingDto[];
  allocation: {
    byNetwork: AllocationSliceDto[];
    byAsset: AllocationSliceDto[];
    byWallet: AllocationSliceDto[];
  };
  historyByTimeframe: Record<AnalyticsTimeframe, PortfolioHistoryPointDto[]>;
  coverage: {
    firstSnapshotAt: string | null;
    lastSnapshotAt: string | null;
    totalSnapshots: number;
  };
  latestSyncRun: SyncRunSummaryDto | null;
  recentSyncRuns: SyncRunSummaryDto[];
}

function formatPointLabel(date: Date, timeframe: AnalyticsTimeframe): string {
  const iso = date.toISOString();
  if (timeframe === "24H") {
    return iso.slice(11, 16); // HH:MM UTC
  }
  return iso.slice(5, 10); // MM-DD
}

const TIMEFRAME_WINDOW_MS: Record<Exclude<AnalyticsTimeframe, "ALL">, number> = {
  "24H": 24 * 60 * 60 * 1000,
  "7D": 7 * 24 * 60 * 60 * 1000,
  "30D": 30 * 24 * 60 * 60 * 1000,
  "90D": 90 * 24 * 60 * 60 * 1000,
  "1Y": 365 * 24 * 60 * 60 * 1000,
};

/**
 * Reads consolidated portfolio analytics strictly from persisted Neon PostgreSQL snapshots.
 * Never triggers external blockchain or market API calls during page render.
 */
export async function getPortfolioOverview(userId: string): Promise<PortfolioOverviewDto> {
  const [activeWallets, recentRuns, allSnapshots] = await Promise.all([
    prisma.wallet.findMany({
      where: { userId, isActive: true, archivedAt: null },
      select: {
        id: true,
        network: { select: { code: true } },
      },
    }),
    prisma.syncRun.findMany({
      where: { userId },
      orderBy: { startedAt: "desc" },
      take: 6,
      select: {
        id: true,
        status: true,
        trigger: true,
        startedAt: true,
        finishedAt: true,
        durationMs: true,
        walletsProcessed: true,
        networksSucceeded: true,
        networksFailed: true,
        errorSummary: true,
      },
    }),
    prisma.portfolioSnapshot.findMany({
      where: { userId },
      orderBy: { capturedAt: "asc" },
      take: 500,
      select: {
        id: true,
        syncRunId: true,
        totalValueUsd: true,
        pricedAssetsCount: true,
        unpricedAssetsCount: true,
        isComplete: true,
        capturedAt: true,
      },
    }),
  ]);

  const networksCovered = new Set(activeWallets.map((w) => w.network.code)).size;

  const recentSyncRuns: SyncRunSummaryDto[] = recentRuns.map((run) => ({
    id: run.id,
    status: run.status,
    trigger: run.trigger,
    startedAt: run.startedAt.toISOString(),
    finishedAt: run.finishedAt ? run.finishedAt.toISOString() : null,
    durationMs: run.durationMs,
    walletsProcessed: run.walletsProcessed,
    networksSucceeded: run.networksSucceeded,
    networksFailed: run.networksFailed,
    errorSummary: run.errorSummary,
  }));

  const latestSyncRun = recentSyncRuns[0] ?? null;
  const latestSnapshot = allSnapshots.at(-1) ?? null;

  const emptyHistory: Record<AnalyticsTimeframe, PortfolioHistoryPointDto[]> = {
    "24H": [],
    "7D": [],
    "30D": [],
    "90D": [],
    "1Y": [],
    ALL: [],
  };

  if (!latestSnapshot) {
    return {
      hasSyncedData: false,
      isStale: false,
      activeWalletsCount: activeWallets.length,
      networksCovered,
      summary: null,
      holdings: [],
      allocation: { byNetwork: [], byAsset: [], byWallet: [] },
      historyByTimeframe: emptyHistory,
      coverage: {
        firstSnapshotAt: null,
        lastSnapshotAt: null,
        totalSnapshots: 0,
      },
      latestSyncRun,
      recentSyncRuns,
    };
  }

  const latestSyncId = latestSnapshot.syncRunId;
  const balanceRows = latestSyncId
    ? await prisma.walletBalanceSnapshot.findMany({
        where: {
          syncRunId: latestSyncId,
          wallet: { userId },
        },
        select: {
          walletId: true,
          quantity: true,
          priceUsd: true,
          priceTimestamp: true,
          source: true,
          wallet: {
            select: {
              label: true,
              network: { select: { code: true } },
            },
          },
          asset: {
            select: {
              assetKey: true,
              symbol: true,
              name: true,
              contractAddress: true,
              isNative: true,
            },
          },
        },
      })
    : [];

  const consolidated = consolidatePortfolioHoldings(
    balanceRows.map((row) => ({
      walletId: row.walletId,
      walletLabel: row.wallet.label,
      network: row.wallet.network.code as NetworkSymbol,
      assetKey: row.asset.assetKey,
      symbol: row.asset.symbol,
      name: row.asset.name,
      contractAddress: row.asset.contractAddress,
      isNative: row.asset.isNative,
      quantity: row.quantity.toFixed(),
      priceUsd: row.priceUsd ? row.priceUsd.toFixed() : null,
      priceTimestamp: row.priceTimestamp ? row.priceTimestamp.toISOString() : null,
      source: row.source,
    })),
  );

  // Build timeframe series strictly from real persisted PortfolioSnapshot rows (no interpolation!)
  const nowMs = Date.now();
  const historyByTimeframe: Record<AnalyticsTimeframe, PortfolioHistoryPointDto[]> = {
    "24H": [],
    "7D": [],
    "30D": [],
    "90D": [],
    "1Y": [],
    ALL: allSnapshots.map((s) => ({
      label: formatPointLabel(s.capturedAt, "ALL"),
      timestamp: s.capturedAt.toISOString(),
      totalValueUsd: Number(s.totalValueUsd.toFixed(2)),
      isComplete: s.isComplete,
    })),
  };

  for (const tf of ["24H", "7D", "30D", "90D", "1Y"] as const) {
    const cutoff = nowMs - TIMEFRAME_WINDOW_MS[tf];
    historyByTimeframe[tf] = allSnapshots
      .filter((s) => s.capturedAt.getTime() >= cutoff)
      .map((s) => ({
        label: formatPointLabel(s.capturedAt, tf),
        timestamp: s.capturedAt.toISOString(),
        totalValueUsd: Number(s.totalValueUsd.toFixed(2)),
        isComplete: s.isComplete,
      }));
  }

  // Observed delta against earliest snapshot in the 24H window (if at least 2 distinct points exist)
  const dayPoints = historyByTimeframe["24H"];
  const referencePoint = dayPoints.length >= 2 ? dayPoints[0] : null;
  const { deltaUsd, deltaPct } = computeObservedDelta(
    latestSnapshot.totalValueUsd.toFixed(2),
    referencePoint ? referencePoint.totalValueUsd.toFixed(2) : null,
  );

  const isStale =
    nowMs - latestSnapshot.capturedAt.getTime() > STALE_SYNC_THRESHOLD_MS ||
    latestSyncRun?.status === SyncStatus.FAILED ||
    latestSyncRun?.status === SyncStatus.PARTIAL;

  return {
    hasSyncedData: true,
    isStale,
    activeWalletsCount: activeWallets.length,
    networksCovered,
    summary: {
      totalValueUsd: latestSnapshot.totalValueUsd.toFixed(2),
      observedDeltaUsd: deltaUsd,
      observedDeltaPct: deltaPct,
      pricedAssetsCount: latestSnapshot.pricedAssetsCount,
      unpricedAssetsCount: latestSnapshot.unpricedAssetsCount,
      isComplete: latestSnapshot.isComplete,
    },
    holdings: consolidated.holdings,
    allocation: {
      byNetwork: consolidated.byNetwork,
      byAsset: consolidated.byAsset,
      byWallet: consolidated.byWallet,
    },
    historyByTimeframe,
    coverage: {
      firstSnapshotAt: allSnapshots[0]!.capturedAt.toISOString(),
      lastSnapshotAt: latestSnapshot.capturedAt.toISOString(),
      totalSnapshots: allSnapshots.length,
    },
    latestSyncRun,
    recentSyncRuns,
  };
}
