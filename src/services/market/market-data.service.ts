import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { sanitizeProviderError } from "@/services/blockchain/http";
import {
  CORE_MARKET_ASSETS,
  resolveCoreAssetByNetwork,
  resolveMappedMarketAsset,
  type MappedMarketAsset,
} from "@/services/market/asset-mapping";
import { CoinGeckoProvider } from "@/services/market/coingecko.provider";
import type {
  AssetQuoteResult,
  MarketDataProvider,
  MarketHistoryResult,
  MarketQuote,
  UnpricedAssetQuote,
} from "@/services/market/types";
import type { NetworkSymbol } from "@/types/portfolio-ui";

interface QuoteCacheEntry {
  quote: MarketQuote;
  expiresAtMs: number;
}

interface HistoryCacheEntry {
  result: MarketHistoryResult;
  expiresAtMs: number;
}

const DEFAULT_QUOTE_TTL_SECONDS = 60;
const MIN_REFRESH_COOLDOWN_MS = 15_000;
const HISTORY_TTL_MS = 5 * 60 * 1000; // 5 minutes
const PERSIST_MIN_INTERVAL_MS = 60_000;

export function getMarketQuoteCacheTtlMs(): number {
  const raw = Number(process.env.MARKET_DATA_CACHE_TTL_SECONDS);
  if (Number.isFinite(raw) && raw >= 30 && raw <= 300) {
    return Math.floor(raw) * 1000;
  }
  return DEFAULT_QUOTE_TTL_SECONDS * 1000;
}

export interface MarketDataServiceOptions {
  provider?: MarketDataProvider;
  persistToDb?: boolean;
  quoteTtlMs?: number;
}

export interface RequestedAssetDescriptor {
  assetId: string;
  network: NetworkSymbol;
  symbol: string;
  name: string;
}

export class MarketDataService {
  private readonly provider: MarketDataProvider;
  private readonly persistToDb: boolean;
  private readonly quoteTtlMs: number;
  private readonly quoteCache = new Map<string, QuoteCacheEntry>();
  private readonly historyCache = new Map<string, HistoryCacheEntry>();
  private readonly lastPersistedAt = new Map<string, number>();
  private lastExternalBatchAtMs = 0;

  constructor(options: MarketDataServiceOptions = {}) {
    this.provider = options.provider ?? new CoinGeckoProvider();
    this.persistToDb = options.persistToDb ?? true;
    this.quoteTtlMs = options.quoteTtlMs ?? getMarketQuoteCacheTtlMs();
  }

  async getCoreMarketOverview(options?: {
    forceRefresh?: boolean;
  }): Promise<{
    quotes: AssetQuoteResult[];
    provider: string;
    hasStaleData: boolean;
    error?: string;
    checkedAt: string;
  }> {
    return this.getQuotesForAssets(CORE_MARKET_ASSETS, options);
  }

  async getQuotesForAssets(
    requested: readonly RequestedAssetDescriptor[],
    options?: { forceRefresh?: boolean },
  ): Promise<{
    quotes: AssetQuoteResult[];
    provider: string;
    hasStaleData: boolean;
    error?: string;
    checkedAt: string;
  }> {
    const nowMs = Date.now();
    const canBypassCache =
      Boolean(options?.forceRefresh) &&
      nowMs - this.lastExternalBatchAtMs >= MIN_REFRESH_COOLDOWN_MS;

    const resolvedMap = new Map<string, AssetQuoteResult>();
    const missingMapped: MappedMarketAsset[] = [];

    for (const item of requested) {
      const mapped = resolveMappedMarketAsset(item.assetId);
      if (!mapped) {
        const unpriced: UnpricedAssetQuote = {
          assetId: item.assetId,
          network: item.network,
          symbol: item.symbol,
          name: item.name,
          priceUsd: null,
          change24hPct: null,
          high24hUsd: null,
          low24hUsd: null,
          quotedAt: null,
          source: this.provider.name,
          isStale: false,
          fromCache: false,
          reason: "unmapped_asset",
        };
        resolvedMap.set(item.assetId, unpriced);
        continue;
      }

      const cached = this.quoteCache.get(item.assetId);
      if (!canBypassCache && cached && cached.expiresAtMs > nowMs) {
        resolvedMap.set(item.assetId, {
          ...cached.quote,
          fromCache: true,
          isStale: false,
        });
        continue;
      }

      missingMapped.push(mapped);
    }

    let providerError: string | undefined;

    if (missingMapped.length > 0) {
      const externalIds = Array.from(new Set(missingMapped.map((m) => m.coingeckoId)));
      try {
        this.lastExternalBatchAtMs = nowMs;
        const freshMap = await this.provider.fetchQuotes(externalIds);

        for (const mapped of missingMapped) {
          const fresh = freshMap.get(mapped.coingeckoId);
          if (fresh) {
            const quote: MarketQuote = {
              assetId: mapped.assetId,
              network: mapped.network,
              symbol: mapped.symbol,
              name: mapped.name,
              priceUsd: fresh.priceUsd,
              change24hPct: fresh.change24hPct,
              high24hUsd: fresh.high24hUsd,
              low24hUsd: fresh.low24hUsd,
              quotedAt: fresh.quotedAt,
              source: fresh.source,
              isStale: false,
              fromCache: false,
            };

            this.quoteCache.set(mapped.assetId, {
              quote,
              expiresAtMs: nowMs + this.quoteTtlMs,
            });
            resolvedMap.set(mapped.assetId, quote);

            if (this.persistToDb) {
              await this.persistPriceSnapshot(quote, nowMs);
            }
          } else {
            const fallback = await this.loadStaleFallback(mapped);
            resolvedMap.set(mapped.assetId, fallback);
          }
        }
      } catch (err) {
        providerError = sanitizeProviderError(err, "Market data provider unreachable.");
        for (const mapped of missingMapped) {
          const fallback = await this.loadStaleFallback(mapped);
          resolvedMap.set(mapped.assetId, fallback);
        }
      }
    }

    const quotes = requested.map((item) => resolvedMap.get(item.assetId)!);
    const hasStaleData = quotes.some((q) => q.isStale);

    return {
      quotes,
      provider: this.provider.name,
      hasStaleData,
      ...(providerError ? { error: providerError } : {}),
      checkedAt: new Date(nowMs).toISOString(),
    };
  }

