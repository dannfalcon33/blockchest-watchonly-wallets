import { z } from "zod";
import {
  formatBaseUnitsToDecimal,
  isPositiveDecimalString,
  parseHexToBigInt,
} from "@/services/blockchain/decimal";
import { callJsonRpc } from "@/services/blockchain/http";
import type {
  BlockchainAdapter,
  BlockchainAdapterInput,
  WalletAssetBalance,
  WalletBalanceMetadata,
} from "@/services/blockchain/types";

const alchemyTokenBalancesSchema = z.object({
  tokenBalances: z.array(
    z.object({
      contractAddress: z.string(),
      tokenBalance: z.string().nullable(),
      error: z.string().nullable().optional(),
    }),
  ),
});

const alchemyTokenMetadataSchema = z.object({
  name: z.string().nullable().optional(),
  symbol: z.string().nullable().optional(),
  decimals: z.number().int().min(0).max(36).nullable().optional(),
});

export interface EthereumAdapterConfig {
  rpcUrl?: string;
  alchemyRpcUrl?: string;
  providerName?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_ETHEREUM_RPC_URL = "https://ethereum-rpc.publicnode.com";
const MAX_ERC20_METADATA_LOOKUPS = 15;

/**
 * Ethereum adapter.
 * - Always queries native ETH via standard JSON-RPC `eth_getBalance`.
 * - Automatically discovers non-zero ERC-20 holdings when `ETHEREUM_ALCHEMY_RPC_URL` is configured.
 */
export class EthereumAdapter implements BlockchainAdapter {
  readonly network = "ETH" as const;
  readonly providerName: string;
  private readonly rpcUrl: string;
  private readonly alchemyRpcUrl?: string;
  private readonly fetchImpl?: typeof fetch;

  constructor(config: EthereumAdapterConfig = {}) {
    this.alchemyRpcUrl = config.alchemyRpcUrl || process.env.ETHEREUM_ALCHEMY_RPC_URL || undefined;
    this.rpcUrl =
      config.rpcUrl ||
      this.alchemyRpcUrl ||
      process.env.ETHEREUM_RPC_URL ||
      DEFAULT_ETHEREUM_RPC_URL;
    this.providerName =
      config.providerName ||
      (this.alchemyRpcUrl ? "alchemy-ethereum" : "ethereum-json-rpc");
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
        network: "ETH",
        assetId: "native:ETH",
        symbol: "ETH",
        name: "Ethereum",
        contractAddress: null,
        decimals: 18,
        balance: formatBaseUnitsToDecimal(wei, 18),
        balanceUsd: null,
        priceUsd: null,
        fetchedAt,
      },
    ];

    let tokenDiscoveryMode: WalletBalanceMetadata["tokenDiscoveryMode"] = "native-only";

    if (this.alchemyRpcUrl) {
      tokenDiscoveryMode = "alchemy-erc20";
      const tokenAssets = await this.discoverAlchemyErc20Tokens(input, fetchedAt);
      assets.push(...tokenAssets);
    }

    return {
      assets,
      provider: this.providerName,
      fetchedAt,
      metadata: {
        tokenDiscoveryMode,
      },
    };
  }

  private async discoverAlchemyErc20Tokens(
    input: BlockchainAdapterInput,
    fetchedAt: Date,
  ): Promise<WalletAssetBalance[]> {
    if (!this.alchemyRpcUrl) {
      return [];
    }

    try {
      const rawBalances = await callJsonRpc<unknown>(
        this.alchemyRpcUrl,
        "alchemy_getTokenBalances",
        [input.address, "erc20"],
        this.fetchImpl,
      );
      const parsed = alchemyTokenBalancesSchema.parse(rawBalances);

      const nonZero = parsed.tokenBalances
        .filter((item) => item.tokenBalance && !item.error)
        .map((item) => ({
          contractAddress: item.contractAddress.toLowerCase(),
          rawUnits: parseHexToBigInt(item.tokenBalance!),
        }))
        .filter((item) => item.rawUnits > 0n)
        .slice(0, MAX_ERC20_METADATA_LOOKUPS);

      const results = await Promise.allSettled(
        nonZero.map(async (token) => {
          const metaRaw = await callJsonRpc<unknown>(
            this.alchemyRpcUrl!,
            "alchemy_getTokenMetadata",
            [token.contractAddress],
            this.fetchImpl,
          );
          const meta = alchemyTokenMetadataSchema.parse(metaRaw);
          const decimals = meta.decimals ?? 18;
          const balance = formatBaseUnitsToDecimal(token.rawUnits, decimals);
          if (!isPositiveDecimalString(balance)) {
            return null;
          }

          return {
            walletId: input.walletId,
            walletAddress: input.address,
            network: "ETH" as const,
            assetId: `erc20:${token.contractAddress}`,
            symbol: (meta.symbol || "ERC20").slice(0, 20),
            name: (meta.name || "ERC-20 Token").slice(0, 64),
            contractAddress: token.contractAddress,
            decimals,
            balance,
            balanceUsd: null,
            priceUsd: null,
            fetchedAt,
          } satisfies WalletAssetBalance;
        }),
      );

      const discovered: WalletAssetBalance[] = [];
      for (const res of results) {
        if (res.status === "fulfilled" && res.value !== null) {
          discovered.push(res.value);
        }
      }
      return discovered;
    } catch {
      // Token discovery failure must never discard the already-fetched native ETH balance.
      return [];
    }
  }
}
