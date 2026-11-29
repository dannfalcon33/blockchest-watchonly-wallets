import { Prisma } from "@/generated/prisma/client";
import type { NetworkSymbol } from "@/types/portfolio-ui";

export interface RawHoldingValuationInput {
  walletId: string;
  walletLabel: string;
  network: NetworkSymbol;
  assetKey: string;
  symbol: string;
  name: string;
  contractAddress: string | null;
  isNative: boolean;
  quantity: string;
  priceUsd: string | null;
  priceTimestamp: string | null;
  source: string;
}

export interface ConsolidatedHoldingDto {
  assetId: string;
  symbol: string;
  name: string;
  network: NetworkSymbol;
  contractAddress: string | null;
  isNative: boolean;
  quantity: string;
  priceUsd: string | null;
  valueUsd: string | null;
  allocationPct: string | null;
  priceTimestamp: string | null;
  source: string;
}

export interface AllocationSliceDto {
  id: string;
  label: string;
  valueUsd: number;
  valueUsdStr: string;
  percentage: number;
  colorVar: string;
}

const CHART_COLOR_VARS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;

export function calculateAssetValueUsd(
  quantity: string,
  priceUsd: string | null,
): string | null {
  if (priceUsd === null) {
    return null;
  }
  const qtyDec = new Prisma.Decimal(quantity);
  const priceDec = new Prisma.Decimal(priceUsd);
  return qtyDec.mul(priceDec).toDecimalPlaces(8, Prisma.Decimal.ROUND_HALF_UP).toFixed();
}

