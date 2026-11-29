import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { resolveSessionFromToken } from "@/lib/auth/session";
import { SESSION_COOKIE_NAME } from "@/lib/auth/token";
import type { AuthenticatedMasterSession } from "@/types/auth";

export async function getMasterSession(): Promise<AuthenticatedMasterSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return resolveSessionFromToken(token);
}

/**
 * Enforces an authenticated, DB-verified master session in Server Components
 * and Server Actions. Redirects to /login when unauthenticated.
 */
export async function requireMasterSession(): Promise<AuthenticatedMasterSession> {
  const session = await getMasterSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

/**
 * Enforces an authenticated, DB-verified master session in API Route Handlers.
 * Returns either the verified session or a standardized 401 JSON response.
 */
export async function requireApiMasterSession(): Promise<
  | { session: AuthenticatedMasterSession; errorResponse: null }
  | { session: null; errorResponse: NextResponse }
> {
  const session = await getMasterSession();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Unauthorized" },
        {
          status: 401,
          headers: { "Cache-Control": "no-store" },
        },
      ),
    };
  }

  return { session, errorResponse: null };
}
