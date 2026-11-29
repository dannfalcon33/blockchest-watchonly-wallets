import { NextResponse } from "next/server";
import { requireApiMasterSession } from "@/lib/auth/guards";

export async function GET() {
  const { session, errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  return NextResponse.json(
    {
      authenticated: true,
      user: {
        username: session.username,
        email: session.email,
        expiresAt: session.expiresAt.toISOString(),
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