  async getHistoricalPrices(network: NetworkSymbol, days: number): Promise<MarketHistoryResult> {
    const mapped = resolveCoreAssetByNetwork(network);
    const cacheKey = `${mapped.assetId}:${days}`;
    const nowMs = Date.now();
    const cached = this.historyCache.get(cacheKey);

    if (cached && cached.expiresAtMs > nowMs) {
      return {
        ...cached.result,
        fromCache: true,
        isStale: false,
      };
    }

    try {
      const live = await this.provider.fetchHistory(mapped.coingeckoId, days);
      const result: MarketHistoryResult = {
        assetId: mapped.assetId,
        symbol: mapped.symbol,
        days,
        source: live.source,
        fetchedAt: live.fetchedAt.toISOString(),
        fromCache: false,
        isStale: false,
        points: live.points,
      };

      this.historyCache.set(cacheKey, {
        result,
        expiresAtMs: nowMs + HISTORY_TTL_MS,
      });
      return result;
    } catch (err) {
      if (cached) {
        return {
          ...cached.result,
          fromCache: true,
          isStale: true,
        };
      }
      throw new Error(sanitizeProviderError(err, "Historical market series unavailable."));
    }
  }

  private async loadStaleFallback(mapped: MappedMarketAsset): Promise<AssetQuoteResult> {
    // 1. Check expired in-memory cache first
    const expiredCached = this.quoteCache.get(mapped.assetId);
    if (expiredCached) {
      return {
        ...expiredCached.quote,
        isStale: true,
        fromCache: true,
      };
    }

    // 2. Fallback to latest persisted AssetPriceSnapshot in Neon PostgreSQL
    if (this.persistToDb) {
      try {
        const dbAsset = await prisma.asset.findFirst({
          where: {
            assetKey: mapped.assetId,
            network: { code: mapped.network },
          },
          select: {
            priceSnapshots: {
              orderBy: { fetchedAt: "desc" },
              take: 1,
              select: {
                priceUsd: true,
                change24hPct: true,
                high24hUsd: true,
                low24hUsd: true,
                source: true,
                fetchedAt: true,
              },
            },
          },
        });

        const latest = dbAsset?.priceSnapshots[0];
        if (latest) {
          return {
            assetId: mapped.assetId,
            network: mapped.network,
            symbol: mapped.symbol,
            name: mapped.name,
            priceUsd: latest.priceUsd.toString(),
            change24hPct: latest.change24hPct ? latest.change24hPct.toString() : null,
            high24hUsd: latest.high24hUsd ? latest.high24hUsd.toString() : null,
            low24hUsd: latest.low24hUsd ? latest.low24hUsd.toString() : null,
            quotedAt: latest.fetchedAt,
            source: latest.source,
            isStale: true,
            fromCache: false,
          };
        }
      } catch {
        // Ignore DB fallback error; return unavailable rather than invented zero.
      }
    }

    // 3. Never invent or zero a missing quote
    return {
      assetId: mapped.assetId,
      network: mapped.network,
      symbol: mapped.symbol,
      name: mapped.name,
      priceUsd: null,
      change24hPct: null,
      high24hUsd: null,
      low24hUsd: null,
      quotedAt: null,
      source: this.provider.name,
      isStale: false,
      fromCache: false,
      reason: "provider_unavailable",
    };
  }

  private async persistPriceSnapshot(quote: MarketQuote, nowMs: number): Promise<void> {
    const lastSaved = this.lastPersistedAt.get(quote.assetId) ?? 0;
    if (nowMs - lastSaved < PERSIST_MIN_INTERVAL_MS) {
      return;
    }

    try {
      const dbAsset = await prisma.asset.findFirst({
        where: {
          assetKey: quote.assetId,
          network: { code: quote.network },
        },
        select: { id: true },
      });

      if (!dbAsset) {
        return;
      }

      await prisma.assetPriceSnapshot.create({
        data: {
          assetId: dbAsset.id,
          priceUsd: new Prisma.Decimal(quote.priceUsd),
          change24hPct: quote.change24hPct ? new Prisma.Decimal(quote.change24hPct) : null,
          high24hUsd: quote.high24hUsd ? new Prisma.Decimal(quote.high24hUsd) : null,
          low24hUsd: quote.low24hUsd ? new Prisma.Decimal(quote.low24hUsd) : null,
          source: quote.source,
          fetchedAt: quote.quotedAt,
        },
      });

      this.lastPersistedAt.set(quote.assetId, nowMs);
    } catch {
      // Price snapshot persistence failure must not break quote delivery.
    }
  }
}

const globalForMarket = globalThis as unknown as {
  marketDataService?: MarketDataService;
};

export function getSharedMarketDataService(): MarketDataService {
  if (!globalForMarket.marketDataService) {
    globalForMarket.marketDataService = new MarketDataService();
  }
  return globalForMarket.marketDataService;
}
