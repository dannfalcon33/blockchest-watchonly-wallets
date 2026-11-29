import { describe, expect, it } from "vitest";
import {
  calculateAssetValueUsd,
  computeObservedDelta,
  consolidatePortfolioHoldings,
} from "@/services/portfolio/valuation";

describe("Exact Decimal portfolio valuation & consolidation", () => {
  it("multiplies quantity and price using Prisma.Decimal without float error", () => {
    expect(calculateAssetValueUsd("0.1", "0.2")).toBe("0.02");
    expect(calculateAssetValueUsd("1.23456789", "94250.5")).toBe("116358.64091645");
    expect(calculateAssetValueUsd("250", null)).toBeNull();
  });

  it("consolidates holdings across wallets, preserves unpriced assets as null, and builds allocations", () => {
    const result = consolidatePortfolioHoldings([
      {
        walletId: "w1",
        walletLabel: "BTC Cold",
        network: "BTC",
        assetKey: "native:BTC",
        symbol: "BTC",
        name: "Bitcoin",
        contractAddress: null,
        isNative: true,
        quantity: "0.5",
        priceUsd: "60000",
        priceTimestamp: "2026-11-28T18:00:00.000Z",
        source: "mempool.space",
      },
      {
        walletId: "w2",
        walletLabel: "BTC Vault 2",
        network: "BTC",
        assetKey: "native:BTC",
        symbol: "BTC",
        name: "Bitcoin",
        contractAddress: null,
        isNative: true,
        quantity: "0.25",
        priceUsd: "60000",
        priceTimestamp: "2026-11-28T18:00:00.000Z",
        source: "mempool.space",
      },
      {
        walletId: "w3",
        walletLabel: "ETH Main",
        network: "ETH",
        assetKey: "native:ETH",
        symbol: "ETH",
        name: "Ethereum",
        contractAddress: null,
        isNative: true,
        quantity: "10",
        priceUsd: "1500",
        priceTimestamp: "2026-11-28T18:00:00.000Z",
        source: "ethereum-json-rpc",
      },
      {
        walletId: "w3",
        walletLabel: "ETH Main",
        network: "ETH",
        assetKey: "erc20:0xunlisted",
        symbol: "UNLISTED",
        name: "Unlisted Token",
        contractAddress: "0xunlisted",
        isNative: false,
        quantity: "500",
        priceUsd: null,
        priceTimestamp: null,
        source: "alchemy-ethereum",
      },
    ]);

    // 0.75 BTC * 60000 = 45000, 10 ETH * 1500 = 15000 -> total 60000.00
    expect(result.totalValueUsd).toBe("60000.00");
    expect(result.pricedAssetsCount).toBe(2);
    expect(result.unpricedAssetsCount).toBe(1);

    const btcHolding = result.holdings.find((h) => h.symbol === "BTC");
    expect(btcHolding?.quantity).toBe("0.75");
    expect(btcHolding?.valueUsd).toBe("45000.00");
    expect(btcHolding?.allocationPct).toBe("75.00");

    const unlisted = result.holdings.find((h) => h.symbol === "UNLISTED");
    expect(unlisted?.priceUsd).toBeNull();
    expect(unlisted?.valueUsd).toBeNull();
    expect(unlisted?.allocationPct).toBeNull();

    expect(result.byNetwork.map((s) => ({ id: s.id, pct: s.percentage }))).toEqual([
      { id: "BTC", pct: 75 },
      { id: "ETH", pct: 25 },
    ]);
    expect(result.byWallet).toHaveLength(3);
  });

  it("computes observed delta accurately and returns null when no reference exists", () => {
    expect(computeObservedDelta("60000.00", null)).toEqual({ deltaUsd: null, deltaPct: null });
    expect(computeObservedDelta("63000.00", "60000.00")).toEqual({
      deltaUsd: "3000.00",
      deltaPct: "5.00",
    });
    expect(computeObservedDelta("57000.00", "60000.00")).toEqual({
      deltaUsd: "-3000.00",
      deltaPct: "-5.00",
    });
  });
});
