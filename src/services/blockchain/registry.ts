import { BitcoinAdapter } from "@/services/blockchain/bitcoin/bitcoin.adapter";
import { BnbAdapter } from "@/services/blockchain/bnb/bnb.adapter";
import { WalletBalanceCache, getSharedBalanceCache } from "@/services/blockchain/cache";
import { EthereumAdapter } from "@/services/blockchain/ethereum/ethereum.adapter";
import { sanitizeProviderError } from "@/services/blockchain/http";
import { SolanaAdapter } from "@/services/blockchain/solana/solana.adapter";
import type {
  BlockchainAdapter,
  WalletBalanceFetchResult,
} from "@/services/blockchain/types";
import type { NetworkSymbol } from "@/types/portfolio-ui";

export interface WalletSyncTarget {
  id: string;
  network: NetworkSymbol;
  address: string;
  normalizedAddress: string;
}

export interface BlockchainRegistryOptions {
  adapters?: Partial<Record<NetworkSymbol, BlockchainAdapter>>;
  cache?: WalletBalanceCache;
  concurrency?: number;
}

export class BlockchainRegistry {
  private readonly adapters: Record<NetworkSymbol, BlockchainAdapter>;
  private readonly cache: WalletBalanceCache;
  private readonly concurrency: number;

  constructor(options: BlockchainRegistryOptions = {}) {
    this.adapters = {
      BTC: options.adapters?.BTC ?? new BitcoinAdapter(),
      ETH: options.adapters?.ETH ?? new EthereumAdapter(),
      SOL: options.adapters?.SOL ?? new SolanaAdapter(),
      BNB: options.adapters?.BNB ?? new BnbAdapter(),
    };
    this.cache = options.cache ?? getSharedBalanceCache();
    this.concurrency = Math.max(1, Math.min(options.concurrency ?? 4, 8));
  }

  getAdapter(network: NetworkSymbol): BlockchainAdapter {
    return this.adapters[network];
  }

  async fetchWalletBalance(
    wallet: WalletSyncTarget,
    options?: { bypassCache?: boolean },
  ): Promise<WalletBalanceFetchResult> {
    const cacheKey = `${wallet.network}:${wallet.normalizedAddress}`;

    if (!options?.bypassCache) {
      const cached = this.cache.get(cacheKey);
      if (cached) {
        return {
          ...cached,
          walletId: wallet.id,
          walletAddress: wallet.address,
          assets: cached.assets.map((asset) => ({
            ...asset,
            walletId: wallet.id,
            walletAddress: wallet.address,
          })),
        };
      }
    }

    const adapter = this.getAdapter(wallet.network);

    try {
      const result = await adapter.fetchWalletBalances({
        walletId: wallet.id,
        address: wallet.address,
      });

      const success: WalletBalanceFetchResult = {
        status: "ok",
        walletId: wallet.id,
        walletAddress: wallet.address,
        network: wallet.network,
        provider: result.provider,
        fetchedAt: result.fetchedAt,
        fromCache: false,
        assets: result.assets,
        metadata: result.metadata,
      };

      this.cache.set(cacheKey, success);
      return success;
    } catch (error) {
      return {
        status: "error",
        walletId: wallet.id,
        walletAddress: wallet.address,
        network: wallet.network,
        provider: adapter.providerName,
        fetchedAt: new Date(),
        fromCache: false,
        assets: [],
        error: sanitizeProviderError(error),
      };
    }
  }

  /**
   * Fetches balances across multiple wallets with bounded concurrency and strict
   * fault isolation: a failing network never blocks or zeroes other wallets.
   */
  async fetchManyWalletBalances(
    wallets: readonly WalletSyncTarget[],
    options?: { bypassCache?: boolean },
  ): Promise<WalletBalanceFetchResult[]> {
    if (wallets.length === 0) {
      return [];
    }

    const results: WalletBalanceFetchResult[] = new Array(wallets.length);
    let cursor = 0;

    async function worker(registry: BlockchainRegistry) {
      while (cursor < wallets.length) {
        const index = cursor;
        cursor += 1;
        const wallet = wallets[index]!;
        results[index] = await registry.fetchWalletBalance(wallet, options);
      }
    }

    const workerCount = Math.min(this.concurrency, wallets.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker(this)));
    return results;
  }
}

export function createDefaultBlockchainRegistry(): BlockchainRegistry {
  return new BlockchainRegistry();
}
