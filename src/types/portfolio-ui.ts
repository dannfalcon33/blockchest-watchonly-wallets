export type NetworkSymbol = "BTC" | "ETH" | "SOL" | "BNB";
export type WalletCategoryId = "COLD_STORAGE" | "TRADING" | "SAVINGS" | "VAULT" | "OTHER";
export type AnalyticsTimeframe = "24H" | "7D" | "30D" | "90D" | "1Y" | "ALL";
export type UiViewState = "ready" | "loading" | "empty" | "error" | "stale";

export interface MockMarketTicker {
  network: NetworkSymbol;
  symbol: string;
  name: string;
  priceUsd: string;
  change24hPct: string;
  high24hUsd: string;
  low24hUsd: string;
  updatedAt: string;
  source: string;
}

export interface MockWalletRecord {
  id: string;
  label: string;
  network: NetworkSymbol;
  address: string;
  category: WalletCategoryId;
  assetsCount: number;
  valueUsd: string;
  lastSyncedAt: string;
  status: "synced" | "stale";
}

export interface MockHoldingRecord {
  assetId: string;
  symbol: string;
  name: string;
  network: NetworkSymbol;
  contractAddress: string | null;
  quantity: string;
  priceUsd: string | null;
  valueUsd: string | null;
  allocationPct: string | null;
  change24hPct: string | null;
  isNative: boolean;
}

export interface MockHistoryPoint {
  label: string;
  timestamp: string;
  totalValueUsd: number;
  btcUsd: number;
  ethUsd: number;
  solUsd: number;
  bnbUsd: number;
}

export interface MockAllocationSlice {
  id: string;
  label: string;
  valueUsd: number;
  percentage: number;
  colorVar: string;
}
