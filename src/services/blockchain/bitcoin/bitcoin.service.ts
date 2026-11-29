import { BitcoinAdapter, type BitcoinAdapterConfig } from "@/services/blockchain/bitcoin/bitcoin.adapter";
import type { BlockchainAdapterInput } from "@/services/blockchain/types";

export class BitcoinService {
  private readonly adapter: BitcoinAdapter;

  constructor(config?: BitcoinAdapterConfig) {
    this.adapter = new BitcoinAdapter(config);
  }

  getBalances(input: BlockchainAdapterInput) {
    return this.adapter.fetchWalletBalances(input);
  }
}
