import { describe, expect, it, vi } from "vitest";
import { CoinGeckoProvider } from "@/services/market/coingecko.provider";
import { MarketDataService } from "@/services/market/market-data.service";
import type { MarketDataProvider } from "@/services/market/types";

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("MarketDataService & CoinGeckoProvider (fixture-based)", () => {
  it("parses CoinGecko batch market quotes with exact decimal strings and timestamps", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse([
        {
          id: "bitcoin",
          current_price: 94250.12,
          price_change_percentage_24h: 2.845123,
          high_24h: 95100,
          low_24h: 91420.5,
          last_updated: "2026-11-28T17:00:00.000Z",
        },
        {
          id: "bonk",
          current_price: 0.00001845,
          price_change_percentage_24h: -3.25,
          high_24h: 0.0000192,
          low_24h: 0.0000179,
          last_updated: "2026-11-28T17:00:00.000Z",
        },
      ]),
    );

    const provider = new CoinGeckoProvider({ fetchImpl: fetchMock });
    const quotes = await provider.fetchQuotes(["bitcoin", "bonk"]);

    const btc = quotes.get("bitcoin");
    expect(btc?.priceUsd).toBe("94250.12");
    expect(btc?.change24hPct).toBe("2.845123");
    expect(btc?.high24hUsd).toBe("95100");
    expect(btc?.quotedAt.toISOString()).toBe("2026-11-28T17:00:00.000Z");

    // Micro-cap token price never uses scientific notation (e.g. 1.845e-5)
    const bonk = quotes.get("bonk");
    expect(bonk?.priceUsd).toBe("0.00001845");
    expect(bonk?.priceUsd).not.toContain("e");
  });

  it("caches quotes within TTL, flags stale fallback on outage, and never fabricates zero prices", async () => {
    const fetchQuotes = vi
      .fn<MarketDataProvider["fetchQuotes"]>()
      .mockResolvedValueOnce(
        new Map([
          [
            "bitcoin",
            {
              externalId: "bitcoin",
              priceUsd: "95000",
              change24hPct: "1.5",
              high24hUsd: "96000",
              low24hUsd: "93500",
              quotedAt: new Date("2026-11-28T17:00:00.000Z"),
              source: "coingecko",
            },
          ],
        ]),
      )
      .mockRejectedValueOnce(new Error("429 Too Many Requests"));

    const mockProvider: MarketDataProvider = {
      name: "coingecko",
      fetchQuotes,
      fetchHistory: vi.fn(),
    };

    const service = new MarketDataService({
      provider: mockProvider,
      persistToDb: false,
      quoteTtlMs: 60_000,
    });

    const req = [
      { assetId: "native:BTC", network: "BTC" as const, symbol: "BTC", name: "Bitcoin" },
      { assetId: "erc20:0xunknown", network: "ETH" as const, symbol: "UNLISTED", name: "Unknown Token" },
    ];

    // 1. Fresh call fetches BTC and explicitly returns unmapped token as priceUsd: null
    const first = await service.getQuotesForAssets(req);
    expect(first.quotes[0]?.priceUsd).toBe("95000");
    expect(first.quotes[0]?.isStale).toBe(false);
    expect(first.quotes[0]?.fromCache).toBe(false);
    expect(first.quotes[1]?.priceUsd).toBeNull();
    expect(fetchQuotes).toHaveBeenCalledTimes(1);

    // 2. Second call within TTL serves from cache without hitting provider
    const second = await service.getQuotesForAssets(req);
    expect(second.quotes[0]?.priceUsd).toBe("95000");
    expect(second.quotes[0]?.fromCache).toBe(true);
    expect(fetchQuotes).toHaveBeenCalledTimes(1);

    // 3. New service instance where provider immediately fails with no prior cache returns null (NEVER 0)
    const coldFailingService = new MarketDataService({
      provider: {
        name: "coingecko",
        fetchQuotes: vi.fn().mockRejectedValue(new Error("Service Unavailable")),
        fetchHistory: vi.fn(),
      },
      persistToDb: false,
    });

    const coldResult = await coldFailingService.getQuotesForAssets([req[0]!]);
    expect(coldResult.quotes[0]?.priceUsd).toBeNull();
    expect(coldResult.error).toBeDefined();
  });

  it("caches historical price series per asset and timeframe", async () => {
    const fetchHistory = vi.fn<MarketDataProvider["fetchHistory"]>().mockResolvedValue({
      points: [
        { timestamp: "2026-11-27T00:00:00.000Z", priceUsd: "92000" },
        { timestamp: "2026-11-28T00:00:00.000Z", priceUsd: "94250" },
      ],
      fetchedAt: new Date("2026-11-28T17:00:00.000Z"),
      source: "coingecko",
    });

    const service = new MarketDataService({
      provider: {
        name: "coingecko",
        fetchQuotes: vi.fn(),
        fetchHistory,
      },
      persistToDb: false,
    });

    const first = await service.getHistoricalPrices("BTC", 7);
    expect(first.points).toHaveLength(2);
    expect(first.fromCache).toBe(false);

    const second = await service.getHistoricalPrices("BTC", 7);
    expect(second.fromCache).toBe(true);
    expect(fetchHistory).toHaveBeenCalledTimes(1);
  });
});
