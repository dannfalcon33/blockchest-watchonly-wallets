import { SolanaAdapter, type SolanaAdapterConfig } from "@/services/blockchain/solana/solana.adapter";
import type { BlockchainAdapterInput } from "@/services/blockchain/types";

export class SolanaService {
  private readonly adapter: SolanaAdapter;

  constructor(config?: SolanaAdapterConfig) {
    this.adapter = new SolanaAdapter(config);
  }

  getBalances(input: BlockchainAdapterInput) {
    return this.adapter.fetchWalletBalances(input);
  }
}
