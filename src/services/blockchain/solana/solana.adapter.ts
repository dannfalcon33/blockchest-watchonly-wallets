import { z } from "zod";
import {
  formatBaseUnitsToDecimal,
  isPositiveDecimalString,
} from "@/services/blockchain/decimal";
import { callJsonRpc } from "@/services/blockchain/http";
import type {
  BlockchainAdapter,
  BlockchainAdapterInput,
  WalletAssetBalance,
  WalletBalanceMetadata,
} from "@/services/blockchain/types";

const solanaBalanceSchema = z.object({
  value: z.number().int().nonnegative(),
});

const solanaTokenAccountsSchema = z.object({
  value: z.array(
    z.object({
      account: z.object({
        data: z.object({
          parsed: z.object({
            info: z.object({
              mint: z.string(),
              tokenAmount: z.object({
                amount: z.string(),
                decimals: z.number().int().min(0).max(18),
                uiAmountString: z.string().optional(),
              }),
            }),
          }),
        }),
      }),
    }),
  ),
});

const KNOWN_SPL_TOKENS: Record<string, { symbol: string; name: string }> = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: "USDC", name: "USD Coin" },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { symbol: "USDT", name: "Tether USD" },
  So11111111111111111111111111111111111111112: { symbol: "wSOL", name: "Wrapped SOL" },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: { symbol: "JUP", name: "Jupiter" },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { symbol: "BONK", name: "Bonk" },
};

const SPL_TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const DEFAULT_SOLANA_RPC_URL = "https://api.mainnet-beta.solana.com";
const MAX_SPL_TOKENS_PER_WALLET = 25;

export interface SolanaAdapterConfig {
  rpcUrl?: string;
  providerName?: string;
  includeSplTokens?: boolean;
  fetchImpl?: typeof fetch;
}

/**
 * Solana adapter.
 * - Queries native SOL via JSON-RPC `getBalance`.
 * - Discovers SPL token accounts via `getTokenAccountsByOwner` (`jsonParsed`) without discarding
 *   the native SOL balance if token discovery fails or is rate-limited.
 */
export class SolanaAdapter implements BlockchainAdapter {
  readonly network = "SOL" as const;
  readonly providerName: string;
  private readonly rpcUrl: string;
  private readonly includeSplTokens: boolean;
  private readonly fetchImpl?: typeof fetch;

  constructor(config: SolanaAdapterConfig = {}) {
    this.rpcUrl = config.rpcUrl || process.env.SOLANA_RPC_URL || DEFAULT_SOLANA_RPC_URL;
    this.providerName =
      config.providerName ||
      (this.rpcUrl.includes("helius") ? "helius-solana" : "solana-json-rpc");
    this.includeSplTokens = config.includeSplTokens ?? true;
    this.fetchImpl = config.fetchImpl;
  }

  async fetchWalletBalances(input: BlockchainAdapterInput): Promise<{
    assets: WalletAssetBalance[];
    provider: string;
    fetchedAt: Date;
    metadata: WalletBalanceMetadata;
  }> {
    const rawBalance = await callJsonRpc<unknown>(
      this.rpcUrl,
      "getBalance",
      [input.address, { commitment: "confirmed" }],
      this.fetchImpl,
    );
    const parsed = solanaBalanceSchema.parse(rawBalance);
    const lamports = BigInt(parsed.value);
    const fetchedAt = new Date();

    const assets: WalletAssetBalance[] = [
      {
        walletId: input.walletId,
        walletAddress: input.address,
        network: "SOL",
        assetId: "native:SOL",
        symbol: "SOL",
        name: "Solana",
        contractAddress: null,
        decimals: 9,
        balance: formatBaseUnitsToDecimal(lamports, 9),
        balanceUsd: null,
        priceUsd: null,
        fetchedAt,
      },
    ];

    let tokenDiscoveryMode: WalletBalanceMetadata["tokenDiscoveryMode"] = "native-only";

    if (this.includeSplTokens) {
      const splAssets = await this.discoverSplTokens(input, fetchedAt);
      if (splAssets !== null) {
        tokenDiscoveryMode = "rpc-spl";
        assets.push(...splAssets);
      }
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

  private async discoverSplTokens(
    input: BlockchainAdapterInput,
    fetchedAt: Date,
  ): Promise<WalletAssetBalance[] | null> {
    try {
      const rawAccounts = await callJsonRpc<unknown>(
        this.rpcUrl,
        "getTokenAccountsByOwner",
        [
          input.address,
          { programId: SPL_TOKEN_PROGRAM_ID },
          { encoding: "jsonParsed", commitment: "confirmed" },
        ],
        this.fetchImpl,
      );
      const parsed = solanaTokenAccountsSchema.parse(rawAccounts);

      // Aggregate balances per mint in case a wallet holds multiple token accounts for the same mint
      const totalsByMint = new Map<string, { raw: bigint; decimals: number }>();

      for (const item of parsed.value) {
        const info = item.account.data.parsed.info;
        const rawAmount = BigInt(info.tokenAmount.amount);
        if (rawAmount <= 0n) {
          continue;
        }
        const existing = totalsByMint.get(info.mint);
        if (existing) {
          existing.raw += rawAmount;
        } else {
          totalsByMint.set(info.mint, {
            raw: rawAmount,
            decimals: info.tokenAmount.decimals,
          });
        }
      }

      // Prioritize known fungible tokens first and cap total SPL accounts per wallet
      // so spam/dust airdrops cannot bloat payloads or database egress.
      const sortedEntries = Array.from(totalsByMint.entries())
        .filter(([, { decimals }]) => decimals > 0)
        .sort(([mintA], [mintB]) => {
          const knownA = KNOWN_SPL_TOKENS[mintA] ? 0 : 1;
          const knownB = KNOWN_SPL_TOKENS[mintB] ? 0 : 1;
          return knownA - knownB;
        })
        .slice(0, MAX_SPL_TOKENS_PER_WALLET);

      const tokenAssets: WalletAssetBalance[] = [];
      for (const [mint, { raw, decimals }] of sortedEntries) {
        const balance = formatBaseUnitsToDecimal(raw, decimals);
        if (!isPositiveDecimalString(balance)) {
          continue;
        }
        const known = KNOWN_SPL_TOKENS[mint];
        tokenAssets.push({
          walletId: input.walletId,
          walletAddress: input.address,
          network: "SOL",
          assetId: `spl:${mint}`,
          symbol: known?.symbol ?? `${mint.slice(0, 4)}..${mint.slice(-3)}`,
          name: known?.name ?? "SPL Token",
          contractAddress: mint,
          decimals,
          balance,
          balanceUsd: null,
          priceUsd: null,
          fetchedAt,
        });
      }

      return tokenAssets;
    } catch {
      return null;
    }
  }
}
