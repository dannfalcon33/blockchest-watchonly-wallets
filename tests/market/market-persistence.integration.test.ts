import dotenv from "dotenv";
import { afterAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { MarketDataService } from "@/services/market/market-data.service";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ path: ".env", quiet: true });

const describeWithDb = process.env.DATABASE_URL ? describe : describe.skip;

describeWithDb("MarketDataService Neon AssetPriceSnapshot persistence & stale fallback", () => {
  const testSource = "coingecko-itest-phase05";

  afterAll(async () => {
    await prisma.assetPriceSnapshot.deleteMany({
      where: { source: testSource },
    });
  });

  it("persists fresh price snapshot in Neon and serves it as stale fallback when provider fails", async () => {
    const quotedAt = new Date("2026-11-28T17:05:00.000Z");

    const writerService = new MarketDataService({
      persistToDb: true,
      provider: {
        name: testSource,
        fetchQuotes: vi.fn().mockResolvedValue(
          new Map([
            [
              "bitcoin",
              {
                externalId: "bitcoin",
                priceUsd: "94500.25",
                change24hPct: "2.15",
                high24hUsd: "95200",
                low24hUsd: "92100",
                quotedAt,
                source: testSource,
              },
            ],
          ]),
        ),
        fetchHistory: vi.fn(),
      },
    });

    const freshRes = await writerService.getQuotesForAssets([
      { assetId: "native:BTC", network: "BTC", symbol: "BTC", name: "Bitcoin" },
    ]);
    expect(freshRes.quotes[0]?.priceUsd).toBe("94500.25");
    expect(freshRes.quotes[0]?.isStale).toBe(false);

    // Cold service instance whose external provider fails must fall back to Neon snapshot flagged isStale=true
    const fallbackService = new MarketDataService({
      persistToDb: true,
      provider: {
        name: testSource,
        fetchQuotes: vi.fn().mockRejectedValue(new Error("Upstream 503")),
        fetchHistory: vi.fn(),
      },
    });

    const fallbackRes = await fallbackService.getQuotesForAssets([
      { assetId: "native:BTC", network: "BTC", symbol: "BTC", name: "Bitcoin" },
    ]);

    expect(fallbackRes.hasStaleData).toBe(true);
    expect(fallbackRes.quotes[0]?.priceUsd).not.toBeNull();
    expect(fallbackRes.quotes[0]?.isStale).toBe(true);
  });
});
