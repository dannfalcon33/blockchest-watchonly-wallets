import { NextResponse } from "next/server";
import { requireApiMasterSession } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const { errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  try {
    const [, networksCount] = await Promise.all([
      prisma.$queryRaw`SELECT 1`,
      prisma.network.count({ where: { isActive: true } }),
    ]);

    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        networksCount,
        checkedAt: new Date().toISOString(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        status: "error",
        database: "unreachable",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
