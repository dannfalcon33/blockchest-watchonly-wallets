import type { NetworkSymbol } from "@/types/portfolio-ui";

export interface MarketQuote {
  assetId: string;
  network: NetworkSymbol;
  symbol: string;
  name: string;
  priceUsd: string;
  change24hPct: string | null;
  high24hUsd: string | null;
  low24hUsd: string | null;
  quotedAt: Date;
  source: string;
  isStale: boolean;
  fromCache: boolean;
}

export interface UnpricedAssetQuote {
  assetId: string;
  network: NetworkSymbol;
  symbol: string;
  name: string;
  priceUsd: null;
  change24hPct: null;
  high24hUsd: null;
  low24hUsd: null;
  quotedAt: null;
  source: string;
  isStale: false;
  fromCache: false;
  reason: "unmapped_asset" | "provider_unavailable";
}

export type AssetQuoteResult = MarketQuote | UnpricedAssetQuote;

export interface MarketHistoryPoint {
  timestamp: string;
  priceUsd: string;
}

export interface MarketHistoryResult {
  assetId: string;
  symbol: string;
  days: number;
  source: string;
  fetchedAt: string;
  fromCache: boolean;
  isStale: boolean;
  points: MarketHistoryPoint[];
}

export interface MarketProviderQuote {
  externalId: string;
  priceUsd: string;
  change24hPct: string | null;
  high24hUsd: string | null;
  low24hUsd: string | null;
  quotedAt: Date;
  source: string;
}

export interface MarketDataProvider {
  readonly name: string;
  fetchQuotes(externalIds: readonly string[]): Promise<Map<string, MarketProviderQuote>>;
  fetchHistory(externalId: string, days: number): Promise<{
    points: MarketHistoryPoint[];
    fetchedAt: Date;
    source: string;
  }>;
}
