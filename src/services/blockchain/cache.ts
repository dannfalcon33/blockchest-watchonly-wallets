import type { WalletBalanceFetchSuccess } from "@/services/blockchain/types";

interface CacheEntry {
  value: WalletBalanceFetchSuccess;
  expiresAtMs: number;
}

const DEFAULT_TTL_SECONDS = 120; // 2 minutes (within 1-5 min range in Section 8)

export function getBlockchainCacheTtlMs(): number {
  const raw = Number(process.env.BLOCKCHAIN_CACHE_TTL_SECONDS);
  if (Number.isFinite(raw) && raw >= 15 && raw <= 600) {
    return Math.floor(raw) * 1000;
  }
  return DEFAULT_TTL_SECONDS * 1000;
}

export class WalletBalanceCache {
  private readonly store = new Map<string, CacheEntry>();

  get(key: string, nowMs = Date.now()): WalletBalanceFetchSuccess | null {
    const entry = this.store.get(key);
    if (!entry) {
      return null;
    }
    if (entry.expiresAtMs <= nowMs) {
      this.store.delete(key);
      return null;
    }
    return {
      ...entry.value,
      fromCache: true,
    };
  }

  set(key: string, value: WalletBalanceFetchSuccess, ttlMs = getBlockchainCacheTtlMs(), nowMs = Date.now()): void {
    this.store.set(key, {
      value: {
        ...value,
        fromCache: false,
      },
      expiresAtMs: nowMs + ttlMs,
    });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}

const globalForCache = globalThis as unknown as {
  blockchainBalanceCache?: WalletBalanceCache;
};

export function getSharedBalanceCache(): WalletBalanceCache {
  if (!globalForCache.blockchainBalanceCache) {
    globalForCache.blockchainBalanceCache = new WalletBalanceCache();
  }
  return globalForCache.blockchainBalanceCache;
}
