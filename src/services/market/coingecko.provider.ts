import { z } from "zod";
import { fetchJsonWithRetry } from "@/services/blockchain/http";
import type {
  MarketDataProvider,
  MarketHistoryPoint,
  MarketProviderQuote,
} from "@/services/market/types";

const coingeckoMarketItemSchema = z.object({
  id: z.string(),
  current_price: z.number().finite().nonnegative().nullable(),
  price_change_percentage_24h: z.number().finite().nullable().optional(),
  high_24h: z.number().finite().nonnegative().nullable().optional(),
  low_24h: z.number().finite().nonnegative().nullable().optional(),
  last_updated: z.string().nullable().optional(),
});

const coingeckoMarketsResponseSchema = z.array(coingeckoMarketItemSchema);

const coingeckoHistorySchema = z.object({
  prices: z.array(z.tuple([z.number().finite(), z.number().finite()])),
});

export interface CoinGeckoProviderConfig {
  baseUrl?: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_COINGECKO_BASE_URL = "https://api.coingecko.com/api/v3";

function numberToDecimalString(value: number | null | undefined, maxDecimals = 8): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  // Avoid scientific notation for micro-cap tokens (e.g. BONK 1.8e-5)
  const fixed = value.toFixed(maxDecimals);
  return fixed.replace(/\.?0+$/, "") || "0";
}

export class CoinGeckoProvider implements MarketDataProvider {
  readonly name = "coingecko";
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly fetchImpl?: typeof fetch;

  constructor(config: CoinGeckoProviderConfig = {}) {
    this.baseUrl = (
      config.baseUrl ||
      process.env.COINGECKO_API_BASE_URL ||
      DEFAULT_COINGECKO_BASE_URL
    ).replace(/\/+$/, "");
    this.apiKey = config.apiKey ?? process.env.MARKET_DATA_API_KEY?.trim() ?? undefined;
    this.fetchImpl = config.fetchImpl;
  }

  private buildHeaders(): Record<string, string> {
    if (!this.apiKey) {
      return {};
    }
    const headerName = this.baseUrl.includes("pro-api.coingecko.com")
      ? "x-cg-pro-api-key"
      : "x-cg-demo-api-key";
    return { [headerName]: this.apiKey };
  }

  async fetchQuotes(externalIds: readonly string[]): Promise<Map<string, MarketProviderQuote>> {
    const uniqueIds = Array.from(new Set(externalIds.filter(Boolean)));
    const result = new Map<string, MarketProviderQuote>();
    if (uniqueIds.length === 0) {
      return result;
    }

    const params = new URLSearchParams({
      vs_currency: "usd",
      ids: uniqueIds.join(","),
      price_change_percentage: "24h",
      precision: "full",
    });

    const url = `${this.baseUrl}/coins/markets?${params.toString()}`;
    const raw = await fetchJsonWithRetry<unknown>(url, {
      headers: this.buildHeaders(),
      timeoutMs: 10_000,
      retries: 1,
      fetchImpl: this.fetchImpl,
    });

    const parsed = coingeckoMarketsResponseSchema.parse(raw);

    for (const item of parsed) {
      if (item.current_price === null) {
        continue;
      }

      const priceStr = numberToDecimalString(item.current_price, 10);
      if (!priceStr) {
        continue;
      }

      const quotedAt = item.last_updated ? new Date(item.last_updated) : new Date();
      result.set(item.id, {
        externalId: item.id,
        priceUsd: priceStr,
        change24hPct: numberToDecimalString(item.price_change_percentage_24h, 6),
        high24hUsd: numberToDecimalString(item.high_24h, 10),
        low24hUsd: numberToDecimalString(item.low_24h, 10),
        quotedAt: Number.isNaN(quotedAt.getTime()) ? new Date() : quotedAt,
        source: this.name,
      });
    }

    return result;
  }

  async fetchHistory(
    externalId: string,
    days: number,
  ): Promise<{ points: MarketHistoryPoint[]; fetchedAt: Date; source: string }> {
    const params = new URLSearchParams({
      vs_currency: "usd",
      days: String(days),
    });

    const url = `${this.baseUrl}/coins/${encodeURIComponent(externalId)}/market_chart?${params.toString()}`;
    const raw = await fetchJsonWithRetry<unknown>(url, {
      headers: this.buildHeaders(),
      timeoutMs: 12_000,
      retries: 1,
      fetchImpl: this.fetchImpl,
    });

    const parsed = coingeckoHistorySchema.parse(raw);
    const points: MarketHistoryPoint[] = parsed.prices
      .map(([tsMs, price]) => {
        const priceUsd = numberToDecimalString(price, 10);
        if (!priceUsd) return null;
        return {
          timestamp: new Date(tsMs).toISOString(),
          priceUsd,
        };
      })
      .filter((p): p is MarketHistoryPoint => p !== null);

    return {
      points,
      fetchedAt: new Date(),
      source: this.name,
    };
  }
}
