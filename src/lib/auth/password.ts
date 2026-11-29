import { hash, verify, type Algorithm, type Options, type Version } from "@node-rs/argon2";

/**
 * OWASP-compliant Argon2id parameters tuned for Node.js & Vercel Fluid Compute.
 * - algorithm: 2 (Argon2id)
 * - version: 1 (0x13 / v19)
 * - memoryCost: 19 MiB (19456 KiB)
 * - timeCost: 3 iterations
 * - parallelism: 1 lane
 * - outputLen: 32 bytes
 */
export const ARGON2ID_OPTIONS: Readonly<Options> = {
  algorithm: 2 as Algorithm,
  version: 1 as Version,
  memoryCost: 19_456,
  timeCost: 3,
  parallelism: 1,
  outputLen: 32,
};

const ARGON2ID_PREFIX = "$argon2id$";

/**
 * Precomputed valid Argon2id hash used solely to equalize timing when a login
 * email does not match the master account (prevents timing-based enumeration).
 */
const DUMMY_ARGON2ID_HASH =
  "$argon2id$v=19$m=19456,t=3,p=1$YmxvY2tjaGVzdGR1bW15c2FsdA$K3h3R1xM0H4Y0S6J2zK5vQ8W9eN1mP4rT7uV0wX2yZ4";

export function isArgon2idHash(value: string): boolean {
  if (!value.startsWith(ARGON2ID_PREFIX)) {
    return false;
  }
  // Standard PHC string format: $argon2id$v=19$m=...,t=...,p=...$<salt>$<hash>
  const parts = value.split("$");
  return parts.length === 6 && Boolean(parts[4]) && Boolean(parts[5]);
}

export async function hashPassword(plaintext: string): Promise<string> {
  if (plaintext.length < 12) {
    throw new Error("Password must be at least 12 characters long.");
  }
  return hash(plaintext, ARGON2ID_OPTIONS);
}

export async function verifyPassword(storedHash: string, candidatePassword: string): Promise<boolean> {
  if (!isArgon2idHash(storedHash) || !candidatePassword) {
    return false;
  }

  try {
    return await verify(storedHash, candidatePassword);
  } catch {
    return false;
  }
}

export async function runDummyPasswordVerification(candidatePassword: string): Promise<void> {
  try {
    await verify(DUMMY_ARGON2ID_HASH, candidatePassword || "invalid-candidate");
  } catch {
    // Ignore errors; only executed to normalize response timing.
  }
}
