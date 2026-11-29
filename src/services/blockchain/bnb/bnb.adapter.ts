import { formatBaseUnitsToDecimal, parseHexToBigInt } from "@/services/blockchain/decimal";
import { callJsonRpc } from "@/services/blockchain/http";
import type {
  BlockchainAdapter,
  BlockchainAdapterInput,
  WalletAssetBalance,
  WalletBalanceMetadata,
} from "@/services/blockchain/types";

export interface BnbAdapterConfig {
  rpcUrl?: string;
  providerName?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_BNB_RPC_URL = "https://bsc-dataseed.binance.org";

/**
 * BNB Smart Chain adapter.
 * Queries native BNB balance via standard EVM JSON-RPC `eth_getBalance`.
 */
export class BnbAdapter implements BlockchainAdapter {
  readonly network = "BNB" as const;
  readonly providerName: string;
  private readonly rpcUrl: string;
  private readonly fetchImpl?: typeof fetch;

  constructor(config: BnbAdapterConfig = {}) {
    this.rpcUrl = config.rpcUrl || process.env.BNB_RPC_URL || DEFAULT_BNB_RPC_URL;
    this.providerName = config.providerName || "bnb-json-rpc";
    this.fetchImpl = config.fetchImpl;
  }

  async fetchWalletBalances(input: BlockchainAdapterInput): Promise<{
    assets: WalletAssetBalance[];
    provider: string;
    fetchedAt: Date;
    metadata: WalletBalanceMetadata;
  }> {
    const rawWeiHex = await callJsonRpc<string>(
      this.rpcUrl,
      "eth_getBalance",
      [input.address, "latest"],
      this.fetchImpl,
    );

    const wei = parseHexToBigInt(rawWeiHex);
    const fetchedAt = new Date();

    const assets: WalletAssetBalance[] = [
      {
        walletId: input.walletId,
        walletAddress: input.address,
        network: "BNB",
        assetId: "native:BNB",
        symbol: "BNB",
        name: "BNB",
        contractAddress: null,
        decimals: 18,
        balance: formatBaseUnitsToDecimal(wei, 18),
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
        tokenDiscoveryMode: "native-only",
      },
    };
  }
}
