import { describe, expect, it } from "vitest";
import {
  formatBaseUnitsToDecimal,
  isPositiveDecimalString,
  parseHexToBigInt,
} from "@/services/blockchain/decimal";

describe("Exact BigInt financial decimal conversions", () => {
  it("converts satoshis (8 decimals), lamports (9 decimals), and wei (18 decimals) without float drift", () => {
    expect(formatBaseUnitsToDecimal(100_000_000n, 8)).toBe("1");
    expect(formatBaseUnitsToDecimal(123_456_789n, 8)).toBe("1.23456789");
    expect(formatBaseUnitsToDecimal(1n, 8)).toBe("0.00000001");
    expect(formatBaseUnitsToDecimal(0n, 8)).toBe("0");

    expect(formatBaseUnitsToDecimal(2_500_000_000n, 9)).toBe("2.5");

    // 1.000000000000000001 ETH — impossible to represent accurately in JS float
    expect(formatBaseUnitsToDecimal(1_000_000_000_000_000_001n, 18)).toBe("1.000000000000000001");
    expect(formatBaseUnitsToDecimal(-50000n, 8)).toBe("-0.0005");
  });

  it("parses hexadecimal EVM wei strings safely", () => {
    expect(parseHexToBigInt("0x0")).toBe(0n);
    expect(parseHexToBigInt("0xde0b6b3a7640000")).toBe(1_000_000_000_000_000_000n);
    expect(() => parseHexToBigInt("not-hex")).toThrow(/Invalid hexadecimal/);
  });

  it("checks positive decimal strings accurately", () => {
    expect(isPositiveDecimalString("0")).toBe(false);
    expect(isPositiveDecimalString("0.000000")).toBe(false);
    expect(isPositiveDecimalString("0.00000001")).toBe(true);
    expect(isPositiveDecimalString("42.5")).toBe(true);
  });
});
