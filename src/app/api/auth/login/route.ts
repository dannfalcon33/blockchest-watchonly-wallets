import { NextResponse, type NextRequest } from "next/server";
import {
  runDummyPasswordVerification,
  verifyPassword,
} from "@/lib/auth/password";
import {
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  resetLoginRateLimit,
} from "@/lib/auth/rate-limit";
import { createMasterSession, setSessionCookie } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { extractClientIp } from "@/lib/utils/ip";
import { loginSchema } from "@/lib/validators/auth";

const GENERIC_AUTH_ERROR = "Invalid credentials.";

export async function POST(request: NextRequest) {
  const clientIp = extractClientIp(request);
  const rateLimit = await checkLoginRateLimit(clientIp);

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many failed login attempts.",
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: GENERIC_AUTH_ERROR },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: GENERIC_AUTH_ERROR },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const normalizedIdentifier = parsed.data.identifier.toLowerCase();
  const master = await prisma.user.findUnique({
    where: { singletonKey: "MASTER" },
    select: {
      id: true,
      username: true,
      email: true,
      passwordHash: true,
      sessionVersion: true,
    },
  });

  const identifierMatches =
    master !== null &&
    (master.email.toLowerCase() === normalizedIdentifier ||
      master.username.toLowerCase() === normalizedIdentifier);

  let passwordValid = false;
  if (master && identifierMatches) {
    passwordValid = await verifyPassword(master.passwordHash, parsed.data.password);
  } else {
    // Equalize verification time to avoid revealing whether the identifier exists.
    await runDummyPasswordVerification(parsed.data.password);
  }

  if (!master || !passwordValid) {
    const failedState = await recordFailedLoginAttempt(clientIp);
    const status = failedState.allowed ? 401 : 429;
    const headers: Record<string, string> = { "Cache-Control": "no-store" };
    if (!failedState.allowed) {
      headers["Retry-After"] = String(failedState.retryAfterSeconds);
    }

    return NextResponse.json(
      {
        ok: false,
        error: failedState.allowed ? GENERIC_AUTH_ERROR : "Too many failed login attempts.",
        ...(failedState.allowed ? {} : { retryAfterSeconds: failedState.retryAfterSeconds }),
      },
      { status, headers },
    );
  }

  await resetLoginRateLimit(clientIp);

  const userAgent = request.headers.get("user-agent");
  const [{ token, expiresAt }] = await Promise.all([
    createMasterSession({
      userId: master.id,
      sessionVersion: master.sessionVersion,
      ipAddress: clientIp,
      userAgent,
    }),
    prisma.user.update({
      where: { id: master.id },
      data: { lastLoginAt: new Date() },
    }),
  ]);

  await setSessionCookie(token, expiresAt);

  return NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
