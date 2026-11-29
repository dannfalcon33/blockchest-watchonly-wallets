import { z } from "zod";
import { formatBaseUnitsToDecimal } from "@/services/blockchain/decimal";
import { fetchJsonWithRetry } from "@/services/blockchain/http";
import type {
  BlockchainAdapter,
  BlockchainAdapterInput,
  WalletAssetBalance,
  WalletBalanceMetadata,
} from "@/services/blockchain/types";

const bitcoinAddressStatsSchema = z.object({
  address: z.string(),
  chain_stats: z.object({
    funded_txo_count: z.number().int().nonnegative(),
    funded_txo_sum: z.number().int().nonnegative(),
    spent_txo_count: z.number().int().nonnegative(),
    spent_txo_sum: z.number().int().nonnegative(),
  }),
  mempool_stats: z.object({
    funded_txo_count: z.number().int().nonnegative(),
    funded_txo_sum: z.number().int().nonnegative(),
    spent_txo_count: z.number().int().nonnegative(),
    spent_txo_sum: z.number().int().nonnegative(),
  }),
});

export interface BitcoinAdapterConfig {
  baseUrl?: string;
  providerName?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_BITCOIN_API_BASE = "https://mempool.space/api";

/**
 * Bitcoin adapter backed by mempool.space / Blockstream Esplora-compatible API.
 * Portfolio valuation strictly uses CONFIRMED balance (`chain_stats`).
 * Unconfirmed mempool delta is surfaced separately in `metadata.unconfirmedBalance`.
 */
export class BitcoinAdapter implements BlockchainAdapter {
  readonly network = "BTC" as const;
  readonly providerName: string;
  private readonly baseUrl: string;
  private readonly fetchImpl?: typeof fetch;

  constructor(config: BitcoinAdapterConfig = {}) {
    this.baseUrl = (
      config.baseUrl ||
      process.env.BITCOIN_API_BASE_URL ||
      DEFAULT_BITCOIN_API_BASE
    ).replace(/\/+$/, "");
    this.providerName =
      config.providerName ||
      (this.baseUrl.includes("blockstream") ? "blockstream.info" : "mempool.space");
    this.fetchImpl = config.fetchImpl;
  }

  async fetchWalletBalances(input: BlockchainAdapterInput): Promise<{
    assets: WalletAssetBalance[];
    provider: string;
    fetchedAt: Date;
    metadata: WalletBalanceMetadata;
  }> {
    const url = `${this.baseUrl}/address/${encodeURIComponent(input.address)}`;
    const raw = await fetchJsonWithRetry<unknown>(url, { fetchImpl: this.fetchImpl });
    const parsed = bitcoinAddressStatsSchema.parse(raw);

    const confirmedSats =
      BigInt(parsed.chain_stats.funded_txo_sum) - BigInt(parsed.chain_stats.spent_txo_sum);
    const unconfirmedSats =
      BigInt(parsed.mempool_stats.funded_txo_sum) - BigInt(parsed.mempool_stats.spent_txo_sum);
    const utxoCount = Math.max(
      0,
      parsed.chain_stats.funded_txo_count - parsed.chain_stats.spent_txo_count,
    );

    const fetchedAt = new Date();
    const assets: WalletAssetBalance[] = [
      {
        walletId: input.walletId,
        walletAddress: input.address,
        network: "BTC",
        assetId: "native:BTC",
        symbol: "BTC",
        name: "Bitcoin",
        contractAddress: null,
        decimals: 8,
        balance: formatBaseUnitsToDecimal(confirmedSats < 0n ? 0n : confirmedSats, 8),
        balanceUsd: null,
        priceUsd: null,
        fetchedAt,
      },
    ];

    return {
      assets,
      provider: this.providerName,
      fetchedAt,
      metadata: {
        utxoCount,
        ...(unconfirmedSats !== 0n
          ? { unconfirmedBalance: formatBaseUnitsToDecimal(unconfirmedSats, 8) }
          : {}),
        tokenDiscoveryMode: "native-only",
      },
    };
  }
}
