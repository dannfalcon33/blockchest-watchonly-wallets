import type { NetworkSymbol } from "@/types/portfolio-ui";

export interface AddressValidationResult {
  valid: boolean;
  normalizedAddress?: string;
  displayAddress?: string;
  format?: string;
  error?: string;
}

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_MAP = new Map<string, number>(
  Array.from(BASE58_ALPHABET).map((ch, idx) => [ch, idx]),
);

const BECH32_CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const BECH32_MAP = new Map<string, number>(
  Array.from(BECH32_CHARSET).map((ch, idx) => [ch, idx]),
);
const BECH32_CONST = 1;
const BECH32M_CONST = 0x2bc830a3;

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256(input: Uint8Array): Uint8Array {
  const bitLen = input.length * 8;
  const paddedLen = Math.ceil((input.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(input);
  padded[input.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function decodeBase58(value: string): Uint8Array | null {
  if (!value) {
    return null;
  }
  const bytes: number[] = [0];
  for (const ch of value) {
    const digit = BASE58_MAP.get(ch);
    if (digit === undefined) {
      return null;
    }
    let carry = digit;
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j]! * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }

  let leadingZeros = 0;
  while (leadingZeros < value.length && value[leadingZeros] === "1") {
    leadingZeros++;
  }

  // Strip artificial trailing zero when non-zero digits existed
  while (bytes.length > 0 && bytes[bytes.length - 1] === 0) {
    bytes.pop();
  }

  const out = new Uint8Array(leadingZeros + bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    out[leadingZeros + i] = bytes[bytes.length - 1 - i]!;
  }
  return out;
}

function bech32Polymod(values: number[]): number {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) {
      if ((top >>> i) & 1) {
        chk ^= GEN[i]!;
      }
    }
  }
  return chk;
}

function bech32HrpExpand(hrp: string): number[] {
  const ret: number[] = [];
  for (let i = 0; i < hrp.length; i++) {
    ret.push(hrp.charCodeAt(i) >>> 5);
  }
  ret.push(0);
  for (let i = 0; i < hrp.length; i++) {
    ret.push(hrp.charCodeAt(i) & 31);
  }
  return ret;
}

function convertBits(data: number[], fromBits: number, toBits: number, pad: boolean): number[] | null {
  let acc = 0;
  let bits = 0;
  const ret: number[] = [];
  const maxv = (1 << toBits) - 1;
  for (const value of data) {
    if (value < 0 || value >>> fromBits !== 0) {
      return null;
    }
    acc = (acc << fromBits) | value;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      ret.push((acc >>> bits) & maxv);
    }
  }
  if (pad) {
    if (bits > 0) {
      ret.push((acc << (toBits - bits)) & maxv);
    }
  } else if (bits >= fromBits || ((acc << (toBits - bits)) & maxv) !== 0) {
    return null;
  }
  return ret;
}

/**
 * Explicitly rejects inputs that resemble seed phrases, extended private keys,
 * WIF private keys, or 64-hex raw private keys (watch-only safety guardrail).
 */
export function detectSensitiveWalletInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const words = trimmed.split(/\s+/);
  if (words.length >= 12) {
    return "Watch-only violation: never enter a seed phrase or recovery mnemonic.";
  }

  if (/^(xprv|yprv|zprv|tprv|uprv|vprv)/i.test(trimmed)) {
    return "Watch-only violation: extended private keys (xprv/yprv/zprv) are not allowed.";
  }

  if (/^(0x)?[a-fA-F0-9]{64}$/.test(trimmed)) {
    return "Watch-only violation: 64-character hex strings look like private keys. Enter a public address only.";
  }

  if (/^[5KL][1-9A-HJ-NP-Za-km-z]{50,51}$/.test(trimmed)) {
    return "Watch-only violation: WIF private keys are not allowed. Enter a public Bitcoin address.";
  }

  if (/^\[\s*\d+(?:\s*,\s*\d+){31,}\s*\]$/.test(trimmed)) {
    return "Watch-only violation: byte-array keypairs are not allowed. Enter a public address only.";
  }

  return null;
}

