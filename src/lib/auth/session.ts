import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { getServerEnv } from "@/lib/env";
import { SESSION_COOKIE_NAME, signSessionToken, verifySessionToken } from "@/lib/auth/token";
import type { AuthenticatedMasterSession } from "@/types/auth";

export function hashOpaqueValue(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function buildSessionCookieOptions(expiresAt: Date) {
  const isProd = process.env.NODE_ENV === "production";
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
    priority: "high" as const,
  };
}

export async function createMasterSession(params: {
  userId: string;
  sessionVersion: number;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{ token: string; expiresAt: Date; sessionId: string }> {
  const { SESSION_TTL_HOURS } = getServerEnv();
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);
  const rawOpaqueToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashOpaqueValue(rawOpaqueToken);

  const session = await prisma.authSession.create({
    data: {
      userId: params.userId,
      tokenHash,
      expiresAt,
      ipHash: params.ipAddress ? hashOpaqueValue(params.ipAddress) : null,
      userAgent: params.userAgent ? params.userAgent.slice(0, 256) : null,
    },
    select: { id: true },
  });

  const jwt = await signSessionToken({
    sessionId: session.id,
    userId: params.userId,
    sessionVersion: params.sessionVersion,
    expiresAt,
  });

  return { token: jwt, expiresAt, sessionId: session.id };
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  const options = buildSessionCookieOptions(expiresAt);
  cookieStore.set(options.name, token, {
    httpOnly: options.httpOnly,
    secure: options.secure,
    sameSite: options.sameSite,
    path: options.path,
    expires: options.expires,
    priority: options.priority,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function resolveSessionFromToken(
  token: string | undefined,
): Promise<AuthenticatedMasterSession | null> {
  if (!token) {
    return null;
  }

  const payload = await verifySessionToken(token);
  if (!payload) {
    return null;
  }

  const now = new Date();
  const session = await prisma.authSession.findUnique({
    where: { id: payload.sid },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      revokedAt: true,
      user: {
        select: {
          id: true,
          username: true,
          email: true,
          singletonKey: true,
          sessionVersion: true,
        },
      },
    },
  });

  if (!session) {
    return null;
  }

  if (
    session.revokedAt !== null ||
    session.expiresAt <= now ||
    session.userId !== payload.sub ||
    session.user.singletonKey !== "MASTER" ||
    session.user.sessionVersion !== payload.sv
  ) {
    return null;
  }

  return {
    sessionId: session.id,
    userId: session.user.id,
    username: session.user.username,
    email: session.user.email,
    sessionVersion: session.user.sessionVersion,
    expiresAt: session.expiresAt,
  };
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const payload = await verifySessionToken(token);
    if (payload) {
      await prisma.authSession
        .updateMany({
          where: { id: payload.sid, userId: payload.sub, revokedAt: null },
          data: { revokedAt: new Date() },
        })
        .catch(() => {
          // Always clear cookie even if DB record no longer exists.
        });
    }
  }
  await clearSessionCookie();
}
