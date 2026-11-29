import { BnbAdapter, type BnbAdapterConfig } from "@/services/blockchain/bnb/bnb.adapter";
import type { BlockchainAdapterInput } from "@/services/blockchain/types";

export class BnbService {
  private readonly adapter: BnbAdapter;

  constructor(config?: BnbAdapterConfig) {
    this.adapter = new BnbAdapter(config);
  }

  getBalances(input: BlockchainAdapterInput) {
    return this.adapter.fetchWalletBalances(input);
  }
}