function validateBitcoinAddress(raw: string): AddressValidationResult {
  const trimmed = raw.trim();

  // Reject mixed case in Bech32 (BIP-173)
  if (/^bc1/i.test(trimmed)) {
    const hasLower = /[a-z]/.test(trimmed);
    const hasUpper = /[A-Z]/.test(trimmed);
    if (hasLower && hasUpper) {
      return { valid: false, error: "Bitcoin Bech32 address cannot mix uppercase and lowercase." };
    }

    const lower = trimmed.toLowerCase();
    const sepIndex = lower.lastIndexOf("1");
    if (sepIndex !== 2 || lower.length < 14 || lower.length > 90) {
      return { valid: false, error: "Invalid Bitcoin Bech32 address length or prefix." };
    }

    const hrp = lower.slice(0, sepIndex);
    const dataPart = lower.slice(sepIndex + 1);
    if (hrp !== "bc" || dataPart.length < 7) {
      return { valid: false, error: "Only Bitcoin mainnet (bc1...) addresses are supported." };
    }

    const values: number[] = [];
    for (const ch of dataPart) {
      const v = BECH32_MAP.get(ch);
      if (v === undefined) {
        return { valid: false, error: "Bitcoin Bech32 address contains invalid characters." };
      }
      values.push(v);
    }

    const polymod = bech32Polymod([...bech32HrpExpand(hrp), ...values]);
    const witnessVersion = values[0]!;
    const payload5Bit = values.slice(1, -6);

    if (witnessVersion === 0 && polymod !== BECH32_CONST) {
      return { valid: false, error: "Invalid Bitcoin SegWit (Bech32) checksum." };
    }
    if (witnessVersion >= 1 && witnessVersion <= 16 && polymod !== BECH32M_CONST) {
      return { valid: false, error: "Invalid Bitcoin Taproot (Bech32m) checksum." };
    }
    if (witnessVersion > 16) {
      return { valid: false, error: "Unsupported Bitcoin witness version." };
    }

    const program = convertBits(payload5Bit, 5, 8, false);
    if (!program || program.length < 2 || program.length > 40) {
      return { valid: false, error: "Invalid Bitcoin witness program." };
    }
    if (witnessVersion === 0 && program.length !== 20 && program.length !== 32) {
      return { valid: false, error: "Bitcoin SegWit v0 program must be 20 or 32 bytes." };
    }
    if (witnessVersion === 1 && program.length !== 32) {
      return { valid: false, error: "Bitcoin Taproot (bc1p) program must be 32 bytes." };
    }

    return {
      valid: true,
      normalizedAddress: lower,
      displayAddress: lower,
      format: witnessVersion === 0 ? "Bech32 (SegWit)" : "Bech32m (Taproot)",
    };
  }

  // Legacy Base58Check: P2PKH (1...) or P2SH (3...)
  if (/^[13]/.test(trimmed)) {
    const decoded = decodeBase58(trimmed);
    if (!decoded || decoded.length !== 25) {
      return { valid: false, error: "Invalid Bitcoin Base58 address format or length." };
    }

    const version = decoded[0]!;
    if (version !== 0x00 && version !== 0x05) {
      return { valid: false, error: "Only Bitcoin mainnet P2PKH (1...) or P2SH (3...) addresses are supported." };
    }

    const payload = decoded.slice(0, 21);
    const checksum = decoded.slice(21);
    const hash = sha256(sha256(payload));
    for (let i = 0; i < 4; i++) {
      if (checksum[i] !== hash[i]) {
        return { valid: false, error: "Invalid Bitcoin Base58Check checksum." };
      }
    }

    return {
      valid: true,
      normalizedAddress: trimmed,
      displayAddress: trimmed,
      format: version === 0x00 ? "Base58Check (P2PKH)" : "Base58Check (P2SH)",
    };
  }

  return {
    valid: false,
    error: "Invalid Bitcoin address. Expected mainnet 1..., 3..., bc1q..., or bc1p...",
  };
}

function validateEvmAddress(raw: string, network: "ETH" | "BNB"): AddressValidationResult {
  const trimmed = raw.trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(trimmed)) {
    return {
      valid: false,
      error: `Invalid ${network} address. Expected 0x followed by 40 hexadecimal characters.`,
    };
  }

  return {
    valid: true,
    normalizedAddress: trimmed.toLowerCase(),
    displayAddress: trimmed,
    format: network === "ETH" ? "EVM (Ethereum)" : "EVM (BNB Smart Chain)",
  };
}

function validateSolanaAddress(raw: string): AddressValidationResult {
  const trimmed = raw.trim();
  if (trimmed.length < 32 || trimmed.length > 44) {
    return {
      valid: false,
      error: "Invalid Solana public address length (expected 32–44 Base58 characters).",
    };
  }

  const decoded = decodeBase58(trimmed);
  if (!decoded) {
    return {
      valid: false,
      error: "Solana address contains invalid Base58 characters.",
    };
  }

  if (decoded.length === 64) {
    return {
      valid: false,
      error: "Watch-only violation: 64-byte Solana keypairs/private keys are not allowed.",
    };
  }

  if (decoded.length !== 32) {
    return {
      valid: false,
      error: "Invalid Solana address: decoded Ed25519 public key must be exactly 32 bytes.",
    };
  }

  return {
    valid: true,
    normalizedAddress: trimmed,
    displayAddress: trimmed,
    format: "Ed25519 Base58 (Solana)",
  };
}

export function validateWalletAddress(
  network: NetworkSymbol,
  rawAddress: string,
): AddressValidationResult {
  const trimmed = rawAddress.trim();
  if (!trimmed) {
    return { valid: false, error: "Public wallet address is required." };
  }

  const sensitiveError = detectSensitiveWalletInput(trimmed);
  if (sensitiveError) {
    return { valid: false, error: sensitiveError };
  }

  switch (network) {
    case "BTC":
      return validateBitcoinAddress(trimmed);
    case "ETH":
    case "BNB":
      return validateEvmAddress(trimmed, network);
    case "SOL":
      return validateSolanaAddress(trimmed);
  }
}
