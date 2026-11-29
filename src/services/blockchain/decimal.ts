/**
 * Exact integer/BigInt -> decimal string conversions for financial precision.
 * Never converts raw on-chain base units (wei, satoshis, lamports) through IEEE-754 float.
 */

export function parseHexToBigInt(hexValue: string): bigint {
  const trimmed = hexValue.trim();
  if (!/^0x[0-9a-fA-F]+$/.test(trimmed)) {
    throw new Error(`Invalid hexadecimal quantity: "${trimmed}"`);
  }
  return BigInt(trimmed);
}

export function formatBaseUnitsToDecimal(rawUnits: bigint, decimals: number): string {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
    throw new Error(`Unsupported token decimals: ${decimals}`);
  }

  const isNegative = rawUnits < 0n;
  const absUnits = isNegative ? -rawUnits : rawUnits;

  if (decimals === 0) {
    return `${isNegative ? "-" : ""}${absUnits.toString()}`;
  }

  const divisor = 10n ** BigInt(decimals);
  const whole = absUnits / divisor;
  const remainder = absUnits % divisor;

  if (remainder === 0n) {
    return `${isNegative ? "-" : ""}${whole.toString()}`;
  }

  const fracPadded = remainder.toString().padStart(decimals, "0");
  const fracTrimmed = fracPadded.replace(/0+$/, "");
  return `${isNegative ? "-" : ""}${whole.toString()}.${fracTrimmed}`;
}

export function isPositiveDecimalString(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return false;
  }
  return /[1-9]/.test(trimmed);
}
