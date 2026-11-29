import { describe, expect, it } from "vitest";
import { validateWalletAddress } from "@/lib/validators/wallet-address";

describe("Per-network watch-only address validation", () => {
  describe("Bitcoin (BTC)", () => {
    it("accepts valid P2PKH (1...), P2SH (3...), SegWit (bc1q...), and Taproot (bc1p...)", () => {
      // Genesis P2PKH
      const p2pkh = validateWalletAddress("BTC", "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
      expect(p2pkh.valid).toBe(true);
      expect(p2pkh.normalizedAddress).toBe("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");

      // Valid mainnet P2SH
      const p2sh = validateWalletAddress("BTC", "3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy");
      expect(p2sh.valid).toBe(true);

      // Valid BIP-173 Bech32 SegWit v0 (uppercase normalized to lowercase)
      const segwit = validateWalletAddress("BTC", "BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KV8F3T4");
      expect(segwit.valid).toBe(true);
      expect(segwit.normalizedAddress).toBe("bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4");

      // Valid BIP-350 Bech32m Taproot v1
      const taproot = validateWalletAddress(
        "BTC",
        "bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0",
      );
      expect(taproot.valid).toBe(true);
      expect(taproot.format).toContain("Taproot");
    });

    it("rejects corrupted checksums, mixed-case Bech32, and testnet addresses", () => {
      // Mutated last char breaks Base58Check checksum
      expect(validateWalletAddress("BTC", "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb").valid).toBe(false);
      // Mutated Bech32 checksum
      expect(
        validateWalletAddress("BTC", "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t5").valid,
      ).toBe(false);
      // Mixed case Bech32 is invalid per BIP-173
      expect(
        validateWalletAddress("BTC", "bc1Qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4").valid,
      ).toBe(false);
      // Testnet address rejected
      expect(
        validateWalletAddress("BTC", "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx").valid,
      ).toBe(false);
    });
  });

  describe("Ethereum (ETH) & BNB Chain (BNB)", () => {
    it("accepts valid 0x40 EVM public addresses and normalizes lowercase", () => {
      const eth = validateWalletAddress("ETH", "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48");
      expect(eth.valid).toBe(true);
      expect(eth.displayAddress).toBe("0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48");
      expect(eth.normalizedAddress).toBe("0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48");

      const bnb = validateWalletAddress("BNB", "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c");
      expect(bnb.valid).toBe(true);
      expect(bnb.normalizedAddress).toBe("0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c");
    });

    it("rejects wrong length, missing 0x prefix, and non-hex characters", () => {
      expect(validateWalletAddress("ETH", "0x12345").valid).toBe(false);
      expect(validateWalletAddress("ETH", "A0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48").valid).toBe(
        false,
      );
      expect(
        validateWalletAddress("BNB", "0xG0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48").valid,
      ).toBe(false);
    });
  });

  describe("Solana (SOL)", () => {
    it("accepts valid 32-byte Ed25519 Base58 public keys", () => {
      const sol = validateWalletAddress("SOL", "So11111111111111111111111111111111111111112");
      expect(sol.valid).toBe(true);
      expect(sol.normalizedAddress).toBe("So11111111111111111111111111111111111111112");

      const systemProgram = validateWalletAddress("SOL", "11111111111111111111111111111111");
      expect(systemProgram.valid).toBe(true);
    });

    it("rejects invalid Base58 chars and wrong decoded byte lengths", () => {
      expect(validateWalletAddress("SOL", "0OIlinvalidbase58chars111111111111111").valid).toBe(
        false,
      );
      expect(validateWalletAddress("SOL", "shortsoladdr").valid).toBe(false);
    });
  });

  describe("Watch-only sensitive input protection", () => {
    it("explicitly rejects seed phrases, xprv keys, WIF keys, and 64-hex private keys", () => {
      const seed =
        "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
      const seedRes = validateWalletAddress("BTC", seed);
      expect(seedRes.valid).toBe(false);
      expect(seedRes.error).toMatch(/seed phrase/i);

      const xprv =
        "xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi";
      const xprvRes = validateWalletAddress("BTC", xprv);
      expect(xprvRes.valid).toBe(false);
      expect(xprvRes.error).toMatch(/private key/i);

      const hexPrivKey =
        "0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01a3f362318";
      const ethPrivRes = validateWalletAddress("ETH", hexPrivKey);
      expect(ethPrivRes.valid).toBe(false);
      expect(ethPrivRes.error).toMatch(/private key/i);

      const wif = "5HueCGU8rMjxEXxiPuD5BDku4MkFqeZyd4dZ1jvhTVqvbTLvyTJ";
      const wifRes = validateWalletAddress("BTC", wif);
      expect(wifRes.valid).toBe(false);
      expect(wifRes.error).toMatch(/WIF private key/i);
    });
  });
});
