import "server-only";
import { prisma } from "@/lib/db/prisma";
import { hashOpaqueValue } from "@/lib/auth/session";

const WINDOW_MS = 15 * 60 * 1000; // 15-minute sliding window
const MAX_FREE_ATTEMPTS = 5;
const BASE_LOCKOUT_SECONDS = 30;
const MAX_LOCKOUT_SECONDS = 30 * 60; // Cap progressive lockout at 30 minutes

export interface RateLimitStatus {
  allowed: boolean;
  retryAfterSeconds: number;
  attempts: number;
}

export function computeProgressiveLockoutSeconds(attempts: number): number {
  if (attempts < MAX_FREE_ATTEMPTS) {
    return 0;
  }
  const exponent = attempts - MAX_FREE_ATTEMPTS;
  return Math.min(BASE_LOCKOUT_SECONDS * 2 ** exponent, MAX_LOCKOUT_SECONDS);
}

export function buildLoginRateLimitKey(ipAddress: string): string {
  return `login:${hashOpaqueValue(ipAddress || "unknown")}`;
}

export async function checkLoginRateLimit(ipAddress: string, now = new Date()): Promise<RateLimitStatus> {
  const key = buildLoginRateLimitKey(ipAddress);
  const record = await prisma.authRateLimit.findUnique({ where: { key } });

  if (!record) {
    return { allowed: true, retryAfterSeconds: 0, attempts: 0 };
  }

  if (record.lockedUntil && record.lockedUntil > now) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((record.lockedUntil.getTime() - now.getTime()) / 1000),
    );
    return { allowed: false, retryAfterSeconds, attempts: record.attempts };
  }

  const windowExpired = now.getTime() - record.windowStartedAt.getTime() > WINDOW_MS;
  if (windowExpired) {
    return { allowed: true, retryAfterSeconds: 0, attempts: 0 };
  }

  return { allowed: true, retryAfterSeconds: 0, attempts: record.attempts };
}

export async function recordFailedLoginAttempt(
  ipAddress: string,
  now = new Date(),
): Promise<RateLimitStatus> {
  const key = buildLoginRateLimitKey(ipAddress);
  const existing = await prisma.authRateLimit.findUnique({ where: { key } });

  const windowExpired =
    !existing || now.getTime() - existing.windowStartedAt.getTime() > WINDOW_MS;

  const nextAttempts = windowExpired ? 1 : existing.attempts + 1;
  const lockoutSeconds = computeProgressiveLockoutSeconds(nextAttempts);
  const lockedUntil =
    lockoutSeconds > 0 ? new Date(now.getTime() + lockoutSeconds * 1000) : null;

  await prisma.authRateLimit.upsert({
    where: { key },
    update: {
      attempts: nextAttempts,
      windowStartedAt: windowExpired ? now : existing.windowStartedAt,
      lockedUntil,
    },
    create: {
      key,
      attempts: nextAttempts,
      windowStartedAt: now,
      lockedUntil,
    },
  });

  return {
    allowed: lockoutSeconds === 0,
    retryAfterSeconds: lockoutSeconds,
    attempts: nextAttempts,
  };
}

export async function resetLoginRateLimit(ipAddress: string): Promise<void> {
  const key = buildLoginRateLimitKey(ipAddress);
  await prisma.authRateLimit
    .deleteMany({
      where: { key },
    })
    .catch(() => {
      // Best-effort cleanup on successful auth.
    });
}
