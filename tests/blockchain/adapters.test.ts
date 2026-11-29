import { describe, expect, it, vi } from "vitest";
import { BitcoinAdapter } from "@/services/blockchain/bitcoin/bitcoin.adapter";
import { BnbAdapter } from "@/services/blockchain/bnb/bnb.adapter";
import { WalletBalanceCache } from "@/services/blockchain/cache";
import { EthereumAdapter } from "@/services/blockchain/ethereum/ethereum.adapter";
import { sanitizeProviderError } from "@/services/blockchain/http";
import { BlockchainRegistry } from "@/services/blockchain/registry";
import { SolanaAdapter } from "@/services/blockchain/solana/solana.adapter";

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Blockchain Adapters (fixture-based, zero external calls)", () => {
  it("BitcoinAdapter parses confirmed balance, unconfirmed mempool delta, and UTXO count", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse({
        address: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
        chain_stats: {
          funded_txo_count: 5,
          funded_txo_sum: 250_000_000,
          spent_txo_count: 2,
          spent_txo_sum: 100_000_000,
        },
        mempool_stats: {
          funded_txo_count: 1,
          funded_txo_sum: 25_000_000,
          spent_txo_count: 0,
          spent_txo_sum: 0,
        },
      }),
    );

    const adapter = new BitcoinAdapter({
      baseUrl: "https://mempool.space/api",
      fetchImpl: fetchMock,
    });

    const result = await adapter.fetchWalletBalances({
      walletId: "w-btc",
      address: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
    });

    expect(result.provider).toBe("mempool.space");
    expect(result.assets).toHaveLength(1);
    expect(result.assets[0]?.assetId).toBe("native:BTC");
    expect(result.assets[0]?.balance).toBe("1.5");
    expect(result.assets[0]?.priceUsd).toBeNull();
    expect(result.metadata.utxoCount).toBe(3);
    expect(result.metadata.unconfirmedBalance).toBe("0.25");
  });

  it("EthereumAdapter fetches native ETH and discovers ERC-20 tokens when Alchemy RPC is configured", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const req = JSON.parse(String(init?.body)) as { method: string };
      if (req.method === "eth_getBalance") {
        // 2.5 ETH in hex wei
        return mockJsonResponse({ jsonrpc: "2.0", id: 1, result: "0x22b1c8c1227a0000" });
      }
      if (req.method === "alchemy_getTokenBalances") {
        return mockJsonResponse({
          jsonrpc: "2.0",
          id: 1,
          result: {
            tokenBalances: [
              {
                contractAddress: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
                tokenBalance: "0x000000000000000000000000000000000000000000000000000000003b9aca00", // 1000 USDC (6 dec)
              },
              {
                contractAddress: "0x0000000000000000000000000000000000000001",
                tokenBalance: "0x0",
              },
            ],
          },
        });
      }
      if (req.method === "alchemy_getTokenMetadata") {
        return mockJsonResponse({
          jsonrpc: "2.0",
          id: 1,
          result: { name: "USD Coin", symbol: "USDC", decimals: 6 },
        });
      }
      throw new Error(`Unexpected RPC method: ${req.method}`);
    });

    const adapter = new EthereumAdapter({
      alchemyRpcUrl: "https://eth-mainnet.g.alchemy.com/v2/secret-test-key",
      fetchImpl: fetchMock,
    });

    const result = await adapter.fetchWalletBalances({
      walletId: "w-eth",
      address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    });

    expect(result.provider).toBe("alchemy-ethereum");
    expect(result.metadata.tokenDiscoveryMode).toBe("alchemy-erc20");
    expect(result.assets).toHaveLength(2);
    expect(result.assets[0]?.symbol).toBe("ETH");
    expect(result.assets[0]?.balance).toBe("2.5");
    expect(result.assets[1]?.symbol).toBe("USDC");
    expect(result.assets[1]?.balance).toBe("1000");
    expect(result.assets[1]?.assetId).toBe("erc20:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48");
  });

  it("SolanaAdapter fetches native SOL and aggregates SPL token holdings", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const req = JSON.parse(String(init?.body)) as { method: string };
      if (req.method === "getBalance") {
        return mockJsonResponse({ jsonrpc: "2.0", id: 1, result: { value: 3_250_000_000 } });
      }
      if (req.method === "getTokenAccountsByOwner") {
        return mockJsonResponse({
          jsonrpc: "2.0",
          id: 1,
          result: {
            value: [
              {
                account: {
                  data: {
                    parsed: {
                      info: {
                        mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
                        tokenAmount: { amount: "500000000", decimals: 6 },
                      },
                    },
                  },
                },
              },
            ],
          },
        });
      }
      throw new Error(`Unexpected RPC method: ${req.method}`);
    });

    const adapter = new SolanaAdapter({
      rpcUrl: "https://api.mainnet-beta.solana.com",
      fetchImpl: fetchMock,
    });

    const result = await adapter.fetchWalletBalances({
      walletId: "w-sol",
      address: "So11111111111111111111111111111111111111112",
    });

    expect(result.metadata.tokenDiscoveryMode).toBe("rpc-spl");
    expect(result.assets).toHaveLength(2);
    expect(result.assets[0]?.symbol).toBe("SOL");
    expect(result.assets[0]?.balance).toBe("3.25");
    expect(result.assets[1]?.symbol).toBe("USDC");
    expect(result.assets[1]?.balance).toBe("500");
  });

  it("BnbAdapter fetches native BNB balance with exact 18-decimal precision", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      // 1.25 BNB = 1250000000000000000 wei = 0x1158e460913d0000
      mockJsonResponse({ jsonrpc: "2.0", id: 1, result: "0x1158e460913d0000" }),
    );

    const adapter = new BnbAdapter({
      rpcUrl: "https://bsc-dataseed.binance.org",
      fetchImpl: fetchMock,
    });

    const result = await adapter.fetchWalletBalances({
      walletId: "w-bnb",
      address: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
    });

    expect(result.provider).toBe("bnb-json-rpc");
    expect(result.assets[0]?.symbol).toBe("BNB");
    expect(result.assets[0]?.balance).toBe("1.25");
  });

  it("isolates network errors so one failing adapter never blocks or zeroes other networks, and caches successful calls", async () => {
    const btcFetch = vi.fn<typeof fetch>().mockResolvedValue(
      mockJsonResponse({
        address: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
        chain_stats: { funded_txo_count: 1, funded_txo_sum: 50_000_000, spent_txo_count: 0, spent_txo_sum: 0 },
        mempool_stats: { funded_txo_count: 0, funded_txo_sum: 0, spent_txo_count: 0, spent_txo_sum: 0 },
      }),
    );

    const failingEthFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValue(
        new Error("connect ECONNREFUSED https://eth-mainnet.g.alchemy.com/v2/SUPER_SECRET_KEY"),
      );

    const cache = new WalletBalanceCache();
    const registry = new BlockchainRegistry({
      cache,
      adapters: {
        BTC: new BitcoinAdapter({ fetchImpl: btcFetch }),
        ETH: new EthereumAdapter({ rpcUrl: "https://eth.example", fetchImpl: failingEthFetch }),
      },
    });

    const firstRun = await registry.fetchManyWalletBalances([
      {
        id: "w-btc",
        network: "BTC",
        address: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
        normalizedAddress: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
      },
      {
        id: "w-eth",
        network: "ETH",
        address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
        normalizedAddress: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      },
    ]);

    expect(firstRun[0]?.status).toBe("ok");
    expect(firstRun[0]?.assets[0]?.balance).toBe("0.5");
    expect(firstRun[0]?.fromCache).toBe(false);

    // Failing ETH wallet returns status="error" with empty assets (NEVER balance "0") and scrubbed URL
    expect(firstRun[1]?.status).toBe("error");
    expect(firstRun[1]?.assets).toEqual([]);
    if (firstRun[1]?.status === "error") {
      expect(firstRun[1].error).not.toContain("SUPER_SECRET_KEY");
    }

    // Second BTC call hits cache without invoking fetch again
    const cachedBtc = await registry.fetchWalletBalance({
      id: "w-btc",
      network: "BTC",
      address: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
      normalizedAddress: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
    });
    expect(cachedBtc.status).toBe("ok");
    expect(cachedBtc.fromCache).toBe(true);
    expect(btcFetch).toHaveBeenCalledTimes(1);
  });

  it("sanitizes provider URLs and query API keys from errors", () => {
    const cleaned = sanitizeProviderError(
      new Error("Failed fetching https://mainnet.helius-rpc.com/?api-key=MY_SECRET_123"),
    );
    expect(cleaned).not.toContain("MY_SECRET_123");
    expect(cleaned).toContain("[provider-url]");
  });
});