export function consolidatePortfolioHoldings(
  inputs: readonly RawHoldingValuationInput[],
): {
  totalValueUsd: string;
  pricedAssetsCount: number;
  unpricedAssetsCount: number;
  holdings: ConsolidatedHoldingDto[];
  byNetwork: AllocationSliceDto[];
  byAsset: AllocationSliceDto[];
  byWallet: AllocationSliceDto[];
} {
  let totalDec = new Prisma.Decimal(0);

  const assetGroups = new Map<
    string,
    {
      assetId: string;
      symbol: string;
      name: string;
      network: NetworkSymbol;
      contractAddress: string | null;
      isNative: boolean;
      quantity: Prisma.Decimal;
      priceUsd: Prisma.Decimal | null;
      valueUsd: Prisma.Decimal | null;
      priceTimestamp: string | null;
      source: string;
    }
  >();

  const networkTotals = new Map<NetworkSymbol, Prisma.Decimal>();
  const walletTotals = new Map<string, { label: string; total: Prisma.Decimal }>();

  for (const item of inputs) {
    const qty = new Prisma.Decimal(item.quantity);
    const price = item.priceUsd !== null ? new Prisma.Decimal(item.priceUsd) : null;
    const value = price !== null ? qty.mul(price) : null;

    if (value !== null) {
      totalDec = totalDec.plus(value);
      networkTotals.set(
        item.network,
        (networkTotals.get(item.network) ?? new Prisma.Decimal(0)).plus(value),
      );

      const walletAcc = walletTotals.get(item.walletId);
      if (walletAcc) {
        walletAcc.total = walletAcc.total.plus(value);
      } else {
        walletTotals.set(item.walletId, { label: item.walletLabel, total: value });
      }
    }

    const groupKey = `${item.network}:${item.assetKey}`;
    const existing = assetGroups.get(groupKey);
    if (existing) {
      existing.quantity = existing.quantity.plus(qty);
      if (value !== null) {
        existing.valueUsd = (existing.valueUsd ?? new Prisma.Decimal(0)).plus(value);
      }
      if (!existing.priceUsd && price) {
        existing.priceUsd = price;
        existing.priceTimestamp = item.priceTimestamp;
      }
    } else {
      assetGroups.set(groupKey, {
        assetId: item.assetKey,
        symbol: item.symbol,
        name: item.name,
        network: item.network,
        contractAddress: item.contractAddress,
        isNative: item.isNative,
        quantity: qty,
        priceUsd: price,
        valueUsd: value,
        priceTimestamp: item.priceTimestamp,
        source: item.source,
      });
    }
  }

  let pricedAssetsCount = 0;
  let unpricedAssetsCount = 0;

  const holdings: ConsolidatedHoldingDto[] = Array.from(assetGroups.values())
    .sort((a, b) => {
      if (a.valueUsd === null && b.valueUsd === null) return a.symbol.localeCompare(b.symbol);
      if (a.valueUsd === null) return 1;
      if (b.valueUsd === null) return -1;
      return b.valueUsd.comparedTo(a.valueUsd);
    })
    .map((group) => {
      const hasPrice = group.priceUsd !== null && group.valueUsd !== null;
      if (hasPrice) {
        pricedAssetsCount += 1;
      } else {
        unpricedAssetsCount += 1;
      }

      const allocationPct =
        hasPrice && totalDec.gt(0)
          ? group.valueUsd!.div(totalDec).mul(100).toDecimalPlaces(2).toFixed(2)
          : null;

      return {
        assetId: group.assetId,
        symbol: group.symbol,
        name: group.name,
        network: group.network,
        contractAddress: group.contractAddress,
        isNative: group.isNative,
        quantity: group.quantity.toFixed(),
        priceUsd: group.priceUsd ? group.priceUsd.toFixed() : null,
        valueUsd: group.valueUsd ? group.valueUsd.toDecimalPlaces(2).toFixed(2) : null,
        allocationPct,
        priceTimestamp: group.priceTimestamp,
        source: group.source,
      };
    });

  function buildSlices(
    entries: Array<{ id: string; label: string; total: Prisma.Decimal }>,
  ): AllocationSliceDto[] {
    return entries
      .filter((e) => e.total.gt(0))
      .sort((a, b) => b.total.comparedTo(a.total))
      .map((entry, idx) => {
        const rounded = entry.total.toDecimalPlaces(2);
        const pct = totalDec.gt(0) ? Number(entry.total.div(totalDec).mul(100).toFixed(2)) : 0;
        return {
          id: entry.id,
          label: entry.label,
          valueUsd: Number(rounded.toFixed(2)),
          valueUsdStr: rounded.toFixed(2),
          percentage: pct,
          colorVar: CHART_COLOR_VARS[idx % CHART_COLOR_VARS.length]!,
        };
      });
  }

  const NETWORK_LABELS: Record<NetworkSymbol, string> = {
    BTC: "Bitcoin",
    ETH: "Ethereum",
    SOL: "Solana",
    BNB: "BNB Chain",
  };

  const byNetwork = buildSlices(
    Array.from(networkTotals.entries()).map(([code, total]) => ({
      id: code,
      label: NETWORK_LABELS[code],
      total,
    })),
  );

  const byAsset = buildSlices(
    Array.from(assetGroups.values())
      .filter((g) => g.valueUsd !== null)
      .map((g) => ({
        id: `${g.network}:${g.assetId}`,
        label: `${g.symbol} (${g.network})`,
        total: g.valueUsd!,
      })),
  );

  const byWallet = buildSlices(
    Array.from(walletTotals.entries()).map(([walletId, { label, total }]) => ({
      id: walletId,
      label,
      total,
    })),
  );

  return {
    totalValueUsd: totalDec.toDecimalPlaces(2).toFixed(2),
    pricedAssetsCount,
    unpricedAssetsCount,
    holdings,
    byNetwork,
    byAsset,
    byWallet,
  };
}

export function computeObservedDelta(
  currentTotalUsd: string,
  referenceTotalUsd: string | null,
): { deltaUsd: string | null; deltaPct: string | null } {
  if (referenceTotalUsd === null) {
    return { deltaUsd: null, deltaPct: null };
  }
  const current = new Prisma.Decimal(currentTotalUsd);
  const reference = new Prisma.Decimal(referenceTotalUsd);
  const delta = current.minus(reference);
  const deltaUsd = delta.toDecimalPlaces(2).toFixed(2);
  const deltaPct = reference.gt(0)
    ? delta.div(reference).mul(100).toDecimalPlaces(2).toFixed(2)
    : null;
  return { deltaUsd, deltaPct };
}
