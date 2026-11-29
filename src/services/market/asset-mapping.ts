import type { NetworkSymbol } from "@/types/portfolio-ui";

export interface MappedMarketAsset {
  assetId: string;
  network: NetworkSymbol;
  symbol: string;
  name: string;
  coingeckoId: string;
}

export const CORE_MARKET_ASSETS: readonly MappedMarketAsset[] = [
  {
    assetId: "native:BTC",
    network: "BTC",
    symbol: "BTC",
    name: "Bitcoin",
    coingeckoId: "bitcoin",
  },
  {
    assetId: "native:ETH",
    network: "ETH",
    symbol: "ETH",
    name: "Ethereum",
    coingeckoId: "ethereum",
  },
  {
    assetId: "native:SOL",
    network: "SOL",
    symbol: "SOL",
    name: "Solana",
    coingeckoId: "solana",
  },
  {
    assetId: "native:BNB",
    network: "BNB",
    symbol: "BNB",
    name: "BNB",
    coingeckoId: "binancecoin",
  },
] as const;

export const KNOWN_TOKEN_MARKET_ASSETS: readonly MappedMarketAsset[] = [
  {
    assetId: "erc20:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
    network: "ETH",
    symbol: "USDC",
    name: "USD Coin",
    coingeckoId: "usd-coin",
  },
  {
    assetId: "erc20:0xdac17f958d2ee523a2206206994597c13d831ec7",
    network: "ETH",
    symbol: "USDT",
    name: "Tether",
    coingeckoId: "tether",
  },
  {
    assetId: "spl:EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    network: "SOL",
    symbol: "USDC",
    name: "USD Coin",
    coingeckoId: "usd-coin",
  },
  {
    assetId: "spl:Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
    network: "SOL",
    symbol: "USDT",
    name: "Tether",
    coingeckoId: "tether",
  },
  {
    assetId: "spl:So11111111111111111111111111111111111111112",
    network: "SOL",
    symbol: "wSOL",
    name: "Wrapped SOL",
    coingeckoId: "solana",
  },
  {
    assetId: "spl:JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    network: "SOL",
    symbol: "JUP",
    name: "Jupiter",
    coingeckoId: "jupiter-exchange-solana",
  },
  {
    assetId: "spl:DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    network: "SOL",
    symbol: "BONK",
    name: "Bonk",
    coingeckoId: "bonk",
  },
] as const;

const ALL_MAPPED = [...CORE_MARKET_ASSETS, ...KNOWN_TOKEN_MARKET_ASSETS];
const BY_ASSET_ID = new Map<string, MappedMarketAsset>(
  ALL_MAPPED.map((asset) => [asset.assetId, asset]),
);
const BY_CORE_NETWORK = new Map<NetworkSymbol, MappedMarketAsset>(
  CORE_MARKET_ASSETS.map((asset) => [asset.network, asset]),
);

export function resolveMappedMarketAsset(assetId: string): MappedMarketAsset | null {
  return BY_ASSET_ID.get(assetId) ?? null;
}

export function resolveCoreAssetByNetwork(network: NetworkSymbol): MappedMarketAsset {
  return BY_CORE_NETWORK.get(network)!;
}
