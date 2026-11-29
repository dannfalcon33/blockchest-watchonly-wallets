import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { getServerEnv } from "@/lib/env";

export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === "production" ? "__Host-blockchest_session" : "blockchest_session";

const JWT_ISSUER = "blockchest";
const JWT_AUDIENCE = "blockchest:master";

export interface SessionJwtPayload {
  sid: string;
  sub: string;
  sv: number;
  exp: number;
  iat: number;
}

function getSigningKey(): Uint8Array {
  const { AUTH_SECRET } = getServerEnv();
  return new TextEncoder().encode(AUTH_SECRET);
}

export async function signSessionToken(params: {
  sessionId: string;
  userId: string;
  sessionVersion: number;
  expiresAt: Date;
}): Promise<string> {
  return new SignJWT({
    sid: params.sessionId,
    sv: params.sessionVersion,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(params.userId)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(Math.floor(params.expiresAt.getTime() / 1000))
    .sign(getSigningKey());
}

export async function verifySessionToken(token: string): Promise<SessionJwtPayload | null> {
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getSigningKey(), {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    if (
      typeof payload.sid !== "string" ||
      typeof payload.sub !== "string" ||
      typeof payload.sv !== "number" ||
      typeof payload.exp !== "number" ||
      typeof payload.iat !== "number"
    ) {
      return null;
    }

    return {
      sid: payload.sid,
      sub: payload.sub,
      sv: payload.sv,
      exp: payload.exp,
      iat: payload.iat,
    };
  } catch {
    return null;
  }
}
