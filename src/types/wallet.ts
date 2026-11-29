import type { NetworkSymbol, WalletCategoryId } from "@/types/portfolio-ui";

export interface WalletRecord {
  id: string;
  label: string;
  network: NetworkSymbol;
  networkName: string;
  address: string;
  normalizedAddress: string;
  category: WalletCategoryId;
  notes: string | null;
  isActive: boolean;
  archivedAt: string | null;
  snapshotsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface LiveWalletAssetDto {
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
  fetchedAt: string;
}

export interface LiveWalletBalanceDto {
  status: "ok" | "error";
  walletId: string;
  walletAddress: string;
  network: NetworkSymbol;
  provider: string;
  fetchedAt: string;
  fromCache: boolean;
  assets: LiveWalletAssetDto[];
  error?: string;
  metadata?: {
    unconfirmedBalance?: string;
    utxoCount?: number;
    tokenDiscoveryMode: "native-only" | "rpc-spl" | "alchemy-erc20";
  };
}

export const WALLET_CATEGORIES: readonly { id: WalletCategoryId; label: string }[] = [
  { id: "COLD_STORAGE", label: "Cold Storage" },
  { id: "TRADING", label: "Trading" },
  { id: "SAVINGS", label: "Savings" },
  { id: "VAULT", label: "Vault" },
  { id: "OTHER", label: "Other" },
] as const;

export const WALLET_NETWORKS: readonly {
  code: NetworkSymbol;
  name: string;
  placeholder: string;
  formatHint: string;
}[] = [
  {
    code: "BTC",
    name: "Bitcoin",
    placeholder: "bc1q..., bc1p..., 1..., or 3...",
    formatHint: "Mainnet P2PKH (1...), P2SH (3...), SegWit (bc1q...), or Taproot (bc1p...)",
  },
  {
    code: "ETH",
    name: "Ethereum",
    placeholder: "0x...",
    formatHint: "EVM public address (0x followed by 40 hexadecimal characters)",
  },
  {
    code: "SOL",
    name: "Solana",
    placeholder: "Base58 public key (32–44 chars)",
    formatHint: "32-byte Ed25519 Base58 public key (never a 64-byte keypair)",
  },
  {
    code: "BNB",
    name: "BNB Chain",
    placeholder: "0x...",
    formatHint: "BNB Smart Chain EVM public address (0x followed by 40 hex chars)",
  },
] as const;
