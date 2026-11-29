import type { NetworkSymbol } from "@/types/portfolio-ui";

/**
 * Normalized asset balance interface defined in BLOCKCHEST_ENGINEERING_PLAN.md Section 7.
 * Financial quantities and prices are strictly decimal strings (never floats).
 */
export interface WalletAssetBalance {
  walletId: string;
  walletAddress: string;
  network: NetworkSymbol;
  assetId: string;
  symbol: string;
  name: string;
  contractAddress?: string | null;
  decimals: number;
  balance: string;
  balanceUsd: string | null;
  priceUsd: string | null;
  fetchedAt: Date;
}

export interface WalletBalanceMetadata {
  unconfirmedBalance?: string;
  utxoCount?: number;
  tokenDiscoveryMode: "native-only" | "rpc-spl" | "alchemy-erc20";
}

export interface WalletBalanceFetchSuccess {
  status: "ok";
  walletId: string;
  walletAddress: string;
  network: NetworkSymbol;
  provider: string;
  fetchedAt: Date;
  fromCache: boolean;
  assets: WalletAssetBalance[];
  metadata: WalletBalanceMetadata;
}

export interface WalletBalanceFetchError {
  status: "error";
  walletId: string;
  walletAddress: string;
  network: NetworkSymbol;
  provider: string;
  fetchedAt: Date;
  fromCache: false;
  assets: [];
  error: string;
}

export type WalletBalanceFetchResult = WalletBalanceFetchSuccess | WalletBalanceFetchError;

export interface BlockchainAdapterInput {
  walletId: string;
  address: string;
}

export interface BlockchainAdapter {
  readonly network: NetworkSymbol;
  readonly providerName: string;
  fetchWalletBalances(input: BlockchainAdapterInput): Promise<{
    assets: WalletAssetBalance[];
    provider: string;
    fetchedAt: Date;
    metadata: WalletBalanceMetadata;
  }>;
}
