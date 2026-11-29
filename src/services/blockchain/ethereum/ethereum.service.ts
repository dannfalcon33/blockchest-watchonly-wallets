import { EthereumAdapter, type EthereumAdapterConfig } from "@/services/blockchain/ethereum/ethereum.adapter";
import type { BlockchainAdapterInput } from "@/services/blockchain/types";

export class EthereumService {
  private readonly adapter: EthereumAdapter;

  constructor(config?: EthereumAdapterConfig) {
    this.adapter = new EthereumAdapter(config);
  }

  getBalances(input: BlockchainAdapterInput) {
    return this.adapter.fetchWalletBalances(input);
  }
}
